# PGMais - Plataforma de Gestão de Performance

## Objetivo
Sistema de avaliação contínua de liderados com foco em evolução profissional baseada em evidência.
Permite que líderes acompanhem performance individual, registrem eventos comportamentais,
gerem scores por dimensão, identifiquem gaps e pontos fortes, e gerem insights com IA.

## Princípios
1. Avaliação baseada em dados + contexto (comentários obrigatórios)
2. Score nunca é puramente subjetivo
3. IA nunca decide nota final, apenas sugere e analisa
4. Tudo deve ser rastreável (auditável)
5. Foco em evolução profissional (não apenas avaliação)
6. Uso obrigatório da metodologia SMART para evolução

---

## Dimensões de Avaliação (Fixas)
- **Entrega (Execution)**: capacidade de entregar tarefas no prazo e com qualidade
- **Resultado (Performance)**: impacto das entregas nos resultados do negócio
- **Hard Skills**: competências técnicas específicas do cargo
- **Soft Skills**: competências comportamentais e interpessoais
- **Cultura**: alinhamento com valores e cultura organizacional
- **Evolução (PDI + Carreira)**: progresso no desenvolvimento profissional
- **Inovação / Projetos**: contribuição com ideias e projetos estratégicos

> Pesos variam por cargo (configurável por liderado). Avaliação é individual.

---

## Eventos Comportamentais (BehaviorEvent) - Core do Sistema
Cada evento é um registro comportamental com:
- Tipo: `positive` | `negative` | `neutral`
- Dimensão associada (uma das 7)
- Descrição obrigatória (texto)
- Impacto: -2 a +2
- Confiança: 0 a 1
- Pode ser sugerido por IA (`ai_suggested`)
- Expiração manual (nunca automática)

**Regra fundamental**: comentário é obrigatório para justificar qualquer avaliação.

---

## Cálculo de Score
```
Score Final = Score Base + Ajuste Contextual (clamped 0–10)
```

- **Score Base**: dados objetivos vindos do Jira (delivery_rate × 60% + on_time_rate × 40%)
- **Ajuste Contextual**: derivado dos eventos comportamentais
- Limite de impacto por dimensão: ±2 por período
- Aplica peso de confiança (`confidence`)
- Aplica fator temporal (recência dos eventos)
- Score padrão sem Jira: 5.0

---

## Integrações

### Jira Cloud (REST API v3) — Produção
- Busca de usuários por nome ou `accountId` (fuzzy matching)
- Métricas individuais: `delivery_rate`, `on_time_rate`, `bug_ratio`, `lead_time`
- Rastreio de entregas atrasadas (issues concluídas após a due date)
- Rastreio de sprints, tipos de issue e tipos de atividade
- Paginação com `nextPageToken`
- Campos customizados: início do atendimento, sprint, atividade, score atribuído
- Dashboard de produtividade da equipe (visão agrupada)

### Groq AI (LLaMA 3.3 70B) — Produção
- Todos os prompts em português
- Respostas validadas como JSON

### Feedz — Mock (TODO)
- Serviço preparado com métodos stub para integração real
- Mock atual: `culture_score`, `soft_skills_score`, competências, feedbacks, reconhecimentos

---

## Cadastro Manual (sem integração externa)
- **Objetivos (OKRs)**: hierarquia Objetivo → Metas, com progresso (0–100%) e status
- **Metas**: `target_value`, `current_value`, unidade (%, pontos, entregas), prazo, status
- **PDI**: todos os 5 campos SMART obrigatórios, com progresso e status

---

## IA (Groq) — Funcionalidades Implementadas
1. `classify_event` — Classifica descrição: tipo, dimensão, impacto, confiança
2. `generate_one_on_one_summary` — Gera estrutura de reunião 1:1 a partir de eventos e scores
3. `generate_formal_feedback` — Gera texto de feedback profissional
4. `detect_patterns` — Detecta padrões e tendências comportamentais
5. `generate_score_summary` — Gera análise com destaques e alertas por dimensão
6. `generate_pdi` — Gera 3–5 itens de PDI SMART a partir de gaps identificados

---

## Metodologia SMART (Obrigatória para PDI)
Todo plano de evolução deve conter:
- **S**pecific: objetivo claro e específico
- **M**easurable: critério de medição definido
- **A**chievable: alcançável dentro do contexto
- **R**elevant: relevante para a evolução da pessoa
- **T**ime-bound: prazo definido

---

## Autenticação
- JWT implementado no backend (`/api/v1/auth/register`, `/login`, `/me`)
- Frontend: login funcional, autenticação não obrigatória no MVP atual

---

## Funcionalidades Implementadas (Status Atual)

| Funcionalidade | Status | Observação |
|---|---|---|
| Cadastro de liderados | ✅ Completo | CRUD completo, soft delete, vinculação Jira |
| Registro de eventos comportamentais | ✅ Completo | Tipo, dimensão, impacto, confiança, expiração |
| Integração Jira | ✅ Completo | API v3, métricas reais de produtividade |
| Dashboard de produtividade (Jira) | ✅ Completo | Visão equipe e individual |
| Score por dimensão | ✅ Completo | Base (Jira) + ajuste contextual (eventos) |
| Histórico de scores | ✅ Completo | Últimas 50 entradas, por dimensão |
| Radar de competências | ✅ Completo | Visualização por liderado |
| Objetivos (OKRs) | ✅ Completo | Hierarquia Objetivo → Metas, progresso |
| Metas | ✅ Completo | Valor alvo/atual, unidade, prazo, status |
| PDI (SMART) | ✅ Completo | 5 campos SMART, progresso, status |
| Reunião 1:1 (IA) | ✅ Completo | Geração automática por Groq |
| Classificação de eventos (IA) | ✅ Completo | Sugere tipo, dimensão, impacto |
| Feedback formal (IA) | ✅ Completo | Texto profissional gerado por Groq |
| Detecção de padrões (IA) | ✅ Completo | Tendências comportamentais |
| Resumo de score (IA) | ✅ Completo | Destaques e alertas por dimensão |
| Geração de PDI (IA) | ✅ Completo | 3–5 itens SMART a partir de gaps |
| Pesos por dimensão | ✅ Completo | Configurável por liderado |
| Integração Feedz | ⚠️ Mock | Stub preparado, aguarda API real |
| Auth obrigatória no frontend | ⚠️ Pendente | JWT existe mas não é enforced no MVP |

---

## Stack Técnica

| Camada | Tecnologia |
|---|---|
| Backend | FastAPI + SQLAlchemy (async) |
| Banco de dados | SQLite (MVP) / PostgreSQL (produção) |
| Frontend | Next.js 15 + React 18 + shadcn/ui + Recharts + Tailwind CSS |
| IA | Groq API — LLaMA 3.3 70B |
| Auth | JWT (jose) |
| Servidor | Uvicorn (porta 3738 interna) |
| Frontend dev | Next.js dev server (porta 3737 pública) |

---

## Rotas de API (`/api/v1/`)

| Prefixo | Recurso |
|---|---|
| `/auth` | Registro, login, perfil atual |
| `/employees` | CRUD de liderados |
| `/events` | CRUD de eventos comportamentais |
| `/scores` | Cálculo e histórico de scores |
| `/objectives` | OKRs e metas |
| `/pdis` | Planos de desenvolvimento (SMART) |
| `/one-on-ones` | Registros de 1:1 |
| `/ai` | Endpoints de IA (Groq) |
| `/jira` | Integração e métricas Jira |

---

## Páginas do Frontend

| Rota | Página |
|---|---|
| `/login` | Autenticação JWT |
| `/employees` | Lista de liderados |
| `/employees/[id]` | Perfil individual + radar |
| `/events` | Timeline e registro de eventos |
| `/scores` | Histórico e breakdown de scores |
| `/pdi` | Planos de desenvolvimento |
| `/objectives` | OKRs e metas |
| `/one-on-one` | Resumos de 1:1 (IA) |
| `/jira-produtividade` | Dashboard de produtividade Jira |
| `/admin` | Vinculação de contas Jira e configurações |
