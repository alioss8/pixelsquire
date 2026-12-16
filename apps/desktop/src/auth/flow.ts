// OAuth 2.1 + PKCE yardımcıları (saf, testli).
export const DEFAULT_API_BASE = 'https://pixelsquire-gamma.vercel.app'

// Token'lar sadece bilinen adreslere gider (capabilities/default.json'daki http kapsamıyla aynı liste).
export function normalizeApiBase(raw: string): string | null {
  let u: URL
  try {
    u = new URL(raw.trim())
  } catch {
    return null
  }
  const local = u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1')
  const hosted = u.protocol === 'https:' && !u.port && /^pixelsquire(-[a-z0-9-]+)?\.vercel\.app$/.test(u.hostname)
  return (local || hosted) && !u.username && !u.password ? u.origin : null
}

const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

export const randomString = () => base64Url(crypto.getRandomValues(new Uint8Array(32)))

export async function challengeFor(verifier: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64Url(new Uint8Array(digest))
}

export const clientIdFor = (apiBase: string) => `${apiBase}/clients/desktop.json`
export const redirectUriFor = (port: number) => `http://127.0.0.1:${port}/callback`

export function authorizeUrl(input: { apiBase: string; redirectUri: string; challenge: string; state: string }) {
  const u = new URL('/oauth/authorize', input.apiBase)
  u.search = new URLSearchParams({
    response_type: 'code',
    client_id: clientIdFor(input.apiBase),
    redirect_uri: input.redirectUri,
    code_challenge: input.challenge,
    code_challenge_method: 'S256',
    state: input.state,
  }).toString()
  return u.toString()
}

// Loopback'e dönen sorgu: state ve iss (RFC 9207) tutmuyorsa kod kullanılmaz
export function parseCallback(query: string, expected: { state: string; apiBase: string }) {
  const p = new URLSearchParams(query)
  if (p.get('state') !== expected.state) return { ok: false as const, error: 'state uyuşmuyor' }
  const iss = p.get('iss')
  if (iss !== null && iss !== expected.apiBase) return { ok: false as const, error: 'beklenmeyen sunucu' }
  if (p.get('error')) return { ok: false as const, error: 'izin verilmedi' }
  const code = p.get('code')
  return code ? { ok: true as const, code } : { ok: false as const, error: 'kod gelmedi' }
}
