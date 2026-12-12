import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

interface AuthShellProps {
  title: string
  children: ReactNode
  footer: ReactNode
}

export function AuthShell({ title, children, footer }: AuthShellProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-midnight text-paper">
        <div className="mx-auto w-full max-w-[1180px] px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="font-display text-2xl font-bold tracking-tight">
            Turnstile
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <h1 className="text-3xl">{title}</h1>
          <div className="mt-8">{children}</div>
          <div className="mt-8 text-sm text-ink/70">{footer}</div>
        </div>
      </main>
    </div>
  )
}
