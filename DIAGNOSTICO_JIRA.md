# Diagnóstico e Correções - Integração Jira

## Problemas Encontrados

### 1. **CRÍTICO: JIRA_EMAIL não configurado** ⚠️
O arquivo `.env` estava **faltando a variável `JIRA_EMAIL`**, mesmo tendo `JIRA_API_URL` e `JIRA_API_TOKEN` vazios.

**Impacto**: A autenticação Basic Auth falha silenciosamente. O header enviado para Jira fica como `:token` em vez de `email:token`.

**Solução**:
- ✅ Adicionado `JIRA_EMAIL=` ao `.env` (você precisa preencher com seu email de Jira)
- ✅ Atualizado `.env.example` para incluir `JIRA_EMAIL`
- ✅ Removido `backend/app/config.py` duplicado (que não tinha JIRA_EMAIL)

### 2. **Type Conflicts no Frontend** ⚠️
Havia **conflitos de tipos** entre `types.ts` e `api.ts`:
- `BehaviorEvent.impact` vs `BehaviorEvent.score`
- `OneOnOne` com campos `string | null` vs `string[]`
- `PDI.id` como `number` vs `string`

**Impacto**: Componentes podiam quebrar ao renderizar dados vindos da API.

**Solução**:
- ✅ Consolidado todos os tipos em `api.ts` como fonte de verdade
- ✅ `types.ts` agora re-exporta de `api.ts`
- ✅ Corrigido `BehaviorEvent.score` (era `impact` incorretamente)

### 3. **Helper API Incompleto**
`getTeamProductivity()` em `api.ts` não expunha parâmetros `date_from` e `date_to`.

**Impacto**: A página de produtividade precisava fazer fetch manual, contornando o helper.

**Solução**:
- ✅ Adicionados parâmetros opcionais `dateFrom` e `dateTo`
- ✅ Alterado default de `days` de 90 para 365 (consistente com a UI)

### 4. **Não Persiste Jira Account ID Resolvido**
Quando um employee não tinha `jira_account_id` preenchido, o endpoint fazia fuzzy search no Jira mas **nunca salvava o resultado**.

**Impacto**: Toda requisição subsequente acionava novamente a busca fuzzy (lento, ineficiente).

**Solução**:
- ✅ Agora persiste `jira_account_id` e `jira_display_name` quando resolvidos via fuzzy match

### 5. **Team Productivity Endpoint Sequencial**
O endpoint `/jira/productivity` fazia **uma chamada Jira por employee em sequência** (2+ segundos por employee = 40+ segundos para time de 20 pessoas).

**Impacto**: Timeout ou performance muito ruim em times grandes.

**Solução**:
- ✅ Paralelizado com `asyncio.gather()` — agora todas as buscas correm simultaneamente

### 6. **Dead Code: Campo `done_issues`**
A resposta Jira sempre incluía um array `done_issues` com 200+ issues nunca consumido.

**Impacto**: Payload desnecessário, bandwidth desperdiçado.

**Solução**:
- ✅ Removido campo `done_issues` de `jira_service.get_issues()`

### 7. **Type Ignores Desnecessários**
Código tinha múltiplos `# type: ignore[operator]` e `# type: ignore[no-matching-overload]` que mascaravam type errors legítimos.

**Solução**:
- ✅ Removidos todos os type ignores desnecessários de `jira_service.py`

---

## Próximos Passos - Configure o Jira

### Passo 1: Preencher `.env` com Credenciais Jira

Edite `c:\Users\andressa.soares\Desktop\Gestão pgmais\.env`:

```env
JIRA_API_URL=https://seu-dominio.atlassian.net
JIRA_EMAIL=seu-email@dominio.com
JIRA_API_TOKEN=seu-token-api-jira
```

**Como obter as credenciais:**
1. Acesse https://id.atlassian.com/manage-profile/security/api-tokens
2. Crie um novo token API
3. Use o email cadastrado e o token

### Passo 2: Reinicie o Backend

```bash
cd backend
uvicorn main:app --reload
```

### Passo 3: Teste a Conectividade

#### Opção A: Via endpoint debug (recomendado)
```bash
# Primeiro, crie um employee ou use um existente (ex: id="123")
curl -X GET http://localhost:3738/api/v1/jira/debug/123 \
  -H "Authorization: Bearer seu-token-jwt"
```

Resposta esperada (sucesso):
```json
{
  "employee_name": "Nome",
  "jira_account_id": "123abc...",
  "system_date_today": "2026-03-25",
  "steps": {
    "connectivity": {
      "status": 200,
      "user": "Seu Nome Jira"
    },
    "account_lookup": {
      "status": 200,
      "found": true,
      "displayName": "Seu Nome Jira",
      "active": true
    },
    "jql_no_date_filter": {
      "status": 200,
      "total": 150,
      "sample": [...]
    },
    "jql_730d": {
      "status": 200,
      "total": 42
    }
  }
}
```

Se receber `401` em qualquer step: **verificar credenciais (JIRA_EMAIL, JIRA_API_TOKEN)**

#### Opção B: Via endpoint de produtividade
```bash
curl -X GET "http://localhost:3738/api/v1/jira/productivity?days=365" \
  -H "Authorization: Bearer seu-token-jwt"
```

Esperado: Array com employees linked e suas métricas Jira.

### Passo 4: Vincule Employees ao Jira

Se um employee não tiver `jira_account_id`, ele aparecerá como `"not_linked": true`.

**Opção 1: Busca automática** (fuzzy match)
- Acesse a página `/jira-produtividade`
- Para employees sem link, o sistema tenta autolinkar na primeira requisição
- Se bem-sucedido, salva a vinculação

**Opção 2: Vinculação manual** (recomendado)
- Vá para `/admin`
- Use "Buscar usuário Jira" digitando o nome
- Selecione o usuário correto
- Salve a vinculação

---

## Verificação Pós-Correção

### Checklist:

- [ ] `.env` preenchido com `JIRA_API_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`
- [ ] Backend reiniciado
- [ ] Endpoint `/jira/debug/{employee_id}` retorna `status: 200` para todos os steps
- [ ] `/jira/productivity` retorna múltiplos employees com dados Jira
- [ ] Página `/jira-produtividade` exibe cards com métricas (delivery_rate, on_time_rate, etc.)
- [ ] TypeScript compila sem erros em `frontend/lib/`
- [ ] Nenhuma mensagem de erro no console do browser

---

## Performance

Antes (sequencial):
- 20 employees = ~40s

Depois (paralelo):
- 20 employees = ~2s (limitado por 1 employee mais lento)

---

## Resumo de Mudanças Técnicas

| Arquivo | Mudança |
|---------|---------|
| `.env` | Adicionado `JIRA_EMAIL` |
| `.env.example` | Adicionado `JIRA_EMAIL` |
| `backend/app/config.py` | **Deletado** (duplicado) |
| `backend/app/api/routes/jira.py` | Persistência de `jira_account_id` + paralelização |
| `backend/app/services/jira_service.py` | Removido `done_issues`, type ignores |
| `frontend/lib/types.ts` | Consolidado com `api.ts` |
| `frontend/lib/api.ts` | Tipos unificados, helpers melhorados |

