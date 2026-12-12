import { HttpResponse, http } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/server'
import { ApiError, apiFetch } from './client'

describe('apiFetch', () => {
  it('returns parsed JSON and sends the bearer token', async () => {
    let receivedAuthorization: string | null = null

    server.use(
      http.get('*/api/example', ({ request }) => {
        receivedAuthorization = request.headers.get('authorization')
        return HttpResponse.json({ ok: true })
      }),
    )

    const data = await apiFetch<{ ok: boolean }>('/example', {}, 'token-123')

    expect(data).toEqual({ ok: true })
    expect(receivedAuthorization).toBe('Bearer token-123')
  })

  it('throws an ApiError carrying the server code and message', async () => {
    server.use(
      http.post('*/api/example', () =>
        HttpResponse.json(
          { error: { code: 'INSUFFICIENT_SEATS', message: 'Not enough seats available' } },
          { status: 409 },
        ),
      ),
    )

    const error = await apiFetch('/example', { method: 'POST', body: { tickets: 2 } }).catch(
      (caught: unknown) => caught,
    )

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 409,
      code: 'INSUFFICIENT_SEATS',
      message: 'Not enough seats available',
    })
  })

  it('throws a network ApiError when the request fails', async () => {
    server.use(http.get('*/api/example', () => HttpResponse.error()))

    const error = await apiFetch('/example').catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
  })
})
