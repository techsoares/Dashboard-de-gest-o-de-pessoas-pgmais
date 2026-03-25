"use client"

import { useEffect, useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { Plus, Sparkles, Clock, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  getEvents, createEvent, expireEvent, deleteEvent, getEmployees,
  classifyEvent, type BehaviorEvent, type Employee, type AIClassification,
} from "@/lib/api"
import { DIMENSION_LABELS, DIMENSION_CRITERIA, formatDate } from "@/lib/utils"
import { toast } from "sonner"

const DIMENSIONS = Object.entries(DIMENSION_LABELS)

function EventsContent() {
  const searchParams = useSearchParams()
  const preselectedEmployee = searchParams.get("employee_id") || ""

  const [events, setEvents] = useState<BehaviorEvent[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [classifying, setClassifying] = useState(false)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    employee_id: preselectedEmployee,
    description: "",
    type: "",
    dimension: "",
    score: 2,
    confidence: "1.0",
    ai_suggested: false,
  })
  const [aiSuggestion, setAiSuggestion] = useState<AIClassification | null>(null)

  useEffect(() => {
    const params: Record<string, string> = {}
    if (preselectedEmployee) params.employee_id = preselectedEmployee
    Promise.all([
      getEvents(params),
      getEmployees(),
    ]).then(([ev, emp]) => {
      setEvents(ev)
      setEmployees(emp)
    }).finally(() => setLoading(false))
  }, [preselectedEmployee])

  async function handleClassify() {
    if (!form.description.trim()) return
    setClassifying(true)
    try {
      const result = await classifyEvent(form.description)
      setAiSuggestion(result)
      setForm((f) => ({
        ...f,
        type: result.tipo || f.type,
        dimension: result.dimensao || f.dimension,
        score: result.score_sugerido ?? f.score,
        confidence: String(result.confianca_sugerida ?? f.confidence),
        ai_suggested: true,
      }))
    } catch {
      toast.error("Erro ao classificar evento com IA")
    } finally {
      setClassifying(false)
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!form.employee_id || !form.description.trim()) return
    setSaving(true)
    try {
      const ev = await createEvent({
        employee_id: form.employee_id,
        description: form.description,
        type: form.type || "neutral",
        dimension: form.dimension || "execution",
        score: form.score,
        confidence: parseFloat(form.confidence) || 1.0,
        ai_suggested: form.ai_suggested,
      })
      setEvents((prev) => [ev, ...prev])
      setForm({ employee_id: preselectedEmployee, description: "", type: "", dimension: "", score: 2, confidence: "1.0", ai_suggested: false })
      setAiSuggestion(null)
      setShowForm(false)
      toast.success("Evento registrado com sucesso")
    } catch {
      toast.error("Erro ao registrar evento")
    } finally {
      setSaving(false)
    }
  }

  async function handleExpire(id: string) {
    try {
      await expireEvent(id)
      setEvents((prev) => prev.map((e) => e.id === id ? { ...e, expired: true } : e))
      toast.success("Evento expirado")
    } catch {
      toast.error("Erro ao expirar evento")
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteEvent(id)
      setEvents((prev) => prev.filter((e) => e.id !== id))
      toast.success("Evento removido")
    } catch {
      toast.error("Erro ao remover evento")
    }
  }

  const employeeName = (id: string) => employees.find((e) => e.id === id)?.name || id

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Eventos Comportamentais</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {events.filter((e) => !e.expired).length} eventos ativos
          </p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          <Plus className="h-4 w-4 mr-2" /> Registrar Evento
        </Button>
      </div>

      {showForm && (
        <Card className="mb-6 border-primary/20">
          <CardHeader>
            <CardTitle className="text-base">Novo Evento Comportamental</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Colaborador *</Label>
                  <Select value={form.employee_id} onValueChange={(v) => setForm({ ...form, employee_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((e) => (
                        <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Descrição do Evento *</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Descreva o comportamento observado com detalhes e contexto..."
                  rows={3}
                  required
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClassify}
                  disabled={classifying || !form.description.trim()}
                >
                  <Sparkles className="h-3 w-3 mr-1 text-purple-500" />
                  {classifying ? "Analisando..." : "Sugerir com IA"}
                </Button>
              </div>

              {aiSuggestion && (
                <div className="p-3 rounded-lg bg-purple-50 border border-purple-200 text-sm">
                  <p className="font-medium text-purple-800 mb-1">💡 Sugestão da IA</p>
                  <p className="text-purple-700">{aiSuggestion.justificativa}</p>
                  <div className="flex gap-2 mt-2 flex-wrap">
                    <Badge variant="outline" className="border-purple-300 text-purple-700">
                      {aiSuggestion.dimensao}
                    </Badge>
                    <Badge variant="outline" className="border-purple-300 text-purple-700">
                      Nota: {aiSuggestion.score_sugerido}/4
                    </Badge>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Tipo</Label>
                  <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Tipo..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="positive">Positivo</SelectItem>
                      <SelectItem value="negative">Negativo</SelectItem>
                      <SelectItem value="neutral">Neutro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Dimensão</Label>
                  <Select value={form.dimension} onValueChange={(v) => setForm({ ...form, dimension: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Dimensão..." />
                    </SelectTrigger>
                    <SelectContent>
                      {DIMENSIONS.map(([key, label]) => (
                        <SelectItem key={key} value={key}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {form.dimension && DIMENSION_CRITERIA[form.dimension] && (
                    <ul className="mt-1 space-y-0.5">
                      {DIMENSION_CRITERIA[form.dimension].map((c, i) => (
                        <li key={i} className="text-xs text-muted-foreground flex gap-1">
                          <span className="text-primary">•</span>{c}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Nota (1 a 4)</Label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4].map((score) => (
                    <Button
                      key={score}
                      type="button"
                      variant={form.score === score ? "default" : "outline"}
                      onClick={() => setForm({ ...form, score })}
                      className="flex-1"
                    >
                      {score === 1 && "1 - Suporte"}
                      {score === 2 && "2 - Desenvolvimento"}
                      {score === 3 && "3 - Sólida"}
                      {score === 4 && "4 - Destaque"}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Salvando..." : "Registrar"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-muted rounded animate-pulse" />)}
        </div>
      ) : events.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <MessageSquareIcon />
          <p>Nenhum evento registrado.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((ev) => (
            <div
              key={ev.id}
              className={`p-4 rounded-lg border flex items-start gap-3 ${ev.expired ? "opacity-50 bg-muted/30" : "bg-card"}`}
            >
              <Badge variant={ev.type as "positive" | "negative" | "neutral"} className="shrink-0 mt-0.5">
                {ev.type === "positive" ? "+" : ev.type === "negative" ? "−" : "~"}
              </Badge>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-medium text-muted-foreground">
                    {employeeName(ev.employee_id)}
                  </span>
                  <span className="text-xs text-muted-foreground">·</span>
                  <span className="text-xs text-muted-foreground">
                    {DIMENSION_LABELS[ev.dimension] || ev.dimension}
                  </span>
                  {ev.ai_suggested && (
                    <Badge variant="outline" className="text-xs border-purple-300 text-purple-600">
                      <Sparkles className="h-2.5 w-2.5 mr-0.5" /> IA
                    </Badge>
                  )}
                  {ev.expired && <Badge variant="neutral">Expirado</Badge>}
                </div>
                <p className="text-sm">{ev.description}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {formatDate(ev.date)} · Nota: {ev.score}/4 · Confiança: {(ev.confidence * 100).toFixed(0)}%
                </p>
              </div>
              {!ev.expired && (
                <div className="flex gap-1 shrink-0">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    title="Expirar evento"
                    onClick={() => handleExpire(ev.id)}
                  >
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    title="Excluir"
                    onClick={() => handleDelete(ev.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function MessageSquareIcon() {
  return (
    <svg className="h-12 w-12 mx-auto mb-4 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
    </svg>
  )
}

export default function EventsPage() {
  return (
    <Suspense fallback={<div className="p-8">Carregando...</div>}>
      <EventsContent />
    </Suspense>
  )
}
