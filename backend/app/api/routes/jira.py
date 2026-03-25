"""Rotas de integração com Jira — busca de usuários, métricas de produtividade e diagnóstico."""

import asyncio
import logging
from datetime import date, timedelta

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.employee import Employee
from app.models.user import User
from app.services.auth_service import get_current_user
from app.services.jira_service import JiraService

logger = logging.getLogger(__name__)
router = APIRouter()


def _get_jira() -> JiraService:
    jira = JiraService()
    if not jira._is_configured():
        raise HTTPException(
            status_code=503,
            detail="Jira não configurado — verifique JIRA_API_URL, JIRA_EMAIL e JIRA_API_TOKEN",
        )
    return jira


def _parse_date_param(value: str | None, fallback: date) -> date:
    """Converte string YYYY-MM-DD para date; retorna fallback se inválido."""
    if not value:
        return fallback
    try:
        return date.fromisoformat(value)
    except ValueError:
        return fallback


# ── Busca de usuários Jira ────────────────────────────────────────────────────

@router.get("/users/search")
async def search_jira_users(
    query: str = Query(..., min_length=1),
    _: User = Depends(get_current_user),
):
    """Busca usuários no Jira para vinculação com liderado."""
    jira = _get_jira()
    candidates: list[dict] = []

    async with httpx.AsyncClient(timeout=15.0) as client:
        try:
            resp = await client.get(
                f"{jira.api_url}/user/search",
                headers=jira._headers,
                params={"query": query, "maxResults": 20},
            )
            resp.raise_for_status()
            for user in resp.json():
                acc_id = user.get("accountId", "")
                if acc_id:
                    candidates.append({
                        "accountId": acc_id,
                        "displayName": user.get("displayName", ""),
                        "emailAddress": user.get("emailAddress", ""),
                        "avatarUrl": (user.get("avatarUrls") or {}).get("48x48", ""),
                    })
        except httpx.HTTPStatusError as e:
            logger.error(f"Erro ao buscar usuários Jira: {e.response.status_code} — {e.response.text[:200]}")
            raise HTTPException(status_code=502, detail=f"Erro Jira {e.response.status_code}: {e.response.text[:100]}")
        except Exception as e:
            logger.error(f"Erro inesperado ao buscar usuários Jira: {e}")
            raise HTTPException(status_code=502, detail=str(e))

    return candidates


# ── Diagnóstico ───────────────────────────────────────────────────────────────

@router.get("/debug/{employee_id}")
async def debug_jira(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """
    Diagnóstico completo da integração Jira para um liderado.
    Testa conectividade, accountId e executa JQL sem filtro de data.
    Expõe erros em vez de suprimi-los.
    """
    result = await db.execute(select(Employee).where(Employee.id == employee_id))
    emp = result.scalar_one_or_none()
    if not emp:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")

    jira = _get_jira()
    report: dict = {
        "employee_name":    emp.name,
        "jira_account_id":  emp.jira_account_id,
        "jira_display_name": emp.jira_display_name,
        "system_date_today": str(date.today()),
        "window_90d_start":  str(date.today() - timedelta(days=90)),
        "window_365d_start": str(date.today() - timedelta(days=365)),
        "window_730d_start": str(date.today() - timedelta(days=730)),
        "steps": {},
    }

    if not emp.jira_account_id:
        report["steps"]["error"] = "jira_account_id não vinculado neste liderado"
        return report

    account_id = emp.jira_account_id

    async with httpx.AsyncClient(timeout=20.0) as client:

        # 1. Conectividade básica
        try:
            r = await client.get(f"{jira.api_url}/myself", headers=jira._headers)
            report["steps"]["connectivity"] = {
                "status": r.status_code,
                "user": r.json().get("displayName") if r.status_code == 200 else r.text[:200],
            }
        except Exception as e:
            report["steps"]["connectivity"] = {"error": str(e)}

        # 2. Verificar se o accountId existe no Jira
        try:
            r = await client.get(
                f"{jira.api_url}/user",
                headers=jira._headers,
                params={"accountId": account_id},
            )
            if r.status_code == 200:
                u = r.json()
                report["steps"]["account_lookup"] = {
                    "status": r.status_code,
                    "found":  True,
                    "displayName": u.get("displayName"),
                    "active": u.get("active"),
                }
            else:
                report["steps"]["account_lookup"] = {
                    "status": r.status_code,
                    "found":  False,
                    "response": r.text[:300],
                }
        except Exception as e:
            report["steps"]["account_lookup"] = {"error": str(e)}

        # 3. JQL sem filtro de data — quantas issues tem no total
        jql_total = f'assignee = "{account_id}" ORDER BY updated DESC'
        try:
            r = await client.post(
                f"{jira.api_url}/search/jql",
                headers=jira._headers,
                json={"jql": jql_total, "maxResults": 5, "fields": ["summary", "status", "updated"]},
            )
            if r.status_code == 200:
                data = r.json()
                report["steps"]["jql_no_date_filter"] = {
                    "status":     r.status_code,
                    "total":      data.get("total", 0),
                    "sample":     [
                        {
                            "key":     i.get("key"),
                            "status":  i.get("fields", {}).get("status", {}).get("name"),
                            "updated": i.get("fields", {}).get("updated"),
                            "summary": (i.get("fields", {}).get("summary") or "")[:60],
                        }
                        for i in data.get("issues", [])
                    ],
                }
            else:
                report["steps"]["jql_no_date_filter"] = {
                    "status":   r.status_code,
                    "response": r.text[:400],
                }
        except Exception as e:
            report["steps"]["jql_no_date_filter"] = {"error": str(e)}

        # 4. JQL com janela de 730 dias
        start_730 = (date.today() - timedelta(days=730)).strftime("%Y-%m-%d")
        end_today  = date.today().strftime("%Y-%m-%d")
        jql_730 = (
            f'assignee = "{account_id}" '
            f'AND updated >= "{start_730}" '
            f'AND updated <= "{end_today}"'
        )
        try:
            r = await client.post(
                f"{jira.api_url}/search/jql",
                headers=jira._headers,
                json={"jql": jql_730, "maxResults": 1, "fields": ["summary"]},
            )
            data = r.json() if r.status_code == 200 else {}
            report["steps"]["jql_730d"] = {
                "status": r.status_code,
                "jql":    jql_730,
                "total":  data.get("total", 0) if r.status_code == 200 else None,
                "error":  r.text[:300] if r.status_code != 200 else None,
            }
        except Exception as e:
            report["steps"]["jql_730d"] = {"error": str(e)}

    return report


# ── Produtividade do time ─────────────────────────────────────────────────────

async def _fetch_employee_productivity(
    emp: Employee,
    jira: JiraService,
    date_start: date,
    date_end: date,
) -> dict:
    """Busca produtividade de um employee (helper para paralelização)."""
    if not emp.jira_account_id:
        return {
            "employee_id":       emp.id,
            "employee_name":     emp.name,
            "employee_role":     emp.role,
            "employee_dept":     emp.department,
            "jira_account_id":   None,
            "jira_display_name": None,
            "not_linked":        True,
        }

    try:
        issues = await jira.get_issues(emp.jira_account_id, date_start, date_end)
        return {
            "employee_id":       emp.id,
            "employee_name":     emp.name,
            "employee_role":     emp.role,
            "employee_dept":     emp.department,
            "jira_account_id":   emp.jira_account_id,
            "jira_display_name": emp.jira_display_name,
            "not_linked":        False,
            **issues,
        }
    except Exception as e:
        logger.error(f"Erro produtividade Jira para {emp.name}: {e}")
        return {
            "employee_id":       emp.id,
            "employee_name":     emp.name,
            "employee_role":     emp.role,
            "employee_dept":     emp.department,
            "jira_account_id":   emp.jira_account_id,
            "jira_display_name": emp.jira_display_name,
            "not_linked":        False,
            "error":             str(e),
        }


@router.get("/productivity")
async def get_team_productivity(
    days: int = Query(default=365, ge=7, le=730, description="Período em dias"),
    date_from: str | None = Query(default=None, description="Data inicial YYYY-MM-DD (sobrescreve `days`)"),
    date_to:   str | None = Query(default=None, description="Data final YYYY-MM-DD (default hoje)"),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Retorna métricas de produtividade Jira para todos os liderados ativos."""
    today = date.today()
    date_end   = _parse_date_param(date_to, today)
    date_start = _parse_date_param(date_from, date_end - timedelta(days=days))

    result = await db.execute(select(Employee).where(Employee.active == True).order_by(Employee.name))
    employees = result.scalars().all()

    jira = _get_jira()

    # Executa todas as buscas Jira em paralelo
    tasks = [
        _fetch_employee_productivity(emp, jira, date_start, date_end)
        for emp in employees
    ]
    productivity = await asyncio.gather(*tasks)

    return productivity


@router.get("/productivity/{employee_id}")
async def get_employee_productivity(
    employee_id: str,
    days: int = Query(default=365, ge=7, le=730),
    date_from: str | None = Query(default=None),
    date_to:   str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Retorna métricas Jira de um liderado específico."""
    result = await db.execute(select(Employee).where(Employee.id == employee_id))
    emp = result.scalar_one_or_none()
    if not emp:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")

    today = date.today()
    date_end   = _parse_date_param(date_to, today)
    date_start = _parse_date_param(date_from, date_end - timedelta(days=days))

    jira = _get_jira()
    resolved_display_name = emp.jira_display_name

    if emp.jira_account_id:
        account_id = emp.jira_account_id
    else:
        user = await jira.find_user(emp.name)
        if not user:
            raise HTTPException(
                status_code=404,
                detail="Usuário não encontrado no Jira. Vincule manualmente na tela de Admin.",
            )
        account_id = user["accountId"]
        resolved_display_name = user["displayName"]
        # Persista o jira_account_id e jira_display_name resolvidos
        emp.jira_account_id = account_id
        emp.jira_display_name = resolved_display_name
        await db.commit()
        logger.info(f"Salvou Jira link para {emp.name}: {account_id}")

    issues = await jira.get_issues(account_id, date_start, date_end)
    return {
        "employee_id":       emp.id,
        "employee_name":     emp.name,
        "employee_role":     emp.role,
        "employee_dept":     emp.department,
        "jira_account_id":   account_id,
        "jira_display_name": resolved_display_name,
        "not_linked":        False,
        **issues,
    }
