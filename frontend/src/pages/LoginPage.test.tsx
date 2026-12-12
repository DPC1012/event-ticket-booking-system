import { HttpResponse, http } from 'msw'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { App } from '../App'
import { server } from '../test/server'
import type { User } from '../api/types'

const user: User = {
  id: 'user-1',
  name: 'Ada Lovelace',
  email: 'ada@test.dev',
  role: 'USER',
  createdAt: '2026-12-12T10:00:00.000Z',
}

function renderLoginPage() {
  window.history.pushState({}, '', '/login')
  return render(<App />)
}

describe('LoginPage', () => {
  it('shows the server message when credentials are rejected', async () => {
    const browser = userEvent.setup()

    server.use(
      http.post('*/api/auth/login', () =>
        HttpResponse.json(
          { error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } },
          { status: 401 },
        ),
      ),
    )

    renderLoginPage()

    await browser.type(screen.getByLabelText('Email'), 'ada@test.dev')
    await browser.type(screen.getByLabelText('Password'), 'WrongPassword1!')
    await browser.click(screen.getByRole('button', { name: 'Sign in' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Invalid email or password')
  })

  it('logs in, stores the token, and lands on the programme', async () => {
    const browser = userEvent.setup()

    server.use(
      http.post('*/api/auth/login', () =>
        HttpResponse.json({ user, token: 'login-token' }),
      ),
    )

    renderLoginPage()

    await browser.type(screen.getByLabelText('Email'), 'ada@test.dev')
    await browser.type(screen.getByLabelText('Password'), 'Password123!')
    await browser.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { name: "What's on" })).toBeInTheDocument()
    expect(localStorage.getItem('turnstile.token')).toBe('login-token')
  })
})
