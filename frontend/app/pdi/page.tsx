"use client"

import { useEffect, useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { Plus, Sparkles, Target, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  getPDIs, createPDI, updatePDI, deletePDI, getEmployees,
  generatePDISuggestions, type PDI, type Employee, type PDISuggestion,
} from "@/lib/api"
import { formatDate } from "@/lib/utils"
import { toast } from "sonner"

const STATUS_LABELS: Record<string, string> = {
  pending: "Pendente",
  in_progress: "Em andamento",
  completed: "Concluído",
}

function PDIContent() {
  const searchParams = useSearchParams()
  const preselected = searchParams.get("employee_id") || ""

  const [pdis, setPdis] = useState<PDI[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [selectedEmployee, setSelectedEmployee] = useState(preselected)
  const [showForm, setShowForm] = useState(false)
  const [suggestions, setSuggestions] = useState<PDISuggestion[]>([])
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)

  const [form, setForm] = useState({
    employee_id: preselected,
    title: "",
    specific: "",
    measurable: "",
    achievable: "",
    relevant: "",
    time_bound: "",
    status: "pending",
  })

  useEffect(() => {
    Promise.all([
      getPDIs(preselected || undefined),
      getEmployees(),
    ]).then(([p, e]) => {
      setPdis(p)
      setEmployees(e)
    }).finally(() => setLoading(false))
  }, [preselected])

  async function handleGenerateSuggestions() {
    if (!selectedEmployee) return
    setGenerating(true)
    try {
      const result = await generatePDISuggestions(selectedEmployee)
      setSuggestions(result.pdi_suggestions || [])
      if (!result.pdi_suggestions?.length) toast.info("Nenhuma sugestão gerada")
    } catch {
      toast.error("Erro ao gerar sugestões de PDI")
    } finally {
      setGenerating(false)
    }
  }

  function applySuggestion(s: PDISuggestion) {
    setForm((f) => ({
      ...f,
      employee_id: selectedEmployee,
      title: s.titulo,
      specific: s.specific,
      measurable: s.measurable,
      achievable: s.achievable,
      relevant: s.relevant,
      time_bound: s.time_bound,
    }))
    setShowForm(true)
    setSuggestions([])
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const pdi = await createPDI({ ...form, employee_id: form.employee_id || selectedEmployee })
      setPdis((prev) => [pdi, ...prev])
      setForm({ employee_id: preselected, title: "", specific: "", measurable: "", achievable: "", relevant: "", time_bound: "", status: "pending" })
      setShowForm(false)
      toast.success("PDI criado com sucesso")
    } catch {
      toast.error("Erro ao criar PDI")
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdateStatus(id: string, status: string) {
    try {
      const updated = await updatePDI(id, { status })
      setPdis((prev) => prev.map((p) => p.id === id ? updated : p))
    } catch {
      toast.error("Erro ao atualizar status")
    }
  }

  async function handleUpdateProgress(id: string, progress: number) {
    try {
      const updated = await updatePDI(id, { progress })
      setPdis((prev) => prev.map((p) => p.id === id ? updated : p))
    } catch {
      toast.error("Erro ao atualizar progresso")
    }
  }

  async function handleDelete(id: string) {
    try {
      await deletePDI(id)
      setPdis((prev) => prev.filter((p) => p.id !== id))
      toast.success("PDI removido")
    } catch {
      toast.error("Erro ao remover PDI")
    }
  }

  const employeeName = (id: string) => employees.find((e) => e.id === id)?.name || id

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">PDI — Plano de Desenvolvimento</h1>
          <p className="text-muted-foreground text-sm mt-1">Metodologia SMART obrigatória</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowForm(!showForm)}>
            <Plus className="h-4 w-4 mr-2" /> Novo PDI
          </Button>
        </div>
      </div>

      {/* Geração por IA */}
      <Card className="mb-6">
        <CardContent className="p-5">
          <div className="flex gap-3 items-end">
            <div className="flex-1 space-y-1.5">
              <p className="text-sm font-medium">Gerar sugestões de PDI com IA</p>
              <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o colaborador..." />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleGenerateSuggestions} disabled={generating || !selectedEmployee} variant="outline">
              <Sparkles className="h-4 w-4 mr-2" />
              {generating ? "Gerando..." : "Sugerir com IA"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Sugestões da IA */}
      {suggestions.length > 0 && (
        <div className="mb-6 space-y-3">
          <p className="text-sm font-medium text-purple-700">💡 Sugestões da IA — clique para usar</p>
          {suggestions.map((s, i) => (
            <Card
              key={i}
              className="border-purple-200 cursor-pointer hover:border-purple-400 transition-colors"
              onClick={() => applySuggestion(s)}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-medium text-sm">{s.titulo}</p>
                  <Badge variant={s.prioridade === "alta" ? "destructive" : s.prioridade === "media" ? "default" : "secondary"}>
                    {s.prioridade}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{s.specific}</p>
                <p className="text-xs text-muted-foreground mt-1">Prazo: {s.time_bound}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Formulário */}
      {showForm && (
        <Card className="mb-6 border-primary/20">
          <CardHeader>
            <CardTitle className="text-base">Novo PDI (SMART)</CardTitle>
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
                <div className="space-y-1.5">
                  <Label>Título *</Label>
                  <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
                </div>
              </div>

              {[
                { key: "specific", label: "S — Específico", placeholder: "O que exatamente deve ser feito?" },
                { key: "measurable", label: "M — Mensurável", placeholder: "Como será medido? Quais indicadores?" },
                { key: "achievable", label: "A — Alcançável", placeholder: "Por que é alcançável? Quais recursos?" },
                { key: "relevant", label: "R — Relevante", placeholder: "Por que é relevante para a evolução?" },
              ].map(({ key, label, placeholder }) => (
                <div key={key} className="space-y-1.5">
                  <Label>{label}</Label>
                  <Textarea
                    value={form[key as keyof typeof form]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    placeholder={placeholder}
                    rows={2}
                    required
                  />
                </div>
              ))}

              <div className="space-y-1.5">
                <Label>T — Prazo (Time-bound)</Label>
                <Input
                  type="date"
                  value={form.time_bound}
                  onChange={(e) => setForm({ ...form, time_bound: e.target.value })}
                  required
                />
              </div>

              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button>
                <Button type="submit" disabled={saving}>{saving ? "Salvando..." : "Criar PDI"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Lista de PDIs */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => <div key={i} className="h-40 bg-muted rounded animate-pulse" />)}
        </div>
      ) : pdis.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Target className="h-12 w-12 mx-auto mb-4 opacity-30" />
          <p>Nenhum PDI criado ainda.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {pdis.map((pdi) => (
            <Card key={pdi.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-semibold">{pdi.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {employeeName(pdi.employee_id)} · Prazo: {pdi.time_bound} · Criado: {formatDate(pdi.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select value={pdi.status} onValueChange={(v) => handleUpdateStatus(pdi.id, v)}>
                      <SelectTrigger className="h-7 text-xs w-36">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(STATUS_LABELS).map(([k, v]) => (
                          <SelectItem key={k} value={k}>{v}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleDelete(pdi.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>

                <div className="mb-3">
                  <div className="flex justify-between text-xs text-muted-foreground mb-1">
                    <span>Progresso</span>
                    <span>{pdi.progress}%</span>
                  </div>
                  <Progress value={pdi.progress} />
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={pdi.progress}
                    onChange={(e) => handleUpdateProgress(pdi.id, parseInt(e.target.value))}
                    className="w-full mt-1 accent-primary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  {[
                    { label: "S — Específico", value: pdi.specific },
                    { label: "M — Mensurável", value: pdi.measurable },
                    { label: "A — Alcançável", value: pdi.achievable },
                    { label: "R — Relevante", value: pdi.relevant },
                  ].map(({ label, value }) => (
                    <div key={label} className="p-2 rounded bg-muted/50">
                      <p className="text-xs font-medium text-muted-foreground mb-0.5">{label}</p>
                      <p className="text-xs">{value}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export default function PDIPage() {
  return (
    <Suspense fallback={<div className="p-8">Carregando...</div>}>
      <PDIContent />
    </Suspense>
  )
}
