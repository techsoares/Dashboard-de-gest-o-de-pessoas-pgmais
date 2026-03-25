"use client"

import { useEffect, useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import {
  getEmployees, getObjectives, createObjective, updateObjective, deleteObjective,
  createGoal, updateGoal, deleteGoal, importObjectivesXlsx,
  type Employee, type Objective, type Goal, type ObjectiveCreate, type GoalCreate,
} from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { formatDate } from "@/lib/utils"
import {
  ChevronDown, ChevronRight, Plus, Trash2, Pencil, Target, CheckCircle2, X, Save, Upload,
} from "lucide-react"

const STATUS_LABELS: Record<string, string> = {
  active: "Ativo",
  completed: "Concluído",
  cancelled: "Cancelado",
}

const STATUS_COLORS: Record<string, string> = {
  active: "bg-blue-100 text-blue-700",
  completed: "bg-green-100 text-green-700",
  cancelled: "bg-gray-100 text-gray-500",
}

function ObjectivesContent() {
  const searchParams = useSearchParams()
  const preselected = searchParams.get("employee_id") || ""

  const [employees, setEmployees] = useState<Employee[]>([])
  const [objectives, setObjectives] = useState<Objective[]>([])
  const [selectedEmployee, setSelectedEmployee] = useState<string>(preselected)
  const [expandedObjectives, setExpandedObjectives] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null)

  // Import XLSX
  const [importing, setImporting] = useState(false)

  const handleImportXlsx = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !selectedEmployee) return
    e.target.value = ""
    setImporting(true)
    try {
      const result = await importObjectivesXlsx(selectedEmployee, file)
      const msg = `Importado: ${result.imported_objectives} objetivo(s) e ${result.imported_goals} meta(s).`
      showToast(result.errors.length ? `${msg} (${result.errors.length} erro(s))` : msg,
        result.errors.length ? "error" : "success")
      const updated = await getObjectives(selectedEmployee)
      setObjectives(updated)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Erro ao importar arquivo", "error")
    } finally {
      setImporting(false)
    }
  }

  // Objective form
  const [showObjForm, setShowObjForm] = useState(false)
  const [editingObj, setEditingObj] = useState<Objective | null>(null)
  const [objForm, setObjForm] = useState<ObjectiveCreate>({
    employee_id: "", title: "", description: "", start_date: "", end_date: "", progress: 0, status: "active",
  })

  // Goal form
  const [showGoalForm, setShowGoalForm] = useState<string | null>(null) // objectiveId
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null)
  const [goalForm, setGoalForm] = useState<GoalCreate>({
    objective_id: "", employee_id: "", title: "", description: "", target_value: undefined,
    current_value: undefined, unit: "", due_date: "", status: "active",
  })

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  useEffect(() => {
    getEmployees().then(setEmployees).catch(() => setError("Erro ao carregar colaboradores"))
  }, [])

  useEffect(() => {
    if (!selectedEmployee) { setObjectives([]); return }
    setLoading(true)
    getObjectives(selectedEmployee)
      .then(setObjectives)
      .catch(() => setError("Erro ao carregar objetivos"))
      .finally(() => setLoading(false))
  }, [selectedEmployee])

  const toggleExpand = (id: string) => {
    setExpandedObjectives(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  // --- Objective CRUD ---
  const openCreateObj = () => {
    setEditingObj(null)
    setObjForm({ employee_id: selectedEmployee, title: "", description: "", start_date: "", end_date: "", progress: 0, status: "active" })
    setShowObjForm(true)
  }

  const openEditObj = (obj: Objective) => {
    setEditingObj(obj)
    setObjForm({
      employee_id: obj.employee_id,
      title: obj.title,
      description: obj.description || "",
      start_date: obj.start_date || "",
      end_date: obj.end_date || "",
      progress: obj.progress,
      status: obj.status,
    })
    setShowObjForm(true)
  }

  const saveObjective = async () => {
    if (!objForm.title.trim()) return
    try {
      if (editingObj) {
        const updated = await updateObjective(editingObj.id, objForm)
        setObjectives(prev => prev.map(o => o.id === editingObj.id ? updated : o))
        showToast("Objetivo atualizado")
      } else {
        const created = await createObjective({ ...objForm, employee_id: selectedEmployee })
        setObjectives(prev => [created, ...prev])
        showToast("Objetivo criado")
      }
      setShowObjForm(false)
    } catch {
      showToast("Erro ao salvar objetivo", "error")
    }
  }

  const removeObjective = async (id: string) => {
    try {
      await deleteObjective(id)
      setObjectives(prev => prev.filter(o => o.id !== id))
      showToast("Objetivo removido")
    } catch {
      showToast("Erro ao remover objetivo", "error")
    }
  }

  // --- Goal CRUD ---
  const openCreateGoal = (objectiveId: string) => {
    setEditingGoal(null)
    setGoalForm({ objective_id: objectiveId, employee_id: selectedEmployee, title: "", description: "", unit: "", due_date: "", status: "active" })
    setShowGoalForm(objectiveId)
  }

  const openEditGoal = (goal: Goal) => {
    setEditingGoal(goal)
    setGoalForm({
      objective_id: goal.objective_id,
      employee_id: goal.employee_id,
      title: goal.title,
      description: goal.description || "",
      target_value: goal.target_value ?? undefined,
      current_value: goal.current_value ?? undefined,
      unit: goal.unit || "",
      due_date: goal.due_date || "",
      status: goal.status,
    })
    setShowGoalForm(goal.objective_id)
  }

  const saveGoal = async (objectiveId: string) => {
    if (!goalForm.title.trim()) return
    try {
      if (editingGoal) {
        const updated = await updateGoal(objectiveId, editingGoal.id, goalForm)
        setObjectives(prev => prev.map(o =>
          o.id === objectiveId
            ? { ...o, goals: o.goals.map(g => g.id === editingGoal.id ? updated : g) }
            : o
        ))
        showToast("Meta atualizada")
      } else {
        const created = await createGoal(objectiveId, { ...goalForm, objective_id: objectiveId })
        setObjectives(prev => prev.map(o =>
          o.id === objectiveId ? { ...o, goals: [...o.goals, created] } : o
        ))
        showToast("Meta criada")
      }
      setShowGoalForm(null)
      setEditingGoal(null)
    } catch {
      showToast("Erro ao salvar meta", "error")
    }
  }

  const removeGoal = async (objectiveId: string, goalId: string) => {
    try {
      await deleteGoal(objectiveId, goalId)
      setObjectives(prev => prev.map(o =>
        o.id === objectiveId ? { ...o, goals: o.goals.filter(g => g.id !== goalId) } : o
      ))
      showToast("Meta removida")
    } catch {
      showToast("Erro ao remover meta", "error")
    }
  }

  const goalProgress = (goal: Goal) => {
    if (!goal.target_value || goal.target_value === 0) return null
    return Math.min(100, Math.round(((goal.current_value || 0) / goal.target_value) * 100))
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium transition-all ${
          toast.type === "success" ? "bg-green-600 text-white" : "bg-red-600 text-white"
        }`}>
          {toast.msg}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Objetivos e Metas</h1>
          <p className="text-muted-foreground text-sm mt-1">Acompanhe os OKRs individuais de cada colaborador</p>
        </div>
        {selectedEmployee && (
          <div className="flex gap-2">
            <label>
              <input
                type="file"
                accept=".xlsx"
                className="hidden"
                onChange={handleImportXlsx}
                disabled={importing}
              />
              <Button variant="outline" asChild>
                <span className={importing ? "opacity-50 pointer-events-none cursor-not-allowed" : "cursor-pointer"}>
                  <Upload className="h-4 w-4 mr-2" />
                  {importing ? "Importando..." : "Importar XLSX"}
                </span>
              </Button>
            </label>
            <Button onClick={openCreateObj}>
              <Plus className="h-4 w-4 mr-2" /> Novo Objetivo
            </Button>
          </div>
        )}
      </div>

      {/* Seletor de colaborador */}
      <Card>
        <CardContent className="pt-4">
          <Label>Colaborador</Label>
          <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
            <SelectTrigger className="mt-1">
              <SelectValue placeholder="Selecione um colaborador..." />
            </SelectTrigger>
            <SelectContent>
              {employees.filter(e => e.active).map(e => (
                <SelectItem key={e.id} value={e.id}>{e.name} {e.role ? `— ${e.role}` : ""}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {error && <p className="text-red-500 text-sm">{error}</p>}

      {/* Formulário de Objetivo */}
      {showObjForm && (
        <Card className="border-primary/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{editingObj ? "Editar Objetivo" : "Novo Objetivo"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label>Título *</Label>
              <Input className="mt-1" value={objForm.title} onChange={e => setObjForm(p => ({ ...p, title: e.target.value }))} placeholder="Ex: Melhorar qualidade das entregas técnicas" />
            </div>
            <div>
              <Label>Descrição</Label>
              <Textarea className="mt-1" value={objForm.description || ""} onChange={e => setObjForm(p => ({ ...p, description: e.target.value }))} rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Data início</Label>
                <Input type="date" className="mt-1" value={objForm.start_date || ""} onChange={e => setObjForm(p => ({ ...p, start_date: e.target.value }))} />
              </div>
              <div>
                <Label>Data fim</Label>
                <Input type="date" className="mt-1" value={objForm.end_date || ""} onChange={e => setObjForm(p => ({ ...p, end_date: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Progresso ({objForm.progress}%)</Label>
                <input type="range" min={0} max={100} value={objForm.progress || 0}
                  onChange={e => setObjForm(p => ({ ...p, progress: Number(e.target.value) }))}
                  className="mt-2 w-full accent-primary" />
              </div>
              <div>
                <Label>Status</Label>
                <Select value={objForm.status || "active"} onValueChange={v => setObjForm(p => ({ ...p, status: v }))}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Ativo</SelectItem>
                    <SelectItem value="completed">Concluído</SelectItem>
                    <SelectItem value="cancelled">Cancelado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <Button onClick={saveObjective}><Save className="h-4 w-4 mr-2" />Salvar</Button>
              <Button variant="outline" onClick={() => setShowObjForm(false)}><X className="h-4 w-4 mr-2" />Cancelar</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Loading */}
      {loading && <p className="text-muted-foreground text-sm">Carregando...</p>}

      {/* Lista de Objetivos */}
      {!loading && selectedEmployee && objectives.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <Target className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p>Nenhum objetivo cadastrado para este colaborador.</p>
          <Button variant="outline" className="mt-3" onClick={openCreateObj}><Plus className="h-4 w-4 mr-2" />Criar primeiro objetivo</Button>
        </div>
      )}

      {objectives.map(obj => (
        <Card key={obj.id} className="overflow-hidden">
          {/* Header do Objetivo */}
          <div
            className="flex items-start gap-3 p-4 cursor-pointer hover:bg-muted/30 transition-colors"
            onClick={() => toggleExpand(obj.id)}
          >
            <div className="mt-0.5 text-muted-foreground">
              {expandedObjectives.has(obj.id) ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm">{obj.title}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[obj.status] || STATUS_COLORS.active}`}>
                  {STATUS_LABELS[obj.status] || obj.status}
                </span>
                <span className="text-xs text-muted-foreground">{obj.goals.length} meta{obj.goals.length !== 1 ? "s" : ""}</span>
              </div>
              {obj.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{obj.description}</p>}
              <div className="flex items-center gap-3 mt-2">
                <Progress value={obj.progress} className="h-1.5 flex-1 max-w-48" />
                <span className="text-xs font-medium text-muted-foreground">{obj.progress}%</span>
                {obj.end_date && <span className="text-xs text-muted-foreground">até {formatDate(obj.end_date)}</span>}
              </div>
            </div>
            <div className="flex gap-1 shrink-0" onClick={e => e.stopPropagation()}>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditObj(obj)}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 hover:text-red-600" onClick={() => removeObjective(obj.id)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Metas (expandido) */}
          {expandedObjectives.has(obj.id) && (
            <div className="border-t bg-muted/20 px-4 pb-4 space-y-3 pt-3">
              {obj.goals.map(goal => (
                <div key={goal.id} className="bg-background rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <CheckCircle2 className={`h-4 w-4 shrink-0 ${goal.status === "completed" ? "text-green-500" : "text-muted-foreground/40"}`} />
                        <span className={`text-sm font-medium ${goal.status === "completed" ? "line-through text-muted-foreground" : ""}`}>{goal.title}</span>
                        {goal.status !== "active" && (
                          <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_COLORS[goal.status]}`}>
                            {STATUS_LABELS[goal.status]}
                          </span>
                        )}
                      </div>
                      {goal.description && <p className="text-xs text-muted-foreground mt-1 ml-6">{goal.description}</p>}
                      <div className="ml-6 mt-2 flex items-center gap-4 flex-wrap">
                        {goal.target_value != null && (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">
                              {goal.current_value ?? 0}{goal.unit ? ` ${goal.unit}` : ""} / {goal.target_value}{goal.unit ? ` ${goal.unit}` : ""}
                            </span>
                            {goalProgress(goal) !== null && (
                              <>
                                <Progress value={goalProgress(goal)!} className="h-1.5 w-24" />
                                <span className="text-xs font-medium">{goalProgress(goal)}%</span>
                              </>
                            )}
                          </div>
                        )}
                        {goal.due_date && <span className="text-xs text-muted-foreground">prazo: {formatDate(goal.due_date)}</span>}
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => openEditGoal(goal)}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-red-500 hover:text-red-600" onClick={() => removeGoal(obj.id, goal.id)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}

              {/* Formulário de Meta */}
              {showGoalForm === obj.id && (
                <div className="bg-background border rounded-lg p-3 space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{editingGoal ? "Editar Meta" : "Nova Meta"}</p>
                  <div>
                    <Label className="text-xs">Título *</Label>
                    <Input className="mt-1 h-8 text-sm" value={goalForm.title} onChange={e => setGoalForm(p => ({ ...p, title: e.target.value }))} placeholder="Ex: Atingir 90% de entregas no prazo" />
                  </div>
                  <div>
                    <Label className="text-xs">Descrição</Label>
                    <Textarea className="mt-1 text-sm" value={goalForm.description || ""} onChange={e => setGoalForm(p => ({ ...p, description: e.target.value }))} rows={2} />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <Label className="text-xs">Valor alvo</Label>
                      <Input type="number" className="mt-1 h-8 text-sm" value={goalForm.target_value ?? ""} onChange={e => setGoalForm(p => ({ ...p, target_value: e.target.value ? Number(e.target.value) : undefined }))} />
                    </div>
                    <div>
                      <Label className="text-xs">Valor atual</Label>
                      <Input type="number" className="mt-1 h-8 text-sm" value={goalForm.current_value ?? ""} onChange={e => setGoalForm(p => ({ ...p, current_value: e.target.value ? Number(e.target.value) : undefined }))} />
                    </div>
                    <div>
                      <Label className="text-xs">Unidade</Label>
                      <Input className="mt-1 h-8 text-sm" value={goalForm.unit || ""} onChange={e => setGoalForm(p => ({ ...p, unit: e.target.value }))} placeholder="%, pts..." />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs">Prazo</Label>
                      <Input type="date" className="mt-1 h-8 text-sm" value={goalForm.due_date || ""} onChange={e => setGoalForm(p => ({ ...p, due_date: e.target.value }))} />
                    </div>
                    <div>
                      <Label className="text-xs">Status</Label>
                      <Select value={goalForm.status || "active"} onValueChange={v => setGoalForm(p => ({ ...p, status: v }))}>
                        <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="active">Ativo</SelectItem>
                          <SelectItem value="completed">Concluído</SelectItem>
                          <SelectItem value="cancelled">Cancelado</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button size="sm" onClick={() => saveGoal(obj.id)}><Save className="h-3.5 w-3.5 mr-1" />Salvar</Button>
                    <Button size="sm" variant="outline" onClick={() => { setShowGoalForm(null); setEditingGoal(null) }}><X className="h-3.5 w-3.5 mr-1" />Cancelar</Button>
                  </div>
                </div>
              )}

              {showGoalForm !== obj.id && (
                <Button variant="outline" size="sm" className="w-full" onClick={() => openCreateGoal(obj.id)}>
                  <Plus className="h-3.5 w-3.5 mr-1" />Adicionar Meta
                </Button>
              )}
            </div>
          )}
        </Card>
      ))}
    </div>
  )
}

export default function ObjectivesPage() {
  return (
    <Suspense fallback={<div className="p-8">Carregando...</div>}>
      <ObjectivesContent />
    </Suspense>
  )
}
