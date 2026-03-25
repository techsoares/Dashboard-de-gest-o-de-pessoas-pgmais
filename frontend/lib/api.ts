// Dimensions and Types
export type Dimension =
  | "resiliencia_evolutiva"
  | "empatia_multifocal"
  | "pensamento_critico"
  | "tomada_de_decisoes"
  | "cocriacao_criatividade"
  | "habilidades_tecnicas"
  | "engajamento"

export const DIMENSION_LABELS: Record<Dimension, string> = {
  resiliencia_evolutiva: "Resiliência Evolutiva",
  empatia_multifocal: "Empatia Multifocal",
  pensamento_critico: "Pensamento Crítico",
  tomada_de_decisoes: "Tomada de Decisões",
  cocriacao_criatividade: "Co-criação e Criatividade",
  habilidades_tecnicas: "Habilidades Técnicas",
  engajamento: "Engajamento",
}

export interface RadarData {
  dimension: string
  score: number
  fullMark: number
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api/v1"

function getToken() {
  if (typeof window === "undefined") return null
  return localStorage.getItem("token")
}

async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const token = getToken()
  const res = await fetch(`${API_BASE}${endpoint}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
    ...options,
  })
  if (!res.ok) {
    const err = await res.text().catch(() => "Erro desconhecido")
    throw new Error(`${res.status}: ${err}`)
  }
  if (res.status === 204) return undefined as T
  return res.json()
}

// Auth
export async function login(email: string, password: string) {
  const form = new URLSearchParams({ username: email, password })
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  })
  if (!res.ok) throw new Error("Credenciais inválidas")
  return res.json() as Promise<{ access_token: string; token_type: string }>
}

export async function register(email: string, password: string, name: string) {
  return fetchApi("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password, name }),
  })
}

// Employees
export const getEmployees = () => fetchApi<Employee[]>("/employees/")
export const getEmployee = (id: string) => fetchApi<Employee>(`/employees/${id}`)
export const createEmployee = (data: EmployeeCreate) =>
  fetchApi<Employee>("/employees/", { method: "POST", body: JSON.stringify(data) })
export const updateEmployee = (id: string, data: Partial<EmployeeCreate>) =>
  fetchApi<Employee>(`/employees/${id}`, { method: "PATCH", body: JSON.stringify(data) })
export const deleteEmployee = (id: string) =>
  fetchApi<void>(`/employees/${id}`, { method: "DELETE" })

// Events
export const getEvents = (params?: Record<string, string>) => {
  const q = params ? "?" + new URLSearchParams(params).toString() : ""
  return fetchApi<BehaviorEvent[]>(`/events/${q}`)
}
export const createEvent = (data: BehaviorEventCreate) =>
  fetchApi<BehaviorEvent>("/events/", { method: "POST", body: JSON.stringify(data) })
export const updateEvent = (id: string, data: Partial<BehaviorEventCreate>) =>
  fetchApi<BehaviorEvent>(`/events/${id}`, { method: "PATCH", body: JSON.stringify(data) })
export const expireEvent = (id: string) =>
  fetchApi<BehaviorEvent>(`/events/${id}/expire`, { method: "POST" })
export const deleteEvent = (id: string) =>
  fetchApi<void>(`/events/${id}`, { method: "DELETE" })

// Scores
export const calculateScores = (employeeId: string) =>
  fetchApi<Score[]>(`/scores/calculate/${employeeId}`, { method: "POST" })
export const getScores = (employeeId: string) =>
  fetchApi<Score[]>(`/scores/${employeeId}`)
export const getLatestScores = (employeeId: string) =>
  fetchApi<Score[]>(`/scores/${employeeId}/latest`)

// PDIs
export const getPDIs = (employeeId?: string) => {
  const q = employeeId ? `?employee_id=${employeeId}` : ""
  return fetchApi<PDI[]>(`/pdis/${q}`)
}
export const createPDI = (data: PDICreate) =>
  fetchApi<PDI>("/pdis/", { method: "POST", body: JSON.stringify(data) })
export const updatePDI = (id: string, data: Partial<PDICreate>) =>
  fetchApi<PDI>(`/pdis/${id}`, { method: "PATCH", body: JSON.stringify(data) })
export const deletePDI = (id: string) =>
  fetchApi<void>(`/pdis/${id}`, { method: "DELETE" })

// One-on-Ones
export const getOneOnOnes = (employeeId?: string) => {
  const q = employeeId ? `?employee_id=${employeeId}` : ""
  return fetchApi<OneOnOne[]>(`/one-on-ones/${q}`)
}
export const generateOneOnOne = (employeeId: string) =>
  fetchApi<OneOnOne>(`/ai/generate-one-on-one/${employeeId}`, { method: "POST" })

// AI
export const classifyEvent = (text: string) =>
  fetchApi<AIClassification>("/ai/classify", { method: "POST", body: JSON.stringify({ text }) })
export const generateFeedback = (employeeId: string) =>
  fetchApi<{ feedback: string }>(`/ai/generate-feedback/${employeeId}`, { method: "POST" })
export const detectPatterns = (employeeId: string) =>
  fetchApi<{ patterns: PatternResult[] }>(`/ai/detect-patterns/${employeeId}`, { method: "POST" })
export const generatePDISuggestions = (employeeId: string) =>
  fetchApi<{ pdi_suggestions: PDISuggestion[] }>(`/ai/generate-pdi/${employeeId}`, { method: "POST" })
export const generateScoreSummary = (employeeId: string, period: string) =>
  fetchApi<ScoreSummary>(`/ai/generate-score-summary/${employeeId}?period=${encodeURIComponent(period)}`, { method: "POST" })

// Objectives
export const getObjectives = (employeeId?: string, status?: string) => {
  const params = new URLSearchParams()
  if (employeeId) params.set("employee_id", employeeId)
  if (status) params.set("status", status)
  const q = params.toString() ? `?${params.toString()}` : ""
  return fetchApi<Objective[]>(`/objectives/${q}`)
}
export const createObjective = (data: ObjectiveCreate) =>
  fetchApi<Objective>("/objectives/", { method: "POST", body: JSON.stringify(data) })
export const updateObjective = (id: string, data: Partial<ObjectiveCreate>) =>
  fetchApi<Objective>(`/objectives/${id}`, { method: "PATCH", body: JSON.stringify(data) })
export const deleteObjective = (id: string) =>
  fetchApi<void>(`/objectives/${id}`, { method: "DELETE" })

export const createGoal = (objectiveId: string, data: GoalCreate) =>
  fetchApi<Goal>(`/objectives/${objectiveId}/goals`, { method: "POST", body: JSON.stringify(data) })
export const updateGoal = (objectiveId: string, goalId: string, data: Partial<GoalCreate>) =>
  fetchApi<Goal>(`/objectives/${objectiveId}/goals/${goalId}`, { method: "PATCH", body: JSON.stringify(data) })
export const deleteGoal = (objectiveId: string, goalId: string) =>
  fetchApi<void>(`/objectives/${objectiveId}/goals/${goalId}`, { method: "DELETE" })

export const importObjectivesXlsx = async (
  employeeId: string,
  file: File,
): Promise<{ imported_objectives: number; imported_goals: number; errors: string[] }> => {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null
  const form = new FormData()
  form.append("file", file)
  const res = await fetch(
    `${API_BASE}/objectives/import?employee_id=${encodeURIComponent(employeeId)}`,
    {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    },
  )
  if (!res.ok) {
    const err = await res.text().catch(() => "Erro desconhecido")
    throw new Error(`${res.status}: ${err}`)
  }
  return res.json()
}

// Types
export interface Employee {
  id: string
  name: string
  role: string | null
  department: string | null
  evolution_goal: string | null
  dimension_weights: Record<string, number>
  jira_account_id: string | null
  jira_display_name: string | null
  active: boolean
  created_at: string
  updated_at: string
}

export interface EmployeeCreate {
  name: string
  role?: string
  department?: string
  evolution_goal?: string
  dimension_weights?: Record<string, number>
  jira_account_id?: string
  jira_display_name?: string
}

export interface BehaviorEvent {
  id: string
  employee_id: string
  date: string
  type: "positive" | "negative" | "neutral"
  dimension: string
  description: string
  score: number
  confidence: number
  ai_suggested: boolean
  expired: boolean
  created_at: string
}

export interface BehaviorEventCreate {
  employee_id: string
  date?: string
  type?: string
  dimension?: string
  description: string
  score?: number
  confidence?: number
  ai_suggested?: boolean
}

export interface Score {
  id: string
  employee_id: string
  dimension: string
  period: string
  base_score: number
  contextual_adjustment: number
  final_score: number
  calculated_at: string
}

export interface PDI {
  id: string
  employee_id: string
  title: string
  specific: string
  measurable: string
  achievable: string
  relevant: string
  time_bound: string
  status: string
  progress: number
  created_at: string
  updated_at: string
}

export interface PDICreate {
  employee_id: string
  title: string
  specific: string
  measurable: string
  achievable: string
  relevant: string
  time_bound: string
  status?: string
  progress?: number
}

export interface OneOnOne {
  id: string
  employee_id: string
  date: string
  summary: string
  strengths: string | null
  improvements: string | null
  action_plan: string | null
  ai_generated: boolean
  created_at: string
}

export interface AIClassification {
  tipo: string
  dimensao: string
  subcategoria: string
  impacto_sugerido: number
  confianca_sugerida: number
  justificativa: string
}

export interface PatternResult {
  padrao: string
  descricao: string
  dimensoes_afetadas: string[]
  frequencia: string
  tendencia: string
  recomendacao: string
}

export interface PDISuggestion {
  titulo: string
  specific: string
  measurable: string
  achievable: string
  relevant: string
  time_bound: string
  dimensao_alvo: string
  prioridade: string
}

export interface Goal {
  id: string
  objective_id: string
  employee_id: string
  title: string
  description: string | null
  target_value: number | null
  current_value: number | null
  unit: string | null
  due_date: string | null
  status: string
  created_at: string
  updated_at: string
}

export interface GoalCreate {
  objective_id: string
  employee_id: string
  title: string
  description?: string
  target_value?: number
  current_value?: number
  unit?: string
  due_date?: string
  status?: string
}

export interface Objective {
  id: string
  employee_id: string
  title: string
  description: string | null
  start_date: string | null
  end_date: string | null
  progress: number
  status: string
  active: boolean
  goals: Goal[]
  created_at: string
  updated_at: string
}

export interface JiraMetrics {
  period_start: string
  period_end: string
  jira_user: string
  jira_match_score: number
  total_assigned: number
  total_done: number
  total_in_progress: number
  delivery_rate: number | null
  bugs_total: number
  bugs_done: number
  issues_by_type: Record<string, number>
}

export interface ScoreSummary {
  resumo_geral: string
  ponto_mais_forte: string
  principal_gap: string
  tendencia: "positiva" | "estavel" | "atencao"
  destaques: string[]
  alertas: string[]
  recomendacoes: string[]
  jira_metrics?: JiraMetrics | null
}

// Jira
export const searchJiraUsers = (query: string) =>
  fetchApi<JiraUser[]>(`/jira/users/search?query=${encodeURIComponent(query)}`)

export const getTeamProductivity = (
  days = 365,
  dateFrom?: string,
  dateTo?: string,
) => {
  const params = new URLSearchParams()
  params.set("days", days.toString())
  if (dateFrom) params.set("date_from", dateFrom)
  if (dateTo) params.set("date_to", dateTo)
  return fetchApi<JiraProductivity[]>(`/jira/productivity?${params.toString()}`)
}

export const getEmployeeProductivity = (
  employeeId: string,
  days = 365,
  dateFrom?: string,
  dateTo?: string,
) => {
  const params = new URLSearchParams()
  params.set("days", days.toString())
  if (dateFrom) params.set("date_from", dateFrom)
  if (dateTo) params.set("date_to", dateTo)
  return fetchApi<JiraProductivity>(`/jira/productivity/${employeeId}?${params.toString()}`)
}

export interface JiraUser {
  accountId: string
  displayName: string
  emailAddress: string
  avatarUrl: string
}

export interface JiraProductivity {
  employee_id: string
  employee_name: string
  employee_role: string | null
  employee_dept?: string | null
  jira_account_id: string | null
  jira_display_name: string | null
  not_linked: boolean
  error?: string
  period_start?: string
  period_end?: string
  total_assigned?: number
  total_done?: number
  total_in_progress?: number
  delivery_rate?: number | null
  avg_lead_time_days?: number | null
  done_with_duedate?: number
  late_deliveries?: number
  late_deliveries_rate?: number | null
  on_time_rate?: number | null
  bugs_total?: number
  bugs_done?: number
  issues_by_type?: Record<string, number>
  issues_by_activity?: Record<string, number>
  avg_score_atribuido?: number | null
  sprints?: string[]
}

export interface ObjectiveCreate {
  employee_id: string
  title: string
  description?: string
  start_date?: string
  end_date?: string
  progress?: number
  status?: string
}
