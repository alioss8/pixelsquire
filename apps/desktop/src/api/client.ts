// REST istemcisi: Bearer → 401 → refresh (rotation) → tekrar → yine 401 → oturum düştü.
// fetch ve token deposu dışarıdan verilir; böylece testli.
import { clientIdFor } from '../auth/flow'

export type Tokens = { apiBase: string; access: string; refresh: string }

export type TokenStore = {
  load: () => Promise<Tokens | null>
  save: (t: Tokens) => Promise<void>
  clear: () => Promise<void>
}

export class AuthLostError extends Error {
  constructor() {
    super('oturum yok')
    this.name = 'AuthLostError'
  }
}

export class ApiError extends Error {
  status: number
  constructor(status: number) {
    super(`API hatası (${status})`)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function requestToken(fetchFn: typeof fetch, apiBase: string, params: Record<string, string>): Promise<Tokens> {
  const res = await fetchFn(`${apiBase}/api/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientIdFor(apiBase), ...params }).toString(),
  })
  if (!res.ok) throw new ApiError(res.status)
  const body = (await res.json()) as { access_token: string; refresh_token: string }
  return { apiBase, access: body.access_token, refresh: body.refresh_token }
}

export function createApiClient(deps: { fetch: typeof fetch; store: TokenStore; onAuthLost: () => void }) {
  let refreshing: Promise<Tokens | null> | null = null

  const lose = async () => {
    await deps.store.clear()
    deps.onAuthLost()
    return new AuthLostError()
  }

  // Tek uçuş: aynı anda gelen 401'ler tek refresh'i bekler (rotation'da ikincisi geçersiz olurdu)
  function refresh(stale: Tokens) {
    refreshing ??= (async () => {
      const current = await deps.store.load()
      if (!current) return null
      if (current.access !== stale.access) return current // başkası çoktan yeniledi
      try {
        const next = await requestToken(deps.fetch, current.apiBase, {
          grant_type: 'refresh_token',
          refresh_token: current.refresh,
        })
        await deps.store.save(next)
        return next
      } catch (err) {
        // Sunucu reddettiyse oturum bitti; ağ hatası ya da 5xx ise token'ları koru
        if (err instanceof ApiError && err.status < 500) return null
        throw err
      }
    })().finally(() => {
      refreshing = null
    })
    return refreshing
  }

  async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const send = (t: Tokens) =>
      deps.fetch(`${t.apiBase}${path}`, {
        method: init.method ?? 'GET',
        headers: {
          Authorization: `Bearer ${t.access}`,
          ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      })

    let tokens = await deps.store.load()
    if (!tokens) throw new AuthLostError()
    let res = await send(tokens)
    if (res.status === 401) {
      tokens = await refresh(tokens)
      if (!tokens) throw await lose()
      res = await send(tokens)
      if (res.status === 401) throw await lose()
    }
    if (!res.ok) throw new ApiError(res.status)
    return (await res.json()) as T
  }

  return { request }
}

export type ApiClient = ReturnType<typeof createApiClient>
