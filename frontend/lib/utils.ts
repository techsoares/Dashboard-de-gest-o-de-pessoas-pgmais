import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(new Date(date))
}

export function formatScore(score: number) {
  return score.toFixed(1)
}

export const DIMENSION_LABELS: Record<string, string> = {
  resiliencia_evolutiva: "Resiliência Evolutiva",
  empatia_multifocal: "Empatia Multifocal",
  pensamento_critico: "Pensamento Crítico",
  tomada_de_decisoes: "Tomada de Decisões",
  cocriacao_criatividade: "Co-criação e Criatividade",
  habilidades_tecnicas: "Habilidades Técnicas",
  engajamento: "Engajamento",
}

export const DIMENSION_COLORS: Record<string, string> = {
  resiliencia_evolutiva: "#3b82f6",
  empatia_multifocal: "#22c55e",
  pensamento_critico: "#f59e0b",
  tomada_de_decisoes: "#8b5cf6",
  cocriacao_criatividade: "#ec4899",
  habilidades_tecnicas: "#06b6d4",
  engajamento: "#f97316",
}

export const DIMENSION_CRITERIA: Record<string, string[]> = {
  resiliencia_evolutiva: [
    "Assume responsabilidade por erros e acertos",
    "Solicita feedback e aplica as mudanças necessárias",
    "Transforma falhas em oportunidades de autodesenvolvimento",
  ],
  empatia_multifocal: [
    "Trata as pessoas com respeito e integridade",
    "Adapta sua comunicação conforme público ou contexto",
    "Ouve e equilibra as necessidades de todos ao tomar decisões",
  ],
  pensamento_critico: [
    "Identifica problemas em potencial antes que afetem a empresa",
    "Avalia todas as possibilidades e os prós e contras de cada solução",
    "Contesta processos existentes para incentivar melhores resultados",
  ],
  tomada_de_decisoes: [
    "Busca indicadores e informações antes de decidir",
    "Age no tempo adequado considerando urgência e prioridade",
    "Avisa rapidamente quando algo bloqueia o trabalho ou exige decisão superior",
  ],
  cocriacao_criatividade: [
    "Não tem medo de tentar algo novo para resolver problemas",
    "Traz novas ideias para atingir os objetivos da área",
    "Trabalha em conjunto para desenvolver e implementar coisas novas",
  ],
  habilidades_tecnicas: [
    "Conhecimento e domínio das competências específicas da função",
  ],
  engajamento: [
    "Envolvimento, dedicação e conexão com o trabalho, equipe e ambiente",
  ],
}

export const SCORE_LABELS: Record<number, string> = {
  1: "Necessita suporte",
  2: "Em desenvolvimento",
  3: "Performance sólida",
  4: "Performance destaque",
}

export function scoreLabel(score: number): string {
  const rounded = Math.round(score)
  return SCORE_LABELS[rounded] ?? score.toFixed(1)
}

// Escala 1–4
export function scoreColor(score: number) {
  if (score >= 3.5) return "text-green-600"
  if (score >= 2.5) return "text-blue-600"
  if (score >= 1.5) return "text-yellow-600"
  return "text-red-600"
}

export function scoreBg(score: number) {
  if (score >= 3.5) return "bg-green-50 border-green-200"
  if (score >= 2.5) return "bg-blue-50 border-blue-200"
  if (score >= 1.5) return "bg-yellow-50 border-yellow-200"
  return "bg-red-50 border-red-200"
}
