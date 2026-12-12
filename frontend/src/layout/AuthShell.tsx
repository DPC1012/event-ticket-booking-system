import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

interface AuthShellProps {
  title: string
  intro: string
  children: ReactNode
  footer: ReactNode
}

export function AuthShell({ title, intro, children, footer }: AuthShellProps) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="bg-midnight px-6 py-8 text-paper sm:px-10 lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-12">
        <Link to="/" className="font-display text-2xl font-bold tracking-tight">
          Turnstile
        </Link>

        <div className="hidden max-w-sm py-16 lg:block">
          <p className="font-display text-4xl leading-[1.05]">
            The front door to your next night out.
          </p>
          <p className="mt-5 text-paper/70">
            Concerts, comedy, theatre and talks. Book your seats and keep every ticket in one
            place.
          </p>
        </div>

        <p className="mt-6 text-xs text-paper/50 lg:mt-0">A small venue programme.</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8 lg:py-16">
        <div className="w-full max-w-md">
          <h1 className="text-3xl">{title}</h1>
          <p className="mt-2 text-ink/70">{intro}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-8 text-sm text-ink/70">{footer}</div>
        </div>
      </main>
    </div>
  )
}
