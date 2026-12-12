import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { Link } from 'react-router-dom'

type ToastType = 'success' | 'error'

export interface ToastInput {
  type: ToastType
  message: string
  actionLabel?: string
  actionTo?: string
}

interface Toast extends ToastInput {
  id: number
}

interface ToastContextValue {
  addToast: (toast: ToastInput) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

let nextToastId = 1

const styles: Record<ToastType, string> = {
  success: 'border-midnight bg-midnight text-paper',
  error: 'border-flamingo bg-flamingo/15 text-ink',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const addToast = useCallback(
    (toast: ToastInput) => {
      const id = nextToastId++
      setToasts((current) => [...current, { ...toast, id }])
      window.setTimeout(() => dismiss(id), 5000)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ addToast }), [addToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto w-full max-w-sm rounded-sm border px-4 py-3 text-sm font-medium shadow-lg ${styles[toast.type]}`}
          >
            <div className="flex items-start justify-between gap-3">
              <span>{toast.message}</span>
              {toast.actionLabel && toast.actionTo && (
                <Link
                  to={toast.actionTo}
                  className="inline-flex min-h-11 shrink-0 items-center px-2 text-xs font-semibold underline"
                >
                  {toast.actionLabel}
                </Link>
              )}
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="inline-flex min-h-11 shrink-0 items-center px-2 text-xs font-semibold underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)

  if (!context) {
    throw new Error('useToast must be used inside ToastProvider')
  }

  return context
}
