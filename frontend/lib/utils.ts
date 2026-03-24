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
  execution: "Entrega",
  performance: "Resultado",
  hard_skills: "Hard Skills",
  soft_skills: "Soft Skills",
  culture: "Cultura",
  evolution: "Evolução",
  innovation: "Inovação",
}

export const DIMENSION_COLORS: Record<string, string> = {
  execution: "#3b82f6",
  performance: "#22c55e",
  hard_skills: "#f59e0b",
  soft_skills: "#8b5cf6",
  culture: "#ec4899",
  evolution: "#06b6d4",
  innovation: "#f97316",
}

export function scoreColor(score: number) {
  if (score >= 8) return "text-green-600"
  if (score >= 6) return "text-blue-600"
  if (score >= 4) return "text-yellow-600"
  return "text-red-600"
}

export function scoreBg(score: number) {
  if (score >= 8) return "bg-green-50 border-green-200"
  if (score >= 6) return "bg-blue-50 border-blue-200"
  if (score >= 4) return "bg-yellow-50 border-yellow-200"
  return "bg-red-50 border-red-200"
}
