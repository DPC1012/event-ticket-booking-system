import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

function navClass({ isActive }: { isActive: boolean }): string {
  return `inline-flex min-h-11 items-center rounded-sm px-2 py-1 text-sm font-medium transition-colors ${
    isActive ? 'bg-paper/15 text-butter' : 'text-paper/85 hover:bg-paper/10 hover:text-paper'
  }`
}

export function AppLayout() {
  const { user, status, logout } = useAuth()

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-paper focus:px-4 focus:py-2 focus:font-semibold focus:text-ink"
      >
        Skip to content
      </a>

      <header className="bg-midnight text-paper">
        <div className="mx-auto flex w-full max-w-[1180px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="font-display text-2xl font-bold tracking-tight">
            Turnstile
          </Link>

          <nav aria-label="Main" className="flex items-center gap-1">
            <NavLink to="/" end className={navClass}>
              What's on
            </NavLink>
            {status === 'authenticated' && (
              <NavLink to="/bookings" className={navClass}>
                Your tickets
              </NavLink>
            )}
            {user?.role === 'ADMIN' && (
              <NavLink to="/admin/events" className={navClass}>
                Manage events
              </NavLink>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            {status === 'authenticated' && user ? (
              <>
                <span className="text-sm text-paper/80">{user.name}</span>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex min-h-11 items-center justify-center rounded-sm border border-paper/30 px-3 py-1.5 text-sm font-medium text-paper hover:bg-paper/10"
                >
                  Sign out
                </button>
              </>
            ) : (
              status === 'anonymous' && (
                <Link
                  to="/login"
                  className="inline-flex min-h-11 items-center justify-center rounded-sm border border-paper/30 px-3 py-1.5 text-sm font-medium text-paper hover:bg-paper/10"
                >
                  Sign in
                </Link>
              )
            )}
          </div>
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1180px] flex-1 px-4 py-8 outline-none sm:px-6 lg:px-8"
      >
        <Outlet />
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto w-full max-w-[1180px] px-4 py-6 text-sm text-ink/70 sm:px-6 lg:px-8">
          Turnstile — the front door to a small venue programme.
        </div>
      </footer>
    </div>
  )
}
