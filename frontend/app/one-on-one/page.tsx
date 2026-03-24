"use client"

import { useEffect, useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { Sparkles, BookOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { getOneOnOnes, generateOneOnOne, getEmployees, type OneOnOne, type Employee } from "@/lib/api"
import { formatDate } from "@/lib/utils"

function OneOnOneContent() {
  const searchParams = useSearchParams()
  const preselected = searchParams.get("employee_id") || ""

  const [ones, setOnes] = useState<OneOnOne[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [selectedEmployee, setSelectedEmployee] = useState(preselected)
  const [generating, setGenerating] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    Promise.all([
      getOneOnOnes(preselected || undefined),
      getEmployees(),
    ]).then(([o, e]) => {
      setOnes(o)
      setEmployees(e)
    }).finally(() => setLoading(false))
  }, [preselected])

  async function handleGenerate() {
    if (!selectedEmployee) return
    setGenerating(true)
    setError("")
    try {
      const one = await generateOneOnOne(selectedEmployee)
      setOnes((prev) => [one, ...prev])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Erro ao gerar 1:1")
    } finally {
      setGenerating(false)
    }
  }

  const employeeName = (id: string) => employees.find((e) => e.id === id)?.name || id

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Reuniões 1:1</h1>
          <p className="text-muted-foreground text-sm mt-1">Resumos gerados por IA baseados em evidências</p>
        </div>
      </div>

      <Card className="mb-6">
        <CardContent className="p-5">
          <div className="flex gap-3 items-end">
            <div className="flex-1 space-y-1.5">
              <p className="text-sm font-medium">Gerar resumo para 1:1</p>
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
            <Button onClick={handleGenerate} disabled={generating || !selectedEmployee}>
              <Sparkles className="h-4 w-4 mr-2" />
              {generating ? "Gerando..." : "Gerar com IA"}
            </Button>
          </div>
          {error && <p className="text-destructive text-sm mt-2">{error}</p>}
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => <div key={i} className="h-48 bg-muted rounded animate-pulse" />)}
        </div>
      ) : ones.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-30" />
          <p>Nenhuma 1:1 registrada ainda.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {ones.map((one) => (
            <Card key={one.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{employeeName(one.employee_id)}</CardTitle>
                  <div className="flex items-center gap-2">
                    {one.ai_generated && (
                      <Badge variant="outline" className="border-purple-300 text-purple-600 text-xs">
                        <Sparkles className="h-2.5 w-2.5 mr-0.5" /> IA
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground">{formatDate(one.date)}</span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Resumo</p>
                  <p className="text-sm">{one.summary}</p>
                </div>
                {one.strengths && (
                  <div>
                    <p className="text-xs font-medium text-green-700 uppercase tracking-wide mb-1">✓ Pontos Fortes</p>
                    <ul className="space-y-1">
                      {one.strengths.split("\n").filter(Boolean).map((s, i) => (
                        <li key={i} className="text-sm text-green-800 flex items-start gap-1.5">
                          <span className="text-green-500 mt-0.5">•</span> {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {one.improvements && (
                  <div>
                    <p className="text-xs font-medium text-yellow-700 uppercase tracking-wide mb-1">△ Pontos de Melhoria</p>
                    <ul className="space-y-1">
                      {one.improvements.split("\n").filter(Boolean).map((s, i) => (
                        <li key={i} className="text-sm text-yellow-800 flex items-start gap-1.5">
                          <span className="text-yellow-500 mt-0.5">•</span> {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {one.action_plan && (
                  <div>
                    <p className="text-xs font-medium text-blue-700 uppercase tracking-wide mb-1">→ Plano de Ação</p>
                    <ul className="space-y-1">
                      {one.action_plan.split("\n").filter(Boolean).map((s, i) => (
                        <li key={i} className="text-sm text-blue-800 flex items-start gap-1.5">
                          <span className="text-blue-500 mt-0.5">{i + 1}.</span> {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export default function OneOnOnePage() {
  return (
    <Suspense fallback={<div className="p-8">Carregando...</div>}>
      <OneOnOneContent />
    </Suspense>
  )
}
