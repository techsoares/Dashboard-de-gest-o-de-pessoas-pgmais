"use client"

import { useEffect, useState } from "react"
import {
  BarChart3, RefreshCw, Loader2, AlertCircle, Link2Off, TrendingUp,
  CheckCircle2, Bug, Clock, CalendarX, Timer, Users, LayoutGrid,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { getTeamProductivity, type JiraProductivity } from "@/lib/api"
import Link from "next/link"

// ── Helpers ──────────────────────────────────────────────────────────────────

function RateBar({ label, rate, invert = false }: { label: string; rate?: number | null; invert?: boolean }) {
  if (rate == null) return null
  const pct = Math.round(rate * 100)
  const good = invert ? pct <= 20 : pct >= 80
  const mid  = invert ? pct <= 40 : pct >= 50
  const color = good ? "bg-green-500" : mid ? "bg-amber-500" : "bg-red-500"
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold">{pct}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function MetricRow({ icon: Icon, label, value, sub, colorClass = "text-foreground" }: {
  icon: React.ElementType; label: string; value: string | number; sub?: string; colorClass?: string
}) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-1.5">
        <Icon className={`h-3.5 w-3.5 ${colorClass}`} />
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <div className="text-right">
        <span className={`text-xs font-semibold ${colorClass}`}>{value}</span>
        {sub && <span className="text-xs text-muted-foreground ml-1">{sub}</span>}
      </div>
    </div>
  )
}

function ScoreBadge({ data }: { data: JiraProductivity }) {
  if (data.delivery_rate == null) return null
  const dr = data.delivery_rate
  const otr = data.on_time_rate
  const score = otr != null ? Math.min(10, dr * 6 + otr * 4) : Math.min(10, dr * 10)
  const cls = score >= 8 ? "border-green-300 bg-green-50 text-green-700"
    : score >= 5 ? "border-amber-300 bg-amber-50 text-amber-700"
    : "border-red-300 bg-red-50 text-red-700"
  return <Badge variant="outline" className={`text-xs ${cls}`} title="Score Entrega (Execution)">Entrega: {score.toFixed(1)}</Badge>
}

// ── Card individual ───────────────────────────────────────────────────────────

function EmployeeCard({ data }: { data: JiraProductivity }) {
  if (data.not_linked) {
    return (
      <Card className="border-dashed opacity-60">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">{data.employee_name}</CardTitle>
          {data.employee_role && <p className="text-xs text-muted-foreground">{data.employee_role}</p>}
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-1.5 text-amber-600 text-xs mb-2">
            <Link2Off className="h-3.5 w-3.5" />Sem vínculo Jira
          </div>
          <Link href="/admin"><Button variant="outline" size="sm" className="text-xs h-7">Vincular no Admin</Button></Link>
        </CardContent>
      </Card>
    )
  }
  if (data.error) {
    return (
      <Card className="border-destructive/40">
        <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">{data.employee_name}</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center gap-1.5 text-destructive text-xs">
            <AlertCircle className="h-3.5 w-3.5" />{data.error}
          </div>
        </CardContent>
      </Card>
    )
  }

  const lateClr = (data.late_deliveries_rate ?? 0) === 0 ? "text-green-600" : (data.late_deliveries_rate ?? 0) <= 0.2 ? "text-amber-600" : "text-red-600"
  const bugClr  = (data.bugs_total ?? 0) === 0 ? "text-muted-foreground" : (data.bugs_total ?? 0) <= 2 ? "text-amber-600" : "text-red-600"
  const ltClr   = data.avg_lead_time_days == null ? "text-muted-foreground" : data.avg_lead_time_days <= 5 ? "text-green-600" : data.avg_lead_time_days <= 14 ? "text-amber-600" : "text-red-600"

  // Atividades: Sustentação e Implantação do issues_by_activity
  const act = data.issues_by_activity ?? {}
  const sustentacao  = act["Sustentação"]  ?? act["Sustentacao"]  ?? 0
  const implantacao  = act["Implantação"]  ?? act["Implantacao"]  ?? 0

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-sm font-semibold truncate">{data.employee_name}</CardTitle>
            {data.employee_role && <p className="text-xs text-muted-foreground truncate">{data.employee_role}</p>}
          </div>
          <ScoreBadge data={data} />
        </div>
        {data.jira_display_name && (
          <p className="text-xs text-muted-foreground truncate">Jira: {data.jira_display_name}</p>
        )}
      </CardHeader>

      <CardContent className="space-y-3">
        <RateBar label="Taxa de entrega" rate={data.delivery_rate} />
        {data.on_time_rate != null && <RateBar label="Entregas no prazo" rate={data.on_time_rate} />}

        <div className="space-y-1.5 pt-1 border-t">
          <MetricRow icon={CheckCircle2} label="Entregues / Ativas" value={`${data.total_done ?? 0} / ${data.total_assigned ?? 0}`} colorClass="text-green-600" />
          <MetricRow icon={Clock}        label="Em andamento"       value={data.total_in_progress ?? 0} colorClass="text-blue-600" />
          <MetricRow icon={Timer}        label="Lead time médio"    value={data.avg_lead_time_days != null ? `${data.avg_lead_time_days}d` : "—"} colorClass={ltClr} />
          {(data.done_with_duedate ?? 0) > 0
            ? <MetricRow icon={CalendarX} label="Atrasadas / c/ prazo" value={`${data.late_deliveries ?? 0} / ${data.done_with_duedate ?? 0}`} sub={data.late_deliveries_rate != null ? `(${Math.round(data.late_deliveries_rate * 100)}%)` : undefined} colorClass={lateClr} />
            : <MetricRow icon={CalendarX} label="Atrasadas" value="—" sub="sem due date" colorClass="text-muted-foreground" />
          }
          <MetricRow icon={Bug} label="Bugs" value={data.bugs_total ?? 0} colorClass={bugClr} />
        </div>

        {/* Atividades: Sustentação / Implantação */}
        {Object.keys(act).length > 0 && (
          <div className="pt-1 border-t space-y-1">
            <p className="text-xs text-muted-foreground font-medium">Tipo de atividade</p>
            <div className="grid grid-cols-2 gap-x-2 gap-y-1">
              {sustentacao > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Sustentação</span>
                  <Badge variant="secondary" className="text-xs px-1.5 py-0">{sustentacao}</Badge>
                </div>
              )}
              {implantacao > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Implantação</span>
                  <Badge variant="secondary" className="text-xs px-1.5 py-0">{implantacao}</Badge>
                </div>
              )}
              {Object.entries(act).filter(([k]) => k !== "Sustentação" && k !== "Sustentacao" && k !== "Implantação" && k !== "Implantacao").slice(0, 2).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between col-span-2">
                  <span className="text-xs text-muted-foreground truncate">{k}</span>
                  <Badge variant="secondary" className="text-xs px-1.5 py-0">{v}</Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sprint */}
        {data.sprints && data.sprints.length > 0 && (
          <div className="pt-1 border-t">
            <p className="text-xs text-muted-foreground mb-1">Sprint</p>
            <Badge variant="outline" className="text-xs truncate max-w-full" title={data.sprints[0]}>{data.sprints[0]}</Badge>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ── View de comparação por área ───────────────────────────────────────────────

function ComparisonView({ data }: { data: JiraProductivity[] }) {
  const linked = data.filter((d) => !d.not_linked && !d.error && d.total_assigned != null && d.total_assigned > 0)

  // Agrupa por departamento; usa "Sem área" se não tiver
  const byDept: Record<string, JiraProductivity[]> = {}
  for (const d of linked) {
    const dept = (d as JiraProductivity & { employee_dept?: string }).employee_dept ?? "Sem área"
    if (!byDept[dept]) byDept[dept] = []
    byDept[dept].push(d)
  }

  if (Object.keys(byDept).length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground text-sm">
          Nenhum liderado com dados Jira para comparar. Vincule os liderados no Admin e recarregue.
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {Object.entries(byDept).map(([dept, members]) => (
        <Card key={dept}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />{dept}
              <span className="text-xs font-normal text-muted-foreground">({members.length} profissional{members.length !== 1 ? "is" : ""})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-xs text-muted-foreground">
                    <th className="text-left py-2 pr-4 font-medium">Profissional</th>
                    <th className="text-right py-2 px-2 font-medium">Entregues</th>
                    <th className="text-right py-2 px-2 font-medium">Ativas</th>
                    <th className="text-right py-2 px-2 font-medium">Taxa %</th>
                    <th className="text-right py-2 px-2 font-medium">No prazo %</th>
                    <th className="text-right py-2 px-2 font-medium">Lead time</th>
                    <th className="text-right py-2 px-2 font-medium">Sust.</th>
                    <th className="text-right py-2 px-2 font-medium">Impl.</th>
                    <th className="text-right py-2 pl-2 font-medium">Bugs</th>
                  </tr>
                </thead>
                <tbody>
                  {members
                    .sort((a, b) => (b.delivery_rate ?? 0) - (a.delivery_rate ?? 0))
                    .map((m) => {
                      const dr  = m.delivery_rate != null ? Math.round(m.delivery_rate * 100) : null
                      const otr = m.on_time_rate  != null ? Math.round(m.on_time_rate * 100)  : null
                      const act = m.issues_by_activity ?? {}
                      const sust = act["Sustentação"] ?? act["Sustentacao"] ?? 0
                      const impl = act["Implantação"] ?? act["Implantacao"] ?? 0
                      const drClr = dr == null ? "" : dr >= 80 ? "text-green-600 font-semibold" : dr >= 50 ? "text-amber-600 font-semibold" : "text-red-600 font-semibold"
                      const otrClr = otr == null ? "text-muted-foreground" : otr >= 80 ? "text-green-600" : otr >= 60 ? "text-amber-600" : "text-red-600"
                      const ltClr = m.avg_lead_time_days == null ? "text-muted-foreground" : m.avg_lead_time_days <= 5 ? "text-green-600" : m.avg_lead_time_days <= 14 ? "text-amber-600" : "text-red-600"
                      return (
                        <tr key={m.employee_id} className="border-b last:border-0 hover:bg-muted/30">
                          <td className="py-2 pr-4">
                            <div className="font-medium">{m.employee_name}</div>
                            {m.employee_role && <div className="text-xs text-muted-foreground">{m.employee_role}</div>}
                          </td>
                          <td className="text-right py-2 px-2">{m.total_done ?? 0}</td>
                          <td className="text-right py-2 px-2 text-muted-foreground">{m.total_assigned ?? 0}</td>
                          <td className={`text-right py-2 px-2 ${drClr}`}>{dr != null ? `${dr}%` : "—"}</td>
                          <td className={`text-right py-2 px-2 ${otrClr}`}>{otr != null ? `${otr}%` : "—"}</td>
                          <td className={`text-right py-2 px-2 ${ltClr}`}>{m.avg_lead_time_days != null ? `${m.avg_lead_time_days}d` : "—"}</td>
                          <td className="text-right py-2 px-2">{sust || "—"}</td>
                          <td className="text-right py-2 px-2">{impl || "—"}</td>
                          <td className={`text-right py-2 pl-2 ${(m.bugs_total ?? 0) > 2 ? "text-red-600 font-semibold" : ""}`}>{m.bugs_total ?? 0}</td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

// ── Página principal ──────────────────────────────────────────────────────────

type View = "cards" | "comparison"

export default function JiraProdutividadePage() {
  const [view, setView]       = useState<View>("cards")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo]     = useState("")
  const [data, setData]         = useState<JiraProductivity[]>([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState("")
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function load() {
    setLoading(true)
    setError("")
    try {
      // Monta query com datas se preenchidas, senão usa 365 dias
      const params = new URLSearchParams({ days: "365" })
      if (dateFrom) params.set("date_from", dateFrom)
      if (dateTo)   params.set("date_to",   dateTo)

      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api/v1"
      const token = localStorage.getItem("token")
      const res = await fetch(`${API_BASE}/jira/productivity?${params}`, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      })
      if (!res.ok) {
        const txt = await res.text().catch(() => "")
        throw new Error(`${res.status}: ${txt}`)
      }
      setData(await res.json())
      setLastUpdated(new Date())
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : ""
      setError(msg.includes("503") ? "Jira não configurado — verifique variáveis JIRA_* no backend." : `Erro: ${msg}`)
    } finally {
      setLoading(false)
    }
  }

  const linked = data.filter((d) => !d.not_linked && !d.error)
  const withData = linked.filter((d) => (d.total_assigned ?? 0) > 0)
  const avgDR = withData.length ? Math.round(withData.reduce((s, d) => s + (d.delivery_rate ?? 0), 0) / withData.length * 100) : null
  const totalDone = linked.reduce((s, d) => s + (d.total_done ?? 0), 0)
  const totalLate = linked.reduce((s, d) => s + (d.late_deliveries ?? 0), 0)
  const totalDue  = linked.reduce((s, d) => s + (d.done_with_duedate ?? 0), 0)
  const ltList    = linked.filter((d) => d.avg_lead_time_days != null)
  const avgLT     = ltList.length ? (ltList.reduce((s, d) => s + (d.avg_lead_time_days ?? 0), 0) / ltList.length).toFixed(1) : null

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <BarChart3 className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Produtividade Jira</h1>
            <p className="text-sm text-muted-foreground">
              Métricas de entrega dos seus liderados.
              {lastUpdated && <span className="ml-2 text-xs">Atualizado às {lastUpdated.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Filtro de datas */}
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>De</span>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-8 w-36 text-xs" />
            <span>até</span>
            <Input type="date" value={dateTo}   onChange={(e) => setDateTo(e.target.value)}   className="h-8 w-36 text-xs" />
          </div>

          {/* Toggle de view */}
          <div className="flex rounded-md border overflow-hidden">
            <button onClick={() => setView("cards")} className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${view === "cards" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-accent"}`}>
              <LayoutGrid className="h-3.5 w-3.5" />Cards
            </button>
            <button onClick={() => setView("comparison")} className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${view === "comparison" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-accent"}`}>
              <Users className="h-3.5 w-3.5" />Comparar por área
            </button>
          </div>

          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      {/* Resumo */}
      {!loading && !error && withData.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card><CardContent className="pt-4"><p className={`text-2xl font-bold ${avgDR != null && avgDR >= 70 ? "text-green-600" : "text-amber-600"}`}>{avgDR != null ? `${avgDR}%` : "—"}</p><p className="text-xs text-muted-foreground mt-1">Média de entrega</p></CardContent></Card>
          <Card><CardContent className="pt-4"><p className="text-2xl font-bold">{totalDone}</p><p className="text-xs text-muted-foreground mt-1">Tarefas entregues</p></CardContent></Card>
          <Card><CardContent className="pt-4"><p className={`text-2xl font-bold ${totalDue > 0 && totalLate / totalDue > 0.2 ? "text-red-600" : "text-green-600"}`}>{totalDue > 0 ? `${totalLate}/${totalDue}` : "—"}</p><p className="text-xs text-muted-foreground mt-1">Atrasadas / c/ prazo</p></CardContent></Card>
          <Card><CardContent className="pt-4"><p className={`text-2xl font-bold ${avgLT == null ? "text-muted-foreground" : Number(avgLT) <= 7 ? "text-green-600" : "text-amber-600"}`}>{avgLT != null ? `${avgLT}d` : "—"}</p><p className="text-xs text-muted-foreground mt-1">Lead time médio</p></CardContent></Card>
        </div>
      )}

      {/* Legenda score */}
      {!loading && !error && withData.length > 0 && view === "cards" && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/40 rounded-md px-3 py-2">
          <TrendingUp className="h-3.5 w-3.5 flex-shrink-0" />
          <span>Badge <strong>Entrega</strong> = score da dimensão Execution: taxa de entrega (60%) + pontualidade (40%).</span>
        </div>
      )}

      {/* Erro */}
      {error && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex items-start gap-3 pt-4">
            <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-destructive">Erro ao carregar</p>
              <p className="text-sm text-muted-foreground mt-1">{error}</p>
              <p className="text-xs text-muted-foreground mt-2">Dica: use o endpoint <code className="bg-muted px-1 rounded">/api/v1/jira/debug/[id]</code> para diagnosticar.</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[1,2,3,4].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="pb-2"><div className="h-4 bg-muted rounded w-3/4" /><div className="h-3 bg-muted rounded w-1/2 mt-1" /></CardHeader>
              <CardContent className="space-y-2"><div className="h-3 bg-muted rounded" /><div className="h-1.5 bg-muted rounded" /><div className="h-3 bg-muted rounded" /><div className="h-3 bg-muted rounded" /></CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Conteúdo */}
      {!loading && !error && view === "cards" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {data.map((d) => <EmployeeCard key={d.employee_id} data={d} />)}
        </div>
      )}

      {!loading && !error && view === "comparison" && <ComparisonView data={data} />}

      {!loading && !error && data.length === 0 && (
        <Card><CardContent className="py-8 text-center text-muted-foreground text-sm">
          Nenhum liderado cadastrado. <Link href="/employees" className="text-primary underline">Adicionar liderado</Link>.
        </CardContent></Card>
      )}
    </div>
  )
}
