import { HttpResponse, http } from 'msw'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from './AuthContext'
import { AdminRoute } from './AdminRoute'
import { ProtectedRoute } from './ProtectedRoute'
import { server } from '../test/server'
import type { Role, User } from '../api/types'

function makeUser(role: Role): User {
  return {
    id: 'user-1',
    name: 'Ada Lovelace',
    email: 'ada@test.dev',
    role,
    createdAt: '2026-12-12T10:00:00.000Z',
  }
}

function mockSession(role: Role) {
  localStorage.setItem('turnstile.token', 'stored-token')
  server.use(http.get('*/api/auth/me', () => HttpResponse.json({ user: makeUser(role) })))
}

describe('ProtectedRoute', () => {
  it('redirects anonymous visitors to the sign-in screen', async () => {
    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<p>Sign in screen</p>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/bookings" element={<p>Your tickets screen</p>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Sign in screen')).toBeInTheDocument()
  })

  it('renders the page for an authenticated user', async () => {
    mockSession('USER')

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<p>Sign in screen</p>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/bookings" element={<p>Your tickets screen</p>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Your tickets screen')).toBeInTheDocument()
  })
})

describe('AdminRoute', () => {
  function renderAdminRoute() {
    return render(
      <MemoryRouter initialEntries={['/admin/events']}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<p>Programme</p>} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AdminRoute />}>
                <Route path="/admin/events" element={<p>Admin screen</p>} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )
  }

  it('redirects a normal user away from admin', async () => {
    mockSession('USER')
    renderAdminRoute()

    expect(await screen.findByText('Programme')).toBeInTheDocument()
  })

  it('lets an admin through', async () => {
    mockSession('ADMIN')
    renderAdminRoute()

    expect(await screen.findByText('Admin screen')).toBeInTheDocument()
  })
})
