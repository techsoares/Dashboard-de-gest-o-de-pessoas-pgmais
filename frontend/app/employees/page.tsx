"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Plus, User, Building2, Target, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { getEmployees, createEmployee, type Employee } from "@/lib/api"
import { toast } from "sonner"

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: "", role: "", department: "", evolution_goal: "" })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getEmployees()
      .then(setEmployees)
      .catch(() => toast.error("Erro ao carregar colaboradores"))
      .finally(() => setLoading(false))
  }, [])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) return
    setSaving(true)
    try {
      const emp = await createEmployee(form)
      setEmployees((prev) => [emp, ...prev])
      setForm({ name: "", role: "", department: "", evolution_goal: "" })
      setShowForm(false)
      toast.success("Colaborador cadastrado com sucesso")
    } catch {
      toast.error("Erro ao criar colaborador")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Liderados</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {employees.filter((e) => e.active).length} colaboradores ativos
          </p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          <Plus className="h-4 w-4 mr-2" />
          Novo Liderado
        </Button>
      </div>

      {showForm && (
        <Card className="mb-6 border-primary/20">
          <CardHeader>
            <CardTitle className="text-base">Cadastrar Colaborador</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Nome *</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Nome completo"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Cargo</Label>
                <Input
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  placeholder="Ex: Engenheiro de Software"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Departamento</Label>
                <Input
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="Ex: Engenharia"
                />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Objetivo de Evolução</Label>
                <Textarea
                  value={form.evolution_goal}
                  onChange={(e) => setForm({ ...form, evolution_goal: e.target.value })}
                  placeholder="Descreva o objetivo de evolução profissional desta pessoa..."
                  rows={2}
                />
              </div>
              <div className="col-span-2 flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Salvando..." : "Cadastrar"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : employees.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <User className="h-12 w-12 mx-auto mb-4 opacity-30" />
          <p>Nenhum colaborador cadastrado ainda.</p>
          <p className="text-sm mt-1">Clique em "Novo Liderado" para começar.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {employees.map((emp) => (
            <Link key={emp.id} href={`/employees/${emp.id}`}>
              <Card className="hover:border-primary/40 hover:shadow-sm transition-all cursor-pointer">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <span className="text-primary font-semibold text-sm">
                          {emp.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                        </span>
                      </div>
                      <div>
                        <p className="font-semibold">{emp.name}</p>
                        <p className="text-sm text-muted-foreground">{emp.role || "—"}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground mt-1" />
                  </div>
                  <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
                    {emp.department && (
                      <span className="flex items-center gap-1">
                        <Building2 className="h-3 w-3" />
                        {emp.department}
                      </span>
                    )}
                    {emp.evolution_goal && (
                      <span className="flex items-center gap-1">
                        <Target className="h-3 w-3" />
                        Objetivo definido
                      </span>
                    )}
                  </div>
                  <div className="mt-3">
                    <Badge variant={emp.active ? "positive" : "neutral"}>
                      {emp.active ? "Ativo" : "Inativo"}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
