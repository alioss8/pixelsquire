import { describe, expect, it, vi } from 'vitest'
import { createApiClient, type Tokens } from './client'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

function setup(handler: (url: string, auth: string | null) => Response) {
  let tokens: Tokens | null = { apiBase: 'http://localhost:3000', access: 'a1', refresh: 'r1' }
  const store = {
    load: async () => tokens,
    save: async (t: Tokens) => void (tokens = t),
    clear: async () => void (tokens = null),
  }
  const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) =>
    handler(String(url), new Headers(init?.headers).get('authorization')),
  )
  const onAuthLost = vi.fn()
  return { api: createApiClient({ fetch: fetchFn as typeof fetch, store, onAuthLost }), fetchFn, onAuthLost, get: () => tokens }
}

const refreshed = json.bind(null, { access_token: 'a2', refresh_token: 'r2' })

describe('api istemcisi', () => {
  it('Bearer ekler', async () => {
    const s = setup((_, auth) => json({ auth }))
    expect(await s.api.request('/x')).toEqual({ auth: 'Bearer a1' })
  })
  it('401 → refresh → tekrar dener ve yeni refresh token kaydeder', async () => {
    const s = setup((url, auth) => (url.endsWith('/token') ? refreshed() : auth === 'Bearer a2' ? json({ ok: 1 }) : json({}, 401)))
    expect(await s.api.request('/x')).toEqual({ ok: 1 })
    expect(s.get()).toMatchObject({ access: 'a2', refresh: 'r2' })
  })
  it('eşzamanlı 401lerde tek refresh yapar', async () => {
    const s = setup((url, auth) => (url.endsWith('/token') ? refreshed() : auth === 'Bearer a2' ? json({}) : json({}, 401)))
    await Promise.all([s.api.request('/a'), s.api.request('/b'), s.api.request('/c')])
    expect(s.fetchFn.mock.calls.filter(([u]) => String(u).endsWith('/token'))).toHaveLength(1)
  })
  it('refresh reddedilirse oturumu kapatır', async () => {
    const s = setup((url) => (url.endsWith('/token') ? json({ error: 'invalid_grant' }, 400) : json({}, 401)))
    await expect(s.api.request('/x')).rejects.toThrow('oturum yok')
    expect(s.onAuthLost).toHaveBeenCalledOnce()
    expect(s.get()).toBeNull()
  })
  it('refresh sırasında sunucu hatasında token korunur', async () => {
    const s = setup((url) => (url.endsWith('/token') ? json({}, 500) : json({}, 401)))
    await expect(s.api.request('/x')).rejects.toThrow('500')
    expect(s.get()).not.toBeNull()
    expect(s.onAuthLost).not.toHaveBeenCalled()
  })
  it('yenilemeden sonra da 401 ise çıkış yapar', async () => {
    const s = setup((url) => (url.endsWith('/token') ? refreshed() : json({}, 401)))
    await expect(s.api.request('/x')).rejects.toThrow('oturum yok')
    expect(s.onAuthLost).toHaveBeenCalledOnce()
  })
})
