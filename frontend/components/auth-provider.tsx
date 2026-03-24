"use client"

import { createContext, useContext, useEffect, useState, useCallback } from "react"
import { useRouter, usePathname } from "next/navigation"

interface AuthContextValue {
  token: string | null
  userName: string | null
  isLoading: boolean
  logout: () => void
  setAuth: (token: string, name: string) => void
}

const AuthContext = createContext<AuthContextValue>({
  token: null,
  userName: null,
  isLoading: true,
  logout: () => {},
  setAuth: () => {},
})

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null)
  const [userName, setUserName] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    const storedToken = localStorage.getItem("token")
    const storedName = localStorage.getItem("userName")
    setToken(storedToken)
    setUserName(storedName)
    setIsLoading(false)
  }, [])

  useEffect(() => {
    if (!isLoading && !token && pathname !== "/login") {
      router.replace("/login")
    }
  }, [isLoading, token, pathname, router])

  const setAuth = useCallback((newToken: string, name: string) => {
    localStorage.setItem("token", newToken)
    localStorage.setItem("userName", name)
    setToken(newToken)
    setUserName(name)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem("token")
    localStorage.removeItem("userName")
    setToken(null)
    setUserName(null)
    router.push("/login")
  }, [router])

  // Evita flash de conteúdo protegido antes de verificar o token
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </div>
    )
  }

  return (
    <AuthContext.Provider value={{ token, userName, isLoading, logout, setAuth }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
