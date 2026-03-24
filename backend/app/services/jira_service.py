"""Serviço de integração com Jira Cloud REST API v3.

Busca chamados pelo responsável usando accountId direto (quando disponível)
ou match fuzzy de nome como fallback.
Retorna apenas dados reais da API — sem mock ou dados inventados.
"""

import base64
import logging
import unicodedata
from datetime import date, datetime

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)


def _normalize(text: str) -> str:
    """Remove acentos e converte para minúsculas."""
    nfkd = unicodedata.normalize("NFKD", text)
    return "".join(c for c in nfkd if not unicodedata.combining(c)).lower().strip()


def _name_match_score(employee_name: str, jira_display_name: str) -> float:
    """
    Calcula score de similaridade entre o nome do liderado e o nome no Jira.
    Retorna valor entre 0.0 (nenhuma semelhança) e 1.0 (match perfeito).
    """
    emp = _normalize(employee_name)
    jira = _normalize(jira_display_name)

    if emp == jira:
        return 1.0
    if emp in jira or jira in emp:
        return 0.9

    emp_words  = [w for w in emp.split()  if len(w) > 1]
    jira_words = [w for w in jira.split() if len(w) > 1]

    if not emp_words:
        return 0.0

    common = [w for w in emp_words if w in jira_words]
    overlap = len(common) / len(emp_words)

    if overlap >= 1.0:
        return 0.85
    if overlap >= 0.5:
        return 0.6 + (overlap - 0.5) * 0.5

    if len(emp_words) >= 2:
        first, last = emp_words[0], emp_words[-1]
        if first in jira_words and last in jira_words:
            return 0.8

    return 0.0


def _parse_jira_date(value: str | None) -> datetime | None:
    """Converte string de data do Jira para datetime (aceita ISO 8601 ou YYYY-MM-DD)."""
    if not value:
        return None
    for fmt in ("%Y-%m-%dT%H:%M:%S.%f%z", "%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%d"):
        try:
            return datetime.strptime(value, fmt)
        except ValueError:
            continue
    # fallback: usa apenas a parte da data (YYYY-MM-DD antes do 'T')
    date_part = value.split("T")[0]
    try:
        return datetime.strptime(date_part, "%Y-%m-%d")
    except ValueError:
        return None


class JiraService:
    """Busca chamados reais no Jira por responsável."""

    MATCH_THRESHOLD = 0.5

    def __init__(self):
        self.api_url   = settings.JIRA_API_URL.rstrip("/")
        self.email     = settings.JIRA_EMAIL
        self.api_token = settings.JIRA_API_TOKEN
        self._auth_header = self._make_auth_header()

    def _make_auth_header(self) -> str:
        credentials = f"{self.email}:{self.api_token}"
        encoded = base64.b64encode(credentials.encode()).decode()
        return f"Basic {encoded}"

    @property
    def _headers(self) -> dict:
        return {
            "Authorization": self._auth_header,
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    def _is_configured(self) -> bool:
        return bool(self.api_url and self.email and self.api_token)

    # ── Busca de usuário ──────────────────────────────────────────────────────

    async def find_user(self, employee_name: str) -> dict | None:
        """
        Busca o usuário no Jira com maior similaridade ao nome do liderado.
        Retorna dict com accountId, displayName e match_score, ou None.
        """
        if not self._is_configured():
            logger.warning("Jira não configurado — JIRA_API_URL, JIRA_EMAIL ou JIRA_API_TOKEN ausente")
            return None

        queries = _normalize(employee_name).split()
        candidates: list[dict] = []

        async with httpx.AsyncClient(timeout=15.0) as client:
            for q in queries:
                try:
                    resp = await client.get(
                        f"{self.api_url}/user/search",
                        headers=self._headers,
                        params={"query": q, "maxResults": 20},
                    )
                    resp.raise_for_status()
                    for user in resp.json():
                        acc_id = user.get("accountId", "")
                        if acc_id and not any(c["accountId"] == acc_id for c in candidates):
                            candidates.append(user)
                except httpx.HTTPStatusError as e:
                    logger.error(f"Erro ao buscar usuários Jira (query={q}): {e.response.status_code}")
                except Exception as e:
                    logger.error(f"Erro inesperado ao buscar usuários Jira: {e}")

        if not candidates:
            logger.warning(f"Nenhum usuário encontrado no Jira para: {employee_name}")
            return None

        best = max(
            candidates,
            key=lambda u: _name_match_score(employee_name, u.get("displayName", "")),
        )
        score = _name_match_score(employee_name, best.get("displayName", ""))

        logger.info(
            f"Match Jira: '{employee_name}' → '{best.get('displayName')}' "
            f"(score={score:.2f}, accountId={best.get('accountId')})"
        )

        if score < self.MATCH_THRESHOLD:
            logger.warning(
                f"Match abaixo do limiar ({score:.2f} < {self.MATCH_THRESHOLD}) "
                f"para '{employee_name}'. Melhor candidato: '{best.get('displayName')}'"
            )
            return None

        return {
            "accountId":    best["accountId"],
            "displayName":  best.get("displayName", ""),
            "emailAddress": best.get("emailAddress", ""),
            "match_score":  round(float(score), 2),  # type: ignore[no-matching-overload]
        }

    # ── Busca de chamados ─────────────────────────────────────────────────────

    async def get_issues(
        self,
        account_id: str,
        date_start: date,
        date_end: date,
    ) -> dict:
        """
        Retorna chamados do usuário no período com métricas completas:
        - Volume: total com atividade no período e concluídos
        - Taxa de entrega (delivery_rate)
        - Lead time médio (avg_lead_time_days): tempo entre criação e resolução
        - Entregas atrasadas: issues concluídas após a due date
        - Bugs: total e resolvidos

        Queries JQL:
          - "ativos no período": atribuídos ao usuário E atualizados no período
            (captura tudo que teve atividade — independente de quando foi criado)
          - "concluídos no período": idem + statusCategory = Done
        """
        start_str = date_start.strftime("%Y-%m-%d")
        end_str   = date_end.strftime("%Y-%m-%d")

        # Campos padrão + campos customizados mapeados do Jira da empresa:
        # customfield_10015 = Início do atendimento (data real de início, melhor que created)
        # customfield_10020 = Sprint
        # customfield_10460 = Tipo de atividade
        # customfield_10835 = Matriz de priorização
        # customfield_10868 = Score atribuído
        # statuscategorychangedate = quando o status mudou (fallback para resolutiondate)
        CUSTOM_FIELDS = [
            "customfield_10015",   # início do atendimento
            "customfield_10020",   # sprint
            "customfield_10460",   # tipo de atividade
            "customfield_10835",   # matriz de priorização
            "customfield_10868",   # score atribuído
            "statuscategorychangedate",
        ]
        fields_all  = ["status", "issuetype", "summary", "priority", "created",
                       "duedate", "resolutiondate", "components"] + CUSTOM_FIELDS
        fields_done = fields_all  # mesmos campos para ambas as queries

        # Todas as issues com atividade no período atribuídas ao usuário
        jql_assigned = (
            f'assignee = "{account_id}" '
            f'AND updated >= "{start_str}" '
            f'AND updated <= "{end_str}"'
        )
        # Issues concluídas com atividade no período
        jql_done = (
            f'assignee = "{account_id}" '
            f'AND statusCategory = Done '
            f'AND updated >= "{start_str}" '
            f'AND updated <= "{end_str}"'
        )

        async with httpx.AsyncClient(timeout=20.0) as client:
            assigned_issues = await self._search_issues(client, jql_assigned, fields=fields_all)
            done_issues     = await self._search_issues(client, jql_done,     fields=fields_done)

        total = len(assigned_issues)
        done  = len(done_issues)

        # ── Tipos de chamado ─────────────────────────────────────────────────
        type_counts: dict[str, int] = {}
        activity_counts: dict[str, int] = {}
        for issue in assigned_issues:
            f = issue.get("fields", {})
            t = f.get("issuetype", {}).get("name", "Outro")
            type_counts[t] = type_counts.get(t, 0) + 1
            act = (f.get("customfield_10460") or {}).get("value", "Sustentação")
            activity_counts[act] = activity_counts.get(act, 0) + 1

        bugs_total = sum(v for k, v in type_counts.items() if "bug" in k.lower())
        bugs_done  = sum(
            1 for i in done_issues
            if "bug" in i.get("fields", {}).get("issuetype", {}).get("name", "").lower()
        )

        # ── Score atribuído médio (customfield_10868) ─────────────────────────
        scores_atribuidos: list[float] = []
        for issue in assigned_issues:
            val = issue.get("fields", {}).get("customfield_10868")
            if val is not None:
                try:
                    scores_atribuidos.append(float(val))
                except (ValueError, TypeError):
                    pass
        avg_score_atribuido = (
            round(sum(scores_atribuidos) / len(scores_atribuidos), 1)  # type: ignore[no-matching-overload]
            if scores_atribuidos else None
        )

        # ── Lead time médio ──────────────────────────────────────────────────
        # Usa customfield_10015 (início do atendimento) como data de início;
        # fallback para created. Para conclusão usa resolutiondate; fallback statuscategorychangedate.
        lead_times: list[float] = []
        for issue in done_issues:
            f = issue.get("fields", {})
            start_dt = (
                _parse_jira_date(f.get("customfield_10015"))
                or _parse_jira_date(f.get("created"))
            )
            end_dt = (
                _parse_jira_date(f.get("resolutiondate"))
                or _parse_jira_date(f.get("statuscategorychangedate"))
            )
            if start_dt and end_dt:
                from datetime import timezone as _tz
                if end_dt.tzinfo and not start_dt.tzinfo:
                    start_dt = start_dt.replace(tzinfo=_tz.utc)
                elif start_dt.tzinfo and not end_dt.tzinfo:
                    end_dt = end_dt.replace(tzinfo=_tz.utc)
                delta = end_dt - start_dt
                if delta.total_seconds() > 0:
                    lead_times.append(delta.total_seconds() / 86400)

        avg_lead_time_days = (
            round(sum(lead_times) / len(lead_times), 1)  # type: ignore[no-matching-overload]
            if lead_times else None
        )

        # ── Entregas atrasadas ───────────────────────────────────────────────
        done_with_duedate = 0
        late_deliveries   = 0
        for issue in done_issues:
            f = issue.get("fields", {})
            due_dt = _parse_jira_date(f.get("duedate"))
            end_dt = (
                _parse_jira_date(f.get("resolutiondate"))
                or _parse_jira_date(f.get("statuscategorychangedate"))
            )
            if due_dt and end_dt:
                done_with_duedate = done_with_duedate + 1  # type: ignore[operator]
                due_d = due_dt.date() if hasattr(due_dt, "date") else due_dt
                res_d = end_dt.date() if hasattr(end_dt, "date") else end_dt
                if res_d > due_d:
                    late_deliveries = late_deliveries + 1  # type: ignore[operator]

        late_deliveries_rate = (
            round(late_deliveries / done_with_duedate, 2)  # type: ignore[no-matching-overload]
            if done_with_duedate > 0 else None
        )
        on_time_rate = (
            round(1.0 - late_deliveries_rate, 2)  # type: ignore[no-matching-overload]
            if late_deliveries_rate is not None else None
        )

        # ── Sprint das issues concluídas ──────────────────────────────────────
        sprints: set[str] = set()
        for issue in done_issues:
            sprint_list = issue.get("fields", {}).get("customfield_10020") or []
            if isinstance(sprint_list, list):
                for s in sprint_list:
                    name = s.get("name", "") if isinstance(s, dict) else ""
                    if name:
                        sprints.add(name)

        return {
            "period_start":          start_str,
            "period_end":            end_str,
            "total_assigned":        total,
            "total_done":            done,
            "total_in_progress":     total - done,
            "delivery_rate":         round(float(done) / float(total), 2) if total > 0 else None,  # type: ignore[no-matching-overload]
            "avg_lead_time_days":    avg_lead_time_days,
            "avg_score_atribuido":   avg_score_atribuido,
            "done_with_duedate":     done_with_duedate,
            "late_deliveries":       late_deliveries,
            "late_deliveries_rate":  late_deliveries_rate,
            "on_time_rate":          on_time_rate,
            "bugs_total":            bugs_total,
            "bugs_done":             bugs_done,
            "issues_by_type":        type_counts,
            "issues_by_activity":    activity_counts,
            "sprints":               sorted(sprints),
            "done_issues":           [
                {
                    "key":         i.get("key"),
                    "summary":     i.get("fields", {}).get("summary", ""),
                    "type":        i.get("fields", {}).get("issuetype", {}).get("name", ""),
                    "activity":    (i.get("fields", {}).get("customfield_10460") or {}).get("value", ""),
                    "duedate":     i.get("fields", {}).get("duedate"),
                    "resolutiondate": (
                        i.get("fields", {}).get("resolutiondate")
                        or i.get("fields", {}).get("statuscategorychangedate")
                    ),
                    "score_atribuido": i.get("fields", {}).get("customfield_10868"),
                }
                for i in done_issues
            ],
        }

    async def _search_issues(
        self,
        client: httpx.AsyncClient,
        jql: str,
        fields: list[str],
        max_total: int = 200,
    ) -> list[dict]:
        """
        Executa JQL usando a nova API /search/jql (cursor-based pagination).
        Pagina automaticamente via nextPageToken até atingir max_total ou isLast=True.
        """
        all_issues: list[dict] = []
        next_token: str | None = None
        page_size = min(100, max_total)

        try:
            while True:
                body: dict = {
                    "jql":        jql,
                    "maxResults": page_size,
                    "fields":     fields,
                }
                if next_token:
                    body["nextPageToken"] = next_token

                resp = await client.post(
                    f"{self.api_url}/search/jql",
                    headers=self._headers,
                    json=body,
                )
                resp.raise_for_status()
                data = resp.json()

                page = data.get("issues", [])
                all_issues.extend(page)

                if data.get("isLast", True) or not page or len(all_issues) >= max_total:
                    break

                next_token = data.get("nextPageToken")
                if not next_token:
                    break

        except httpx.HTTPStatusError as e:
            logger.error(f"Erro JQL Jira ({e.response.status_code}): {jql} — {e.response.text}")
            return []
        except Exception as e:
            logger.error(f"Erro inesperado na busca Jira: {e}")
            return []

        return all_issues

    # ── Método principal (chamado pelo score_service / scores route) ──────────

    async def get_member_metrics(
        self,
        employee_name: str,
        date_start: date,
        date_end: date,
        account_id: str | None = None,
    ) -> dict | None:
        """
        Busca métricas reais do Jira para o liderado no período informado.
        Se account_id for fornecido, usa diretamente (mais confiável).
        Caso contrário, tenta match fuzzy por nome.
        Retorna None se o Jira não estiver configurado ou o usuário não for encontrado.
        """
        if not self._is_configured():
            return None

        if account_id:
            resolved_account_id = account_id
            display_name = None
            match_score = 1.0
        else:
            user = await self.find_user(employee_name)
            if not user:
                return None
            resolved_account_id = user["accountId"]
            display_name = user["displayName"]
            match_score = user["match_score"]

        issues = await self.get_issues(resolved_account_id, date_start, date_end)
        return {
            **issues,
            "jira_user":        display_name or employee_name,
            "jira_account_id":  resolved_account_id,
            "jira_match_score": match_score,
        }
