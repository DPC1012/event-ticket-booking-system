import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { ApiError, apiFetch } from '../api/client'
import type { AuthResponse, User } from '../api/types'

const TOKEN_KEY = 'turnstile.token'
const USER_KEY = 'turnstile.user'

function readCachedUser(): User | null {
  const raw = localStorage.getItem(USER_KEY)

  if (!raw) return null

  try {
    return JSON.parse(raw) as User
  } catch {
    localStorage.removeItem(USER_KEY)
    return null
  }
}

function storeUser(user: User | null) {
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user))
  } else {
    localStorage.removeItem(USER_KEY)
  }
}

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

interface AuthContextValue {
  user: User | null
  token: string | null
  status: AuthStatus
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState<User | null>(() => (token ? readCachedUser() : null))
  const [status, setStatus] = useState<AuthStatus>(token ? 'loading' : 'anonymous')
  const skipNextRevalidation = useRef(false)

  useEffect(() => {
    if (!token) {
      setUser(null)
      setStatus('anonymous')
      storeUser(null)
      return
    }

    // A session just created by login/register is already trusted.
    if (skipNextRevalidation.current) {
      skipNextRevalidation.current = false
      return
    }

    let cancelled = false

    apiFetch<{ user: User }>('/auth/me', {}, token)
      .then(({ user: currentUser }) => {
        if (cancelled) return
        storeUser(currentUser)
        setUser(currentUser)
        setStatus('authenticated')
      })
      .catch((error: unknown) => {
        if (cancelled) return

        // Only the server rejecting the token ends the session.
        if (error instanceof ApiError && error.status === 401) {
          localStorage.removeItem(TOKEN_KEY)
          storeUser(null)
          setToken(null)
          setUser(null)
          setStatus('anonymous')
          return
        }

        // Network/5xx: a cached user keeps the session alive; otherwise keep
        // the token so the next load can retry when the API recovers.
        const cachedUser = readCachedUser()

        if (cachedUser) {
          setUser(cachedUser)
          setStatus('authenticated')
        } else {
          setStatus('anonymous')
        }
      })

    return () => {
      cancelled = true
    }
  }, [token])

  const applySession = useCallback((session: AuthResponse) => {
    skipNextRevalidation.current = true
    localStorage.setItem(TOKEN_KEY, session.token)
    storeUser(session.user)
    setToken(session.token)
    setUser(session.user)
    setStatus('authenticated')
  }, [])

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        body: { email, password },
      })
      applySession(session)
    },
    [applySession],
  )

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const session = await apiFetch<AuthResponse>('/auth/register', {
        method: 'POST',
        body: { name, email, password },
      })
      applySession(session)
    },
    [applySession],
  )

  const logout = useCallback(() => {
    skipNextRevalidation.current = false
    localStorage.removeItem(TOKEN_KEY)
    storeUser(null)
    setToken(null)
    setUser(null)
    setStatus('anonymous')
  }, [])

  const value = useMemo(
    () => ({ user, token, status, login, register, logout }),
    [user, token, status, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }

  return context
}
