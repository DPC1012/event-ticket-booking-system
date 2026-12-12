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

function renderRegisterPage() {
  window.history.pushState({}, '', '/register')
  return render(<App />)
}

describe('RegisterPage', () => {
  it('shows validation errors for an empty form', async () => {
    const browser = userEvent.setup()
    renderRegisterPage()

    await browser.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Name is required')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument()
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument()
  })

  it('registers once, stores the token, and lands on the programme', async () => {
    const browser = userEvent.setup()
    let posted = 0

    server.use(
      http.post('*/api/auth/register', async ({ request }) => {
        posted += 1
        const body = (await request.json()) as { name: string; email: string }
        return HttpResponse.json(
          { user: { ...user, name: body.name, email: body.email }, token: 'register-token' },
          { status: 201 },
        )
      }),
    )

    renderRegisterPage()

    await browser.type(screen.getByLabelText('Name'), 'Ada Lovelace')
    await browser.type(screen.getByLabelText('Email'), 'ada@test.dev')
    await browser.type(screen.getByLabelText('Password'), 'Password123!')
    await browser.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('heading', { name: "What's on" })).toBeInTheDocument()
    expect(localStorage.getItem('turnstile.token')).toBe('register-token')
    expect(posted).toBe(1)
  })
})
