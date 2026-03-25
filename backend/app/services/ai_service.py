"""Serviço de Inteligência Artificial usando Groq API (LLaMA 3.3 70B).

Todas as interações com o modelo são feitas em português brasileiro,
com prompts estruturados para retornar JSON parseável.
"""

import json
import logging

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
MODEL = "llama-3.3-70b-versatile"


class AIService:
    """Serviço de IA para classificação, sugestão e geração de conteúdo."""

    def __init__(self):
        self.api_key = settings.GROQ_API_KEY
        self.headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

    async def _call_groq(self, messages: list[dict], temperature: float = 0.3) -> str:
        """Faz chamada à API do Groq e retorna o conteúdo da resposta."""
        payload = {
            "model": MODEL,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": 4096,
        }
        async with httpx.AsyncClient(timeout=60.0) as client:
            try:
                response = await client.post(GROQ_URL, headers=self.headers, json=payload)
                response.raise_for_status()
                data = response.json()
                return data["choices"][0]["message"]["content"]
            except httpx.HTTPStatusError as e:
                logger.error(f"Erro na API Groq: {e.response.status_code} - {e.response.text}")
                raise ValueError(f"Erro na API de IA: {e.response.status_code}")
            except Exception as e:
                logger.error(f"Erro inesperado na chamada Groq: {e}")
                raise ValueError(f"Erro ao comunicar com serviço de IA: {str(e)}")

    def _parse_json_response(self, text: str) -> dict | list:
        """Extrai JSON da resposta do modelo, mesmo que tenha texto ao redor."""
        # Tentar parsear diretamente
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            pass

        # Tentar extrair JSON de blocos de código
        for delimiter in ["```json", "```"]:
            if delimiter in text:
                start = text.index(delimiter) + len(delimiter)
                end = text.index("```", start)
                try:
                    return json.loads(text[start:end].strip())
                except (json.JSONDecodeError, ValueError):
                    pass

        # Tentar encontrar primeiro { ou [ e último } ou ]
        for open_char, close_char in [("{", "}"), ("[", "]")]:
            if open_char in text:
                start = text.index(open_char)
                end = text.rindex(close_char) + 1
                try:
                    return json.loads(text[start:end])
                except (json.JSONDecodeError, ValueError):
                    pass

        raise ValueError(f"Não foi possível extrair JSON da resposta: {text[:200]}")

    async def classify_event(self, description: str) -> dict:
        """
        Classifica um comentário/descrição em tipo, dimensão, subcategoria,
        impacto sugerido e justificativa.
        """
        messages = [
            {
                "role": "system",
                "content": (
                    "Você é um especialista em gestão de desempenho e comportamento organizacional. "
                    "Analise a descrição de um evento comportamental e classifique-o. "
                    "Responda APENAS com JSON válido, sem texto adicional."
                ),
            },
            {
                "role": "user",
                "content": f"""Classifique o seguinte evento comportamental:

Descrição: "{description}"

Retorne um JSON com a seguinte estrutura:
{{
    "tipo": "positive" | "negative" | "neutral",
    "dimensao": "resiliencia_evolutiva" | "empatia_multifocal" | "pensamento_critico" | "tomada_de_decisoes" | "cocriacao_criatividade" | "habilidades_tecnicas" | "engajamento",
    "subcategoria": "<subcategoria específica dentro da dimensão, ex: 1.1, 2.3>",
    "score_sugerido": <int de 1 a 4>,
    "confianca_sugerida": <float de 0.0 a 1.0>,
    "justificativa": "<explicação breve da classificação>"
}}

Escala de notas (1 a 4):
- 1 = Necessita suporte
- 2 = Em desenvolvimento
- 3 = Performance sólida
- 4 = Performance destaque

Subcategorias por dimensão:
- resiliencia_evolutiva: 1.1=Assume responsabilidade | 1.2=Solicita feedback | 1.3=Transforma falhas em oportunidades
- empatia_multifocal: 2.1=Trata com respeito | 2.2=Adapta comunicação | 2.3=Equilibra necessidades
- pensamento_critico: 3.1=Identifica problemas | 3.2=Avalia opções | 3.3=Contesta processos
- tomada_de_decisoes: 4.1=Busca indicadores | 4.2=Age no tempo adequado | 4.3=Avisa quando bloqueado
- cocriacao_criatividade: 5.1=Tenta coisas novas | 5.2=Traz ideias | 5.3=Trabalha em conjunto
- habilidades_tecnicas: (sem subcategorias, use null)
- engajamento: (sem subcategorias, use null)

Dimensões e critérios da empresa:
- resiliencia_evolutiva: assume responsabilidade por erros e acertos; solicita e aplica feedback; transforma falhas em oportunidades de autodesenvolvimento
- empatia_multifocal: trata pessoas com respeito e integridade; adapta comunicação conforme público/contexto; equilibra necessidades de todos ao decidir
- pensamento_critico: identifica problemas em potencial antes que afetem a empresa; avalia prós e contras de cada solução; contesta processos para gerar melhores resultados
- tomada_de_decisoes: busca indicadores antes de decidir; age no tempo adequado considerando urgência; avisa rapidamente quando algo bloqueia o trabalho
- cocriacao_criatividade: tenta coisas novas para resolver problemas; traz novas ideias para a área; trabalha em conjunto para implementar novidades
- habilidades_tecnicas: conhecimento e domínio das competências específicas da função no grau esperado para o cargo
- engajamento: envolvimento, dedicação e conexão com o trabalho, equipe e ambiente""",
            },
        ]

        result = await self._call_groq(messages)
        return self._parse_json_response(result)

    async def suggest_impact(self, description: str, dimension: str) -> float:
        """Sugere um valor de impacto para um evento em uma dimensão específica."""
        messages = [
            {
                "role": "system",
                "content": (
                    "Você é um especialista em avaliação de desempenho. "
                    "Analise o evento e sugira um impacto numérico. "
                    "Responda APENAS com JSON válido."
                ),
            },
            {
                "role": "user",
                "content": f"""Avalie o impacto do seguinte evento na dimensão "{dimension}":

Descrição: "{description}"

Retorne um JSON com:
{{
    "impacto": <float de -2.0 a 2.0>,
    "justificativa": "<breve justificativa>"
}}

Escala:
- +2.0: impacto extremamente positivo
- +1.0: impacto positivo significativo
- 0.0: neutro
- -1.0: impacto negativo significativo
- -2.0: impacto extremamente negativo""",
            },
        ]

        result = await self._call_groq(messages)
        parsed = self._parse_json_response(result)
        impact = float(parsed.get("impacto", 0.0))
        return max(-2.0, min(2.0, impact))

    async def generate_one_on_one_summary(
        self,
        team_member_name: str,
        events: list[dict],
        scores: list[dict],
    ) -> dict:
        """Gera um resumo estruturado para reunião 1:1."""
        events_text = "\n".join(
            [
                f"- [{e.get('type', 'neutral')}] [{e.get('dimension', '')}] "
                f"{e.get('description', '')} (nota: {e.get('score', 2)}/4)"
                for e in events
            ]
        ) or "Nenhum evento registrado no período."

        scores_text = "\n".join(
            [
                f"- {s.get('dimension', '')}: {s.get('final_score', 0)}/4"
                for s in scores
            ]
        ) or "Nenhum score calculado."

        messages = [
            {
                "role": "system",
                "content": (
                    "Você é um coach de gestão de pessoas especializado em reuniões 1:1 eficazes. "
                    "Gere um resumo estruturado e acionável para a reunião. "
                    "Responda APENAS com JSON válido, em português."
                ),
            },
            {
                "role": "user",
                "content": f"""Gere um resumo para reunião 1:1 com {team_member_name}.

EVENTOS RECENTES:
{events_text}

SCORES ATUAIS:
{scores_text}

Retorne um JSON com a seguinte estrutura:
{{
    "resumo": "<resumo geral do período, 2-3 parágrafos>",
    "pontos_fortes": ["<ponto forte 1>", "<ponto forte 2>", ...],
    "pontos_melhoria": ["<ponto de melhoria 1>", "<ponto de melhoria 2>", ...],
    "itens_acao": ["<ação concreta 1>", "<ação concreta 2>", ...],
    "perguntas_sugeridas": ["<pergunta para a 1:1>", ...],
    "tom_geral": "positivo" | "neutro" | "atencao"
}}

Diretrizes:
- Seja específico e baseado nos dados fornecidos
- Itens de ação devem ser concretos e mensuráveis
- Perguntas devem ser abertas e estimular reflexão
- O tom deve refletir a situação geral do colaborador""",
            },
        ]

        result = await self._call_groq(messages, temperature=0.5)
        return self._parse_json_response(result)

    async def generate_formal_feedback(
        self,
        team_member_name: str,
        events: list[dict],
        scores: list[dict],
        period: str,
    ) -> str:
        """Gera um feedback formal estruturado."""
        events_text = "\n".join(
            [
                f"- [{e.get('type')}] [{e.get('dimension')}] "
                f"{e.get('description')} (nota: {e.get('score', 2)}/4)"
                for e in events
            ]
        ) or "Nenhum evento registrado."

        scores_text = "\n".join(
            [
                f"- {s.get('dimension')}: {s.get('final_score', 0)}/4"
                for s in scores
            ]
        ) or "Nenhum score calculado."

        messages = [
            {
                "role": "system",
                "content": (
                    "Você é um especialista em gestão de pessoas e feedback corporativo. "
                    "Escreva um feedback formal, profissional e construtivo em português. "
                    "Retorne o texto do feedback diretamente, sem JSON."
                ),
            },
            {
                "role": "user",
                "content": f"""Escreva um feedback formal para {team_member_name} referente ao período {period}.

EVENTOS REGISTRADOS:
{events_text}

SCORES:
{scores_text}

O feedback deve conter:
1. Saudação profissional
2. Contextualização do período avaliado
3. Reconhecimento de pontos fortes com exemplos específicos dos eventos
4. Pontos de desenvolvimento com sugestões construtivas
5. Metas e expectativas para o próximo período
6. Encerramento motivacional

Tom: profissional, respeitoso, construtivo e motivador.
Use dados concretos dos eventos e scores fornecidos.""",
            },
        ]

        result = await self._call_groq(messages, temperature=0.6)
        return result

    async def detect_patterns(self, events: list[dict]) -> list[dict]:
        """Detecta padrões comportamentais a partir de uma lista de eventos."""
        if not events:
            return []

        events_text = "\n".join(
            [
                f"- [{e.get('date', '')}] [{e.get('type')}] [{e.get('dimension')}] "
                f"{e.get('description')} (impacto: {e.get('impact', 0)})"
                for e in events
            ]
        )

        messages = [
            {
                "role": "system",
                "content": (
                    "Você é um analista de comportamento organizacional especializado em "
                    "detectar padrões e tendências. Analise os eventos e identifique padrões. "
                    "Responda APENAS com JSON válido, em português."
                ),
            },
            {
                "role": "user",
                "content": f"""Analise os seguintes eventos comportamentais e identifique padrões:

EVENTOS:
{events_text}

Retorne um JSON com lista de padrões detectados:
[
    {{
        "padrao": "<nome do padrão>",
        "descricao": "<descrição detalhada do padrão>",
        "dimensoes_afetadas": ["<dimensão1>", "<dimensão2>"],
        "frequencia": "alta" | "media" | "baixa",
        "tendencia": "melhorando" | "estavel" | "piorando",
        "impacto_medio": <float>,
        "recomendacao": "<recomendação de ação>",
        "evidencias": ["<evento que suporta>", ...]
    }}
]

Busque padrões como:
- Comportamentos recorrentes (positivos ou negativos)
- Tendências de melhora ou piora ao longo do tempo
- Correlações entre dimensões
- Ciclos ou sazonalidade
- Pontos cegos ou áreas negligenciadas""",
            },
        ]

        result = await self._call_groq(messages, temperature=0.4)
        parsed = self._parse_json_response(result)
        return parsed if isinstance(parsed, list) else [parsed]

    async def generate_score_summary(
        self,
        team_member_name: str,
        scores: list[dict],
        events: list[dict],
        period: str,
        jira_data: dict | None = None,
    ) -> dict:
        """Gera um resumo analítico dos scores do período com insights e recomendações.

        IMPORTANTE: Apenas dados explicitamente fornecidos abaixo são usados.
        Nenhuma informação é inventada ou inferida sem base nos dados.
        """
        scores_text = "\n".join(
            [f"- {s.get('dimension')}: {s.get('final_score', 0):.1f}/4"
             for s in scores]
        ) or "Nenhum score calculado."

        events_lines = []
        for e in events:
            events_lines.append(
                f"- [{e.get('type', 'neutral')}] [{e.get('dimension', '')}] "
                f"{e.get('description', '')} (impacto: {e.get('impact', 0):+.1f})"
            )
        events_text = "\n".join(events_lines) if events_lines else "Nenhum evento registrado no período."

        pos = sum(1 for e in events if e.get("type") == "positive")
        neg = sum(1 for e in events if e.get("type") == "negative")

        jira_section = ""
        if jira_data:
            jira_section = f"""
DADOS DO JIRA (período {jira_data.get('period_start', '')} a {jira_data.get('period_end', '')}):
- Usuário Jira: {jira_data.get('jira_user', 'não identificado')}
- Total de chamados atribuídos: {jira_data.get('total_assigned', 0)}
- Chamados concluídos: {jira_data.get('total_done', 0)}
- Chamados em andamento: {jira_data.get('total_in_progress', 0)}
- Taxa de entrega: {f"{jira_data['delivery_rate'] * 100:.0f}%" if jira_data.get('delivery_rate') is not None else 'N/A (sem chamados)'}
- Bugs totais: {jira_data.get('bugs_total', 0)}
- Bugs concluídos: {jira_data.get('bugs_done', 0)}
- Distribuição por tipo: {jira_data.get('issues_by_type', {})}"""
        else:
            jira_section = "\nDADOS DO JIRA: Não disponíveis (Jira não configurado ou usuário não encontrado)."

        messages = [
            {
                "role": "system",
                "content": (
                    "Você é um especialista em gestão de desempenho. "
                    "Analise EXCLUSIVAMENTE os dados fornecidos abaixo. "
                    "REGRA CRÍTICA: NÃO invente métricas, padrões, comportamentos ou informações "
                    "que não estejam explicitamente presentes nos dados fornecidos. "
                    "Se um dado não foi fornecido, diga 'dados insuficientes' em vez de supor. "
                    "Responda APENAS com JSON válido, em português brasileiro."
                ),
            },
            {
                "role": "user",
                "content": f"""Analise a performance de {team_member_name} no período: {period}.

SCORES POR DIMENSÃO:
{scores_text}

EVENTOS REGISTRADOS ({len(events)} total — {pos} positivos, {neg} negativos):
{events_text}
{jira_section}

INSTRUÇÕES OBRIGATÓRIAS:
1. Use SOMENTE as informações acima. Não suponha nada que não esteja nos dados.
2. Se não há eventos, não mencione comportamentos ou padrões comportamentais.
3. Se os dados do Jira não estão disponíveis, não mencione produtividade de chamados.
4. Alertas e recomendações devem ter base direta em dados fornecidos.
5. Scores abaixo de 2.5 indicam área de atenção; acima de 3.5 indicam ponto forte (escala 1-4).

Retorne um JSON com esta estrutura exata:
{{
    "resumo_geral": "<2-3 frases baseadas SOMENTE nos dados acima>",
    "ponto_mais_forte": "<dimensão com maior score — cite o valor numérico>",
    "principal_gap": "<dimensão com menor score — cite o valor numérico>",
    "tendencia": "positiva" | "estavel" | "atencao",
    "destaques": ["<insight positivo baseado em dado concreto>"],
    "alertas": ["<ponto de atenção baseado em dado concreto — ou lista vazia se não houver>"],
    "recomendacoes": ["<ação baseada em gap real identificado nos dados>"]
}}""",
            },
        ]

        result = await self._call_groq(messages, temperature=0.2)
        return self._parse_json_response(result)

    async def generate_pdi(
        self,
        team_member_name: str,
        gaps: list[dict],
        goals: str | None,
    ) -> list[dict]:
        """Gera itens SMART para um PDI baseado nas lacunas identificadas."""
        gaps_text = "\n".join(
            [
                f"- Dimensão: {g.get('dimension', '')}, "
                f"Score atual: {g.get('current_score', 0)}/4, "
                f"Gap: {g.get('gap', '')}"
                for g in gaps
            ]
        ) or "Nenhuma lacuna específica identificada."

        goals_text = goals or "Não definido."

        messages = [
            {
                "role": "system",
                "content": (
                    "Você é um especialista em desenvolvimento de pessoas e criação de "
                    "PDIs (Planos de Desenvolvimento Individual) com metodologia SMART. "
                    "Responda APENAS com JSON válido, em português."
                ),
            },
            {
                "role": "user",
                "content": f"""Gere itens de PDI SMART para {team_member_name}.

LACUNAS IDENTIFICADAS:
{gaps_text}

OBJETIVO DE EVOLUÇÃO DO COLABORADOR:
{goals_text}

Retorne um JSON com lista de itens PDI:
[
    {{
        "titulo": "<título curto e claro>",
        "specific": "<O que exatamente deve ser feito? Detalhe a ação específica>",
        "measurable": "<Como será medido? Quais indicadores e métricas?>",
        "achievable": "<Por que é alcançável? Quais recursos disponíveis?>",
        "relevant": "<Por que é relevante? Como se conecta aos objetivos?>",
        "time_bound": "<Prazo sugerido em formato YYYY-MM-DD>",
        "dimensao_alvo": "<dimensão principal que será impactada>",
        "prioridade": "alta" | "media" | "baixa"
    }}
]

Diretrizes:
- Gere de 3 a 5 itens de PDI
- Cada item deve ser concreto e acionável
- Prazos realistas (30 a 180 dias)
- Priorize as lacunas mais críticas
- Considere o objetivo de evolução do colaborador""",
            },
        ]

        result = await self._call_groq(messages, temperature=0.5)
        parsed = self._parse_json_response(result)
        return parsed if isinstance(parsed, list) else [parsed]
