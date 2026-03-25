"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  BarChart, Bar, RadarChart, PolarGrid, PolarAngleAxis, Radar,
  ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Cell,
} from "recharts"
import { RefreshCw, BarChart3, Sparkles, ChevronDown, ChevronUp, TrendingUp, TrendingDown, Minus, AlertTriangle, CheckCircle2, Lightbulb, Ticket } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import {
  getEmployees, getLatestScores, calculateScores, generateScoreSummary,
  type Employee, type Score, type ScoreSummary, type JiraMetrics,
} from "@/lib/api"
import { DIMENSION_LABELS, DIMENSION_COLORS, formatScore, scoreColor, scoreLabel } from "@/lib/utils"
import { toast } from "sonner"

const PERIODS = [
  { label: "Últimos 30 dias",  value: "últimos 30 dias",  days: 30  },
  { label: "Últimos 90 dias",  value: "últimos 90 dias",  days: 90  },
  { label: "Últimos 6 meses", value: "últimos 6 meses",  days: 180 },
  { label: "Último ano",      value: "último ano",       days: 365 },
]

interface EmployeeData {
  employee: Employee
  scores: Score[]
  overall: number
  summary: ScoreSummary | null
  expanded: boolean
  loadingSummary: boolean
}

function JiraMetricsPanel({ metrics }: { metrics: JiraMetrics }) {
  const rate = metrics.delivery_rate != null ? `${(metrics.delivery_rate * 100).toFixed(0)}%` : "N/A"
  return (
    <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3">
      <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide flex items-center gap-1 mb-2">
        <Ticket className="h-3 w-3" /> Jira — {metrics.period_start} a {metrics.period_end}
        <span className="ml-1 font-normal normal-case text-blue-500">({metrics.jira_user})</span>
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="text-center">
          <p className="text-lg font-bold text-blue-800">{metrics.total_assigned}</p>
          <p className="text-[10px] text-blue-600">Atribuídos</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-bold text-green-700">{metrics.total_done}</p>
          <p className="text-[10px] text-green-600">Concluídos</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-bold text-amber-700">{metrics.total_in_progress}</p>
          <p className="text-[10px] text-amber-600">Em andamento</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-bold text-blue-800">{rate}</p>
          <p className="text-[10px] text-blue-600">Taxa entrega</p>
        </div>
      </div>
      {metrics.bugs_total > 0 && (
        <p className="text-xs text-muted-foreground mt-1.5">
          Bugs: {metrics.bugs_done}/{metrics.bugs_total} resolvidos
        </p>
      )}
    </div>
  )
}

function TendenciaIcon({ t }: { t: ScoreSummary["tendencia"] }) {
  if (t === "positiva") return <TrendingUp className="h-4 w-4 text-green-600" />
  if (t === "atencao")  return <TrendingDown className="h-4 w-4 text-red-500" />
  return <Minus className="h-4 w-4 text-yellow-500" />
}

function TendenciaBadge({ t }: { t: ScoreSummary["tendencia"] }) {
  const map = {
    positiva: "bg-green-100 text-green-700",
    estavel:  "bg-yellow-100 text-yellow-700",
    atencao:  "bg-red-100 text-red-700",
  }
  const label = { positiva: "Positiva", estavel: "Estável", atencao: "Atenção" }
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${map[t]}`}>
      <TendenciaIcon t={t} />
      {label[t]}
    </span>
  )
}

export default function ScoresPage() {
  const [data, setData]       = useState<EmployeeData[]>([])
  const [loading, setLoading] = useState(true)
  const [period, setPeriod]   = useState(PERIODS[1])
  const [calculating, setCalculating] = useState<string | null>(null)

  useEffect(() => { loadAll() }, [])

  async function loadAll() {
    setLoading(true)
    try {
      const employees = await getEmployees()
      const results = await Promise.all(
        employees.filter(e => e.active).map(async (emp) => {
          const scores = await getLatestScores(emp.id).catch(() => [])
          const overall = scores.length > 0
            ? scores.reduce((s, sc) => s + sc.final_score, 0) / scores.length
            : 0
          return { employee: emp, scores, overall, summary: null, expanded: false, loadingSummary: false }
        })
      )
      setData(results)
    } catch {
      toast.error("Erro ao carregar scores")
    } finally {
      setLoading(false)
    }
  }

  async function handleCalculate(employeeId: string) {
    setCalculating(employeeId)
    try {
      const newScores = await calculateScores(employeeId)
      const overall = newScores.reduce((s, sc) => s + sc.final_score, 0) / newScores.length
      setData(prev => prev.map(d =>
        d.employee.id === employeeId
          ? { ...d, scores: newScores, overall, summary: null }
          : d
      ))
      toast.success("Scores calculados")
    } catch {
      toast.error("Erro ao calcular scores")
    } finally {
      setCalculating(null)
    }
  }

  async function handleSummary(employeeId: string) {
    setData(prev => prev.map(d =>
      d.employee.id === employeeId ? { ...d, loadingSummary: true, expanded: true } : d
    ))
    try {
      const summary = await generateScoreSummary(employeeId, period.value)
      setData(prev => prev.map(d =>
        d.employee.id === employeeId ? { ...d, summary, loadingSummary: false } : d
      ))
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : ""
      toast.error(msg.includes("422") ? "Calcule os scores primeiro" : "Erro ao gerar análise com IA")
      setData(prev => prev.map(d =>
        d.employee.id === employeeId ? { ...d, loadingSummary: false } : d
      ))
    }
  }

  function toggleExpanded(employeeId: string) {
    setData(prev => prev.map(d =>
      d.employee.id === employeeId ? { ...d, expanded: !d.expanded } : d
    ))
  }

  const radarData = (scores: Score[]) =>
    scores.map(s => ({
      dimension: DIMENSION_LABELS[s.dimension] || s.dimension,
      score: s.final_score,
      fullMark: 4,
    }))

  const barData = (scores: Score[]) =>
    scores.map(s => ({
      name: DIMENSION_LABELS[s.dimension] || s.dimension,
      score: parseFloat(s.final_score.toFixed(1)),
      base: parseFloat(s.base_score.toFixed(1)),
      color: DIMENSION_COLORS[s.dimension] || "#6b7280",
    }))

  if (loading) {
    return (
      <div className="p-8 max-w-6xl mx-auto space-y-4">
        <div className="h-8 w-48 bg-muted rounded animate-pulse" />
        {[1, 2].map(i => <div key={i} className="h-52 bg-muted rounded animate-pulse" />)}
      </div>
    )
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Scores por Dimensão</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Visão consolidada — {data.length} colaborador{data.length !== 1 ? "es" : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Período:</span>
          <Select value={period.value} onValueChange={v => setPeriod(PERIODS.find(p => p.value === v) || PERIODS[1])}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIODS.map(p => (
                <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <BarChart3 className="h-12 w-12 mx-auto mb-4 opacity-30" />
          <p>Nenhum colaborador cadastrado.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {data.map(({ employee, scores, overall, summary, expanded, loadingSummary }) => (
            <Card key={employee.id} className="overflow-hidden">
              {/* Card header */}
              <CardHeader className="pb-3 border-b">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="text-primary font-bold text-sm">
                        {employee.name.split(" ").map(n => n[0]).slice(0, 2).join("")}
                      </span>
                    </div>
                    <div>
                      <Link href={`/employees/${employee.id}`} className="font-semibold hover:underline">
                        {employee.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{employee.role || "—"}</p>
                    </div>
                    {summary && <TendenciaBadge t={summary.tendencia} />}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {overall > 0 && (
                      <div className="text-right mr-1">
                        <p className="text-xs text-muted-foreground">Score geral</p>
                        <p className={`text-2xl font-bold leading-none ${scoreColor(overall)}`}>
                          {formatScore(overall)}
                        </p>
                      </div>
                    )}
                    <Button
                      variant="outline" size="sm"
                      onClick={() => handleCalculate(employee.id)}
                      disabled={calculating === employee.id}
                    >
                      <RefreshCw className={`h-3.5 w-3.5 mr-1 ${calculating === employee.id ? "animate-spin" : ""}`} />
                      {scores.length === 0 ? "Calcular" : "Atualizar"}
                    </Button>
                    {scores.length > 0 && (
                      <Button
                        variant="outline" size="sm"
                        onClick={() => handleSummary(employee.id)}
                        disabled={loadingSummary}
                      >
                        <Sparkles className={`h-3.5 w-3.5 mr-1 text-purple-500 ${loadingSummary ? "animate-pulse" : ""}`} />
                        {loadingSummary ? "Analisando..." : "Análise IA"}
                      </Button>
                    )}
                    {scores.length > 0 && (
                      <Button
                        variant="ghost" size="sm"
                        onClick={() => toggleExpanded(employee.id)}
                      >
                        {expanded
                          ? <ChevronUp className="h-4 w-4" />
                          : <ChevronDown className="h-4 w-4" />}
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>

              {scores.length > 0 && (
                <CardContent className="pt-4 space-y-4">
                  {/* Mini score badges sempre visíveis */}
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                    {scores.map(s => (
                      <div key={s.id} className="text-center">
                        <p className="text-[10px] text-muted-foreground truncate mb-1">
                          {DIMENSION_LABELS[s.dimension]}
                        </p>
                        <p className={`text-base font-bold ${scoreColor(s.final_score)}`}>
                          {formatScore(s.final_score)}
                        </p>
                        <p className={`text-[9px] ${scoreColor(s.final_score)}`}>{scoreLabel(s.final_score)}</p>
                        <Progress value={(s.final_score - 1) / 3 * 100} className="h-1 mt-1" />
                      </div>
                    ))}
                  </div>

                  {/* Seção expandida: gráficos + IA */}
                  {expanded && (
                    <div className="space-y-5 pt-2 border-t">
                      {/* Gráficos */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* Bar chart */}
                        <div>
                          <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">Score por dimensão</p>
                          <ResponsiveContainer width="100%" height={200}>
                            <BarChart data={barData(scores)} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} />
                              <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-30} textAnchor="end" height={50} />
                              <YAxis domain={[0, 10]} tick={{ fontSize: 10 }} />
                              <Tooltip
                                formatter={(v: number, name: string) => [v.toFixed(1), name === "score" ? "Score final" : "Score base"]}
                                labelStyle={{ fontSize: 12 }}
                              />
                              <Bar dataKey="score" radius={[4, 4, 0, 0]}>
                                {barData(scores).map((entry, i) => (
                                  <Cell key={i} fill={entry.color} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>

                        {/* Radar chart */}
                        <div>
                          <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">Radar de competências</p>
                          <ResponsiveContainer width="100%" height={200}>
                            <RadarChart data={radarData(scores)}>
                              <PolarGrid />
                              <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 10 }} />
                              <Radar
                                name="Score"
                                dataKey="score"
                                stroke="#3b82f6"
                                fill="#3b82f6"
                                fillOpacity={0.2}
                              />
                              <Tooltip formatter={(v: number) => [v.toFixed(1), "Score"]} />
                            </RadarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      {/* Detalhamento dos scores */}
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">Detalhamento</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {scores.map(s => (
                            <div key={s.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-muted/40">
                              <div
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: DIMENSION_COLORS[s.dimension] }}
                              />
                              <span className="text-sm flex-1 text-muted-foreground">
                                {DIMENSION_LABELS[s.dimension]}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                base {formatScore(s.base_score)}
                              </span>
                              <span className={`text-xs ${s.contextual_adjustment >= 0 ? "text-green-600" : "text-red-500"}`}>
                                {s.contextual_adjustment >= 0 ? "+" : ""}{formatScore(s.contextual_adjustment)}
                              </span>
                              <span className={`text-sm font-bold w-8 text-right ${scoreColor(s.final_score)}`}>
                                {formatScore(s.final_score)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Resumo IA */}
                      {loadingSummary && (
                        <div className="rounded-lg border border-purple-200 bg-purple-50 p-4">
                          <div className="flex items-center gap-2 text-purple-700">
                            <Sparkles className="h-4 w-4 animate-pulse" />
                            <span className="text-sm font-medium">Gerando análise com IA...</span>
                          </div>
                          <div className="mt-3 space-y-2">
                            {[1, 2, 3].map(i => (
                              <div key={i} className="h-3 bg-purple-200 rounded animate-pulse" style={{ width: `${70 + i * 8}%` }} />
                            ))}
                          </div>
                        </div>
                      )}

                      {summary && !loadingSummary && (
                        <div className="rounded-lg border border-purple-200 bg-purple-50/60 p-4 space-y-4">
                          <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-purple-600" />
                            <span className="text-sm font-semibold text-purple-800">
                              Análise IA — {period.label}
                            </span>
                            <TendenciaBadge t={summary.tendencia} />
                          </div>

                          {/* Resumo geral */}
                          <p className="text-sm text-gray-700 leading-relaxed">{summary.resumo_geral}</p>

                          {/* Dados do Jira */}
                          {summary.jira_metrics && (
                            <JiraMetricsPanel metrics={summary.jira_metrics} />
                          )}
                          {summary.jira_metrics === null && (
                            <p className="text-xs text-muted-foreground italic flex items-center gap-1">
                              <Ticket className="h-3 w-3" />
                              Dados do Jira não disponíveis para este colaborador
                            </p>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {/* Ponto forte + gap */}
                            <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                              <p className="text-xs font-semibold text-green-700 uppercase tracking-wide mb-1">Maior força</p>
                              <p className="text-sm text-green-800">{summary.ponto_mais_forte}</p>
                            </div>
                            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide mb-1">Principal gap</p>
                              <p className="text-sm text-amber-800">{summary.principal_gap}</p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {/* Destaques */}
                            {summary.destaques.length > 0 && (
                              <div className="space-y-1.5">
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1">
                                  <CheckCircle2 className="h-3 w-3 text-green-500" /> Destaques
                                </p>
                                {summary.destaques.map((d, i) => (
                                  <p key={i} className="text-xs text-gray-700 flex gap-1.5">
                                    <span className="text-green-500 mt-0.5">•</span>{d}
                                  </p>
                                ))}
                              </div>
                            )}

                            {/* Alertas */}
                            {summary.alertas.length > 0 && (
                              <div className="space-y-1.5">
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1">
                                  <AlertTriangle className="h-3 w-3 text-amber-500" /> Alertas
                                </p>
                                {summary.alertas.map((a, i) => (
                                  <p key={i} className="text-xs text-gray-700 flex gap-1.5">
                                    <span className="text-amber-500 mt-0.5">•</span>{a}
                                  </p>
                                ))}
                              </div>
                            )}

                            {/* Recomendações */}
                            {summary.recomendacoes.length > 0 && (
                              <div className="space-y-1.5">
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1">
                                  <Lightbulb className="h-3 w-3 text-blue-500" /> Recomendações
                                </p>
                                {summary.recomendacoes.map((r, i) => (
                                  <p key={i} className="text-xs text-gray-700 flex gap-1.5">
                                    <span className="text-blue-500 mt-0.5">•</span>{r}
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              )}

              {scores.length === 0 && (
                <CardContent className="py-4">
                  <p className="text-sm text-muted-foreground">Nenhum score calculado.</p>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
