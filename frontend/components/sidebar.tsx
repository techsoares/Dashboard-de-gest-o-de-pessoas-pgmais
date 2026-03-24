"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Users,
  MessageSquare,
  BarChart3,
  BookOpen,
  Target,
  Zap,
  Flag,
  LogOut,
  Settings2,
  TrendingUp,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"

const navItems = [
  { href: "/employees", label: "Liderados", icon: Users },
  { href: "/events", label: "Eventos", icon: MessageSquare },
  { href: "/scores", label: "Scores", icon: BarChart3 },
  { href: "/one-on-one", label: "1:1", icon: BookOpen },
  { href: "/pdi", label: "PDI", icon: Target },
  { href: "/objectives", label: "Objetivos", icon: Flag },
  { href: "/jira-produtividade", label: "Produtividade Jira", icon: TrendingUp },
  { href: "/admin", label: "Admin", icon: Settings2 },
]

export function Sidebar() {
  const pathname = usePathname()
  const { userName, logout, token } = useAuth()

  if (pathname === "/login") return null

  return (
    <aside className="w-60 border-r bg-card flex flex-col">
      <div className="p-6 border-b">
        <div className="flex items-center gap-2">
          <Zap className="h-6 w-6 text-primary" />
          <span className="font-bold text-lg tracking-tight">PGMais</span>
        </div>
        <p className="text-xs text-muted-foreground mt-1">Gestão de Performance</p>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
              pathname === href || pathname.startsWith(href + "/")
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t space-y-2">
        {token && userName && (
          <p className="text-xs text-muted-foreground truncate" title={userName}>
            {userName}
          </p>
        )}
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">MVP v1.0</p>
          {token && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-muted-foreground hover:text-destructive"
              onClick={logout}
              title="Sair"
            >
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </aside>
  )
}
