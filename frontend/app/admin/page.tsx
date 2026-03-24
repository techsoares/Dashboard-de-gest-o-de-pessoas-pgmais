"use client"

import { useEffect, useState, useRef } from "react"
import { Settings2, Search, Link2, Link2Off, Check, Loader2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  getEmployees,
  updateEmployee,
  searchJiraUsers,
  type Employee,
  type JiraUser,
} from "@/lib/api"

export default function AdminPage() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  // Estado do modal de vínculo
  const [linkingId, setLinkingId] = useState<string | null>(null)
  const [jiraQuery, setJiraQuery] = useState("")
  const [jiraResults, setJiraResults] = useState<JiraUser[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState("")
  const [savingId, setSavingId] = useState<string | null>(null)

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    loadEmployees()
  }, [])

  async function loadEmployees() {
    try {
      const data = await getEmployees()
      setEmployees(data)
    } catch {
      setError("Erro ao carregar liderados")
    } finally {
      setLoading(false)
    }
  }

  function openLinkModal(employeeId: string) {
    setLinkingId(employeeId)
    setJiraQuery("")
    setJiraResults([])
    setSearchError("")
  }

  function closeLinkModal() {
    setLinkingId(null)
    setJiraQuery("")
    setJiraResults([])
    setSearchError("")
  }

  function handleJiraQueryChange(val: string) {
    setJiraQuery(val)
    setSearchError("")
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (val.trim().length < 2) {
      setJiraResults([])
      return
    }
    debounceRef.current = setTimeout(() => {
      doSearch(val.trim())
    }, 400)
  }

  async function doSearch(query: string) {
    setSearchLoading(true)
    setSearchError("")
    try {
      const results = await searchJiraUsers(query)
      setJiraResults(results)
      if (results.length === 0) setSearchError("Nenhum usuário encontrado no Jira")
    } catch {
      setSearchError("Erro ao buscar usuários no Jira")
    } finally {
      setSearchLoading(false)
    }
  }

  async function linkJiraUser(employee: Employee, jiraUser: JiraUser) {
    setSavingId(employee.id)
    try {
      const updated = await updateEmployee(employee.id, {
        jira_account_id: jiraUser.accountId,
        jira_display_name: jiraUser.displayName,
      })
      setEmployees((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
      closeLinkModal()
    } catch {
      setSearchError("Erro ao salvar vínculo")
    } finally {
      setSavingId(null)
    }
  }

  async function unlinkJira(employee: Employee) {
    setSavingId(employee.id)
    try {
      const updated = await updateEmployee(employee.id, {
        jira_account_id: null as unknown as string,
        jira_display_name: null as unknown as string,
      })
      setEmployees((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
    } catch {
      // silent
    } finally {
      setSavingId(null)
    }
  }

  const activeEmployees = employees.filter((e) => e.active)
  const linkedCount = activeEmployees.filter((e) => e.jira_account_id).length
  const linkingEmployee = employees.find((e) => e.id === linkingId)

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Settings2 className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Admin — Configurar Liderados</h1>
          <p className="text-sm text-muted-foreground">
            Vincule cada liderado à sua conta no Jira para habilitar o acompanhamento de produtividade.
          </p>
        </div>
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-2xl font-bold">{activeEmployees.length}</p>
            <p className="text-xs text-muted-foreground mt-1">Liderados ativos</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-2xl font-bold text-green-600">{linkedCount}</p>
            <p className="text-xs text-muted-foreground mt-1">Vinculados ao Jira</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-2xl font-bold text-amber-500">{activeEmployees.length - linkedCount}</p>
            <p className="text-xs text-muted-foreground mt-1">Sem vínculo Jira</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabela de liderados */}
      <Card>
        <CardHeader>
          <CardTitle>Liderados</CardTitle>
          <CardDescription>Gerencie o vínculo com contas do Jira para cada liderado.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 text-muted-foreground py-8 justify-center">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Carregando...</span>
            </div>
          ) : error ? (
            <p className="text-destructive text-sm">{error}</p>
          ) : (
            <div className="divide-y">
              {activeEmployees.map((emp) => (
                <div key={emp.id} className="flex items-center gap-4 py-3">
                  {/* Info do liderado */}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{emp.name}</p>
                    {emp.role && (
                      <p className="text-xs text-muted-foreground truncate">{emp.role}</p>
                    )}
                  </div>

                  {/* Status Jira */}
                  <div className="flex items-center gap-2 min-w-[200px]">
                    {emp.jira_account_id ? (
                      <div className="flex items-center gap-1.5">
                        <Check className="h-3.5 w-3.5 text-green-600" />
                        <span className="text-sm text-green-600 truncate max-w-[140px]" title={emp.jira_display_name ?? ""}>
                          {emp.jira_display_name || emp.jira_account_id}
                        </span>
                      </div>
                    ) : (
                      <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50">
                        Sem vínculo
                      </Badge>
                    )}
                  </div>

                  {/* Ações */}
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openLinkModal(emp.id)}
                      disabled={savingId === emp.id}
                    >
                      <Link2 className="h-3.5 w-3.5 mr-1" />
                      {emp.jira_account_id ? "Alterar" : "Vincular"}
                    </Button>
                    {emp.jira_account_id && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={() => unlinkJira(emp)}
                        disabled={savingId === emp.id}
                      >
                        {savingId === emp.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Link2Off className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              ))}

              {activeEmployees.length === 0 && (
                <p className="text-muted-foreground text-sm py-4 text-center">
                  Nenhum liderado ativo. Cadastre liderados em <strong>Liderados</strong>.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal de vínculo */}
      {linkingId && linkingEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-background rounded-lg shadow-lg w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-lg">Vincular Jira — {linkingEmployee.name}</h2>
              <Button variant="ghost" size="icon" onClick={closeLinkModal}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome ou e-mail no Jira..."
                value={jiraQuery}
                onChange={(e) => handleJiraQueryChange(e.target.value)}
                className="pl-9"
                autoFocus
              />
            </div>

            {searchLoading && (
              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Buscando no Jira...
              </div>
            )}

            {searchError && !searchLoading && (
              <p className="text-sm text-muted-foreground">{searchError}</p>
            )}

            {jiraResults.length > 0 && (
              <div className="border rounded-md divide-y max-h-64 overflow-y-auto">
                {jiraResults.map((user) => (
                  <button
                    key={user.accountId}
                    className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-accent text-left transition-colors"
                    onClick={() => linkJiraUser(linkingEmployee, user)}
                    disabled={savingId === linkingEmployee.id}
                  >
                    {user.avatarUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={user.avatarUrl} alt="" className="h-8 w-8 rounded-full" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{user.displayName}</p>
                      {user.emailAddress && (
                        <p className="text-xs text-muted-foreground truncate">{user.emailAddress}</p>
                      )}
                    </div>
                    {savingId === linkingEmployee.id ? (
                      <Loader2 className="h-4 w-4 animate-spin flex-shrink-0" />
                    ) : (
                      <Check className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            )}

            <div className="flex justify-end">
              <Button variant="outline" onClick={closeLinkModal}>
                Cancelar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
