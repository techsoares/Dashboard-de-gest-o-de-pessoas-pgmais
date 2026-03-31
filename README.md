# PGMais — Plataforma de Gestão de Performance

MVP de avaliação contínua de liderados com foco em evolução profissional baseada em evidência.

---

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Backend | FastAPI + SQLAlchemy (async) + asyncpg |
| Banco | PostgreSQL |
| IA | Groq API (LLaMA 3.3 70B) |
| Frontend | Next.js 14 (App Router) + shadcn/ui + Tailwind |

---

## Estrutura de Pastas

```
.
├── backend/
│   ├── main.py                  # Ponto de entrada FastAPI
│   ├── requirements.txt
│   └── app/
│       ├── api/routes/          # auth, employees, events, scores, pdis, one_on_ones, ai
│       ├── models/              # SQLAlchemy ORM models
│       ├── schemas/             # Pydantic schemas
│       ├── services/            # ai_service, jira_service, feedz_service, auth_service
│       ├── core/                # config.py
│       └── database.py          # engine + Base + get_db
├── frontend/
│   ├── app/                     # Next.js App Router pages
│   │   ├── employees/           # Lista + detalhe do colaborador
│   │   ├── events/              # Timeline de eventos
│   │   ├── scores/              # Scores por dimensão
│   │   ├── one-on-one/          # Reuniões 1:1
│   │   └── pdi/                 # Planos de desenvolvimento SMART
│   ├── components/
│   │   ├── sidebar.tsx
│   │   └── ui/                  # shadcn/ui components
│   └── lib/
│       ├── api.ts               # Todas as chamadas à API
│       └── utils.ts             # Helpers + constantes
└── context/
    └── product_context.md       # Contexto do produto e regras de negócio
```

---

## Configuração

### 1. Banco de dados

```bash
# Criar banco PostgreSQL
createdb pgmais
```

### 2. Backend (porta interna 3738)

```bash
cd backend

# Criar ambiente virtual
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # Linux/Mac

# Instalar dependências
pip install -r requirements.txt
```

Edite o `.env` na raiz:

```env
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/pgmais
GROQ_API_KEY=gsk_sua_chave_aqui
JIRA_API_URL=https://seu-dominio.atlassian.net
JIRA_API_TOKEN=
FEEDZ_API_URL=https://api.feedz.com.br
FEEDZ_API_KEY=
APP_ENV=development
JWT_SECRET=troque-por-string-segura-aleatoria
```

> Obtenha sua chave Groq em: https://console.groq.com

```bash
# Iniciar o backend na porta interna 3738
cd backend
uvicorn main:app --reload --port 3738
```

### 3. Frontend (porta pública 3737)

```bash
cd frontend
npm install
npm run dev
```

### Acesso

| Serviço | URL |
|---------|-----|
| **Aplicação** | http://localhost:3737 |
| **API Docs** | http://localhost:3738/docs |

O frontend (porta **3737**) é a única porta que o usuário precisa acessar.  
Todas as chamadas `/api/v1/*` são repassadas automaticamente pelo Next.js para o backend na porta **3738**.

---

## Primeiro Uso

1. Acesse `http://localhost:3000`
2. O sistema redireciona para `/employees`
3. Clique em **"Novo Liderado"** para cadastrar um colaborador
4. Acesse o perfil do colaborador e clique em **"Calcular Scores"**
5. Registre eventos comportamentais em **Eventos**
6. Gere resumos de 1:1 com IA em **1:1**
7. Crie PDIs SMART em **PDI**

> **Nota de segurança:** Agora a autenticação JWT é obrigatória para acessar os endpoints de dados (`/api/v1/employees`, `/events`, `/scores`, `/pdis`, `/one-on-ones`, `/ai`, `/objectives`, `/jira`).
> - o backend requer `Authorization: Bearer <token>` em todas as rotas protegidas
> - as rotas `/api/v1/auth/login` e `/api/v1/auth/register` permanecem abertas
> - evite commitar `.env` (já está em `.gitignore`)
>
---

## Funcionalidades do MVP

### Colaboradores
- Cadastro com nome, cargo, departamento
- Objetivo de evolução editável inline
- Dashboard individual com radar de competências

### Eventos Comportamentais
- Registro com descrição obrigatória
- Classificação automática por IA (tipo, dimensão, impacto sugerido)
- Expiração manual (nunca automática)
- Filtro por colaborador

### Scores
- Cálculo automático: Score Base (Jira/Feedz mock) + Ajuste Contextual (eventos)
- Fórmula: `Score Final = Base + Σ(impacto × confiança × fator_recência)`
- Fator de recência: `max(0, 1 - dias/180)`
- Limite de ajuste: ±2 por dimensão
- Radar de competências visual

### 1:1
- Geração automática com IA baseada em eventos e scores
- Estrutura: resumo, pontos fortes, pontos de melhoria, plano de ação

### PDI
- Estrutura SMART obrigatória (Specific, Measurable, Achievable, Relevant, Time-bound)
- Geração de sugestões por IA baseada nos gaps identificados
- Acompanhamento de progresso com slider

---

## Integrações

| Integração | Status |
|-----------|--------|
| Groq AI | ✅ Funcional (requer API key) |
| Jira | 🔶 Mock (dados simulados realistas) |
| Feedz | 🔶 Mock (dados simulados realistas) |

Para ativar Jira/Feedz reais, implemente os métodos `TODO` em `backend/app/services/jira_service.py` e `feedz_service.py`.

---

## API Endpoints

```
POST   /api/v1/auth/register
POST   /api/v1/auth/login
GET    /api/v1/auth/me

GET    /api/v1/employees/
POST   /api/v1/employees/
GET    /api/v1/employees/{id}
PATCH  /api/v1/employees/{id}
DELETE /api/v1/employees/{id}

GET    /api/v1/events/
POST   /api/v1/events/
PATCH  /api/v1/events/{id}
POST   /api/v1/events/{id}/expire
DELETE /api/v1/events/{id}

POST   /api/v1/scores/calculate/{employee_id}
GET    /api/v1/scores/{employee_id}
GET    /api/v1/scores/{employee_id}/latest

GET    /api/v1/pdis/
POST   /api/v1/pdis/
PATCH  /api/v1/pdis/{id}
DELETE /api/v1/pdis/{id}

GET    /api/v1/one-on-ones/
POST   /api/v1/one-on-ones/

POST   /api/v1/ai/classify
POST   /api/v1/ai/generate-one-on-one/{employee_id}
POST   /api/v1/ai/generate-feedback/{employee_id}
POST   /api/v1/ai/detect-patterns/{employee_id}
POST   /api/v1/ai/generate-pdi/{employee_id}
```

---

## Princípios do Sistema

1. **Avaliação baseada em dados + contexto** — comentários são obrigatórios
2. **Score nunca é puramente subjetivo** — sempre há base objetiva
3. **IA nunca decide nota final** — apenas sugere e analisa
4. **Tudo é rastreável** — cada score tem origem auditável
5. **Foco em evolução** — não apenas avaliação pontual
6. **SMART obrigatório** — todo PDI segue a metodologia
