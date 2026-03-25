"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import {
  ArrowLeft, BarChart3, MessageSquare, BookOpen, Target,
  RefreshCw, Pencil, Check, X, Flag
} from "lucide-react"
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar,
  ResponsiveContainer, Tooltip
} from "recharts"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import {
  getEmployee, getLatestScores, getEvents, getPDIs, getObjectives,
  calculateScores, updateEmployee,
  type Employee, type Score, type BehaviorEvent, type PDI, type Objective
} from "@/lib/api"
import { DIMENSION_LABELS, formatDate, formatScore, scoreColor, scoreBg, scoreLabel } from "@/lib/utils"
import { toast } from "sonner"

export default function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()

  const [employee, setEmployee] = useState<Employee | null>(null)
  const [scores, setScores] = useState<Score[]>([])
  const [events, setEvents] = useState<BehaviorEvent[]>([])
  const [pdis, setPdis] = useState<PDI[]>([])
  const [objectives, setObjectives] = useState<Objective[]>([])
  const [loading, setLoading] = useState(true)
  const [calculating, setCalculating] = useState(false)
  const [editingGoal, setEditingGoal] = useState(false)
  const [goalDraft, setGoalDraft] = useState("")

  useEffect(() => {
    Promise.all([
      getEmployee(id),
      getLatestScores(id),
      getEvents({ employee_id: id, expired: "false" }),
      getPDIs(id),
      getObjectives(id, "active"),
    ])
      .then(([emp, sc, ev, pd, obj]) => {
        setEmployee(emp)
        setGoalDraft(emp.evolution_goal || "")
        setScores(sc)
        setEvents(ev)
        setPdis(pd)
        setObjectives(obj)
      })
      .catch(() => toast.error("Erro ao carregar dados do colaborador"))
      .finally(() => setLoading(false))
  }, [id])

  async function handleCalculate() {
    setCalculating(true)
    try {
      const newScores = await calculateScores(id)
      setScores(newScores)
      toast.success("Scores calculados com sucesso")
    } catch {
      toast.error("Erro ao calcular scores")
    } finally {
      setCalculating(false)
    }
  }

  async function handleSaveGoal() {
    if (!employee) return
    try {
      const updated = await updateEmployee(id, { evolution_goal: goalDraft })
      setEmployee(updated)
      setEditingGoal(false)
      toast.success("Objetivo atualizado")
    } catch {
      toast.error("Erro ao salvar objetivo")
    }
  }

  const radarData = scores.map((s) => ({
    dimension: DIMENSION_LABELS[s.dimension] || s.dimension,
    score: s.final_score,
    fullMark: 4,
  }))

  const overallScore =
    scores.length > 0
      ? scores.reduce((sum, s) => sum + s.final_score, 0) / scores.length
      : null

  const gaps = scores.filter((s) => s.final_score < 2.5).sort((a, b) => a.final_score - b.final_score)

  if (loading) {
    return (
      <div className="p-8">
        <div className="h-8 w-48 bg-muted rounded animate-pulse mb-4" />
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-40 bg-muted rounded animate-pulse" />)}
        </div>
      </div>
    )
  }

  if (!employee) return <div className="p-8 text-muted-foreground">Colaborador não encontrado.</div>

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="text-primary font-bold">
                {employee.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
              </span>
            </div>
            <div>
              <h1 className="text-xl font-bold">{employee.name}</h1>
              <p className="text-sm text-muted-foreground">
                {employee.role || "—"} {employee.department ? `· ${employee.department}` : ""}
              </p>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/events?employee_id=${id}`}>
              <MessageSquare className="h-4 w-4 mr-1" /> Eventos
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/one-on-one?employee_id=${id}`}>
              <BookOpen className="h-4 w-4 mr-1" /> 1:1
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/pdi?employee_id=${id}`}>
              <Target className="h-4 w-4 mr-1" /> PDI
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/objectives?employee_id=${id}`}>
              <Flag className="h-4 w-4 mr-1" /> Objetivos
            </Link>
          </Button>
        </div>
      </div>

      {/* Objetivo de Evolução */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                Objetivo de Evolução
              </p>
              {editingGoal ? (
                <Textarea
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  rows={2}
                  className="text-sm"
                  placeholder="Defina o objetivo de evolução profissional..."
                />
              ) : (
                <p className="text-sm">
                  {employee.evolution_goal || (
                    <span className="text-muted-foreground italic">Nenhum objetivo definido</span>
                  )}
                </p>
              )}
            </div>
            <div className="flex gap-1 shrink-0">
              {editingGoal ? (
                <>
                  <Button size="icon" variant="ghost" onClick={handleSaveGoal}>
                    <Check className="h-4 w-4 text-green-600" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setEditingGoal(false)}>
                    <X className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <Button size="icon" variant="ghost" onClick={() => setEditingGoal(true)}>
                  <Pencil className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Score Geral + Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Score Geral</CardTitle>
          </CardHeader>
          <CardContent>
            {overallScore !== null ? (
              <div className="text-center py-4">
                <p className={`text-5xl font-bold ${scoreColor(overallScore)}`}>
                  {formatScore(overallScore)}
                </p>
                <p className="text-muted-foreground text-sm mt-1">de 10.0</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={handleCalculate}
                  disabled={calculating}
                >
                  <RefreshCw className={`h-3 w-3 mr-1 ${calculating ? "animate-spin" : ""}`} />
                  Recalcular
                </Button>
              </div>
            ) : (
              <div className="text-center py-4">
                <p className="text-muted-foreground text-sm mb-3">Nenhum score calculado</p>
                <Button size="sm" onClick={handleCalculate} disabled={calculating}>
                  <BarChart3 className="h-4 w-4 mr-1" />
                  {calculating ? "Calculando..." : "Calcular Scores"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Radar de Competências</CardTitle>
          </CardHeader>
          <CardContent>
            {radarData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <RadarChart data={radarData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 11 }} />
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
            ) : (
              <div className="h-[220px] flex items-center justify-center text-muted-foreground text-sm">
                Calcule os scores para ver o radar
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Scores por Dimensão */}
      {scores.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Scores por Dimensão</CardTitle>
            <CardDescription>Score Base + Ajuste Contextual = Score Final</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {scores.map((s) => (
                <div key={s.id} className={`p-3 rounded-lg border ${scoreBg(s.final_score)}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">
                      {DIMENSION_LABELS[s.dimension] || s.dimension}
                    </span>
                    <div className="text-right">
                      <span className={`text-lg font-bold ${scoreColor(s.final_score)}`}>
                        {formatScore(s.final_score)}
                      </span>
                      <p className={`text-xs ${scoreColor(s.final_score)}`}>{scoreLabel(s.final_score)}</p>
                    </div>
                  </div>
                  <Progress value={(s.final_score - 1) / 3 * 100} className="h-1.5" />
                  <div className="flex justify-between mt-1.5 text-xs text-muted-foreground">
                    <span>Base: {formatScore(s.base_score)}</span>
                    <span>
                      Ajuste: {s.contextual_adjustment >= 0 ? "+" : ""}
                      {formatScore(s.contextual_adjustment)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Gaps e Alertas */}
      {gaps.length > 0 && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-yellow-800">⚠ Gaps Identificados</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {gaps.map((g) => (
                <Badge key={g.id} variant="outline" className="border-yellow-400 text-yellow-800">
                  {DIMENSION_LABELS[g.dimension] || g.dimension}: {formatScore(g.final_score)}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Eventos Recentes */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base">Eventos Recentes</CardTitle>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/events?employee_id=${id}`}>Ver todos</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum evento registrado.</p>
          ) : (
            <div className="space-y-2">
              {events.slice(0, 5).map((ev) => (
                <div key={ev.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge
                    variant={ev.type as "positive" | "negative" | "neutral"}
                    className="shrink-0 mt-0.5"
                  >
                    {ev.type === "positive" ? "+" : ev.type === "negative" ? "−" : "~"}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm">{ev.description}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {DIMENSION_LABELS[ev.dimension] || ev.dimension} · {formatDate(ev.date)} ·
                      Impacto: {ev.impact >= 0 ? "+" : ""}{ev.impact}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* PDIs */}
      {pdis.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base">PDI Ativo</CardTitle>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/pdi?employee_id=${id}`}>Ver todos</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pdis.filter((p) => p.status !== "completed").slice(0, 3).map((pdi) => (
                <div key={pdi.id} className="p-3 rounded-lg border">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium">{pdi.title}</p>
                    <Badge variant={pdi.status === "in_progress" ? "default" : "secondary"}>
                      {pdi.status === "pending" ? "Pendente" : pdi.status === "in_progress" ? "Em andamento" : "Concluído"}
                    </Badge>
                  </div>
                  <Progress value={pdi.progress} className="h-1.5" />
                  <p className="text-xs text-muted-foreground mt-1">{pdi.progress}% concluído · Prazo: {pdi.time_bound}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Objetivos */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base">Objetivos Ativos</CardTitle>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/objectives?employee_id=${id}`}>
              <Flag className="h-3.5 w-3.5 mr-1" /> Gerenciar
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {objectives.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum objetivo cadastrado.</p>
          ) : (
            <div className="space-y-3">
              {objectives.slice(0, 3).map((obj) => (
                <div key={obj.id} className="p-3 rounded-lg border">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium">{obj.title}</p>
                    <span className="text-xs text-muted-foreground">{obj.goals.length} meta{obj.goals.length !== 1 ? "s" : ""}</span>
                  </div>
                  <Progress value={obj.progress} className="h-1.5" />
                  <p className="text-xs text-muted-foreground mt-1">
                    {obj.progress}% concluído
                    {obj.end_date ? ` · Prazo: ${formatDate(obj.end_date)}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
