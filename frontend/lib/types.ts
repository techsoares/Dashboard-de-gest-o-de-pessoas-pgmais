export type Dimension =
  | "execution"
  | "performance"
  | "hard_skills"
  | "soft_skills"
  | "culture"
  | "evolution"
  | "innovation"

export const DIMENSION_LABELS: Record<Dimension, string> = {
  execution: "Entrega",
  performance: "Resultado",
  hard_skills: "Hard Skills",
  soft_skills: "Soft Skills",
  culture: "Cultura",
  evolution: "Evolução",
  innovation: "Inovação",
}

export interface Employee {
  id: number
  name: string
  role: string
  department: string
  manager_id?: number | null
  status: string
  hire_date?: string | null
  created_at: string
  updated_at: string
}

export interface EmployeeCreate {
  name: string
  role: string
  department: string
  manager_id?: number | null
  status?: string
  hire_date?: string | null
}

export interface BehaviorEvent {
  id: number
  employee_id: number
  description: string
  dimension: Dimension
  type: "positive" | "negative" | "neutral"
  impact: number
  confidence: number
  source?: string | null
  date: string
  expired: boolean
  expired_at?: string | null
  created_at: string
}

export interface BehaviorEventCreate {
  employee_id: number
  description: string
  dimension: Dimension
  type: "positive" | "negative" | "neutral"
  impact: number
  confidence?: number
  source?: string | null
  date?: string | null
}

export interface Score {
  id: number
  employee_id: number
  dimension: Dimension
  base_score: number
  adjustment: number
  final_score: number
  period: string
  calculated_at: string
}

export interface RadarData {
  dimension: string
  score: number
  fullMark: number
}

export interface PDI {
  id: number
  employee_id: number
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
  employee_id: number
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
  id: number
  employee_id: number
  summary: string
  strengths: string[]
  improvements: string[]
  action_plan: string[]
  generated_at: string
}

export interface AIClassification {
  dimension: Dimension
  type: "positive" | "negative" | "neutral"
  impact: number
  confidence: number
}
