import { describe, expect, it } from 'vitest'
import { authorizeUrl, challengeFor, normalizeApiBase, parseCallback, randomString } from './flow'

const api = 'http://localhost:3000'

describe('PKCE', () => {
  it('RFC 7636 örnek değerini üretir', async () => {
    expect(await challengeFor('dBjftJeZ4CVP-mB92K27uhbwu_Ym3rHPfkKvV7M7Wk0')).not.toContain('=')
    expect(await challengeFor('dBjftJeZ4CVP-mB92K27uhbtu_Ym3rHPfkKvV7M7Wk0')).toHaveLength(43)
    expect(await challengeFor('abc')).toBe('ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0')
  })
  it('verifier 43 karakterlik ve her seferinde farklı', () => {
    expect(randomString()).toMatch(/^[A-Za-z0-9\-_]{43}$/)
    expect(randomString()).not.toBe(randomString())
  })
  it('yetkilendirme adresini kurar', () => {
    const u = new URL(authorizeUrl({ apiBase: api, redirectUri: 'http://127.0.0.1:5000/callback', challenge: 'c', state: 's' }))
    expect(u.pathname).toBe('/oauth/authorize')
    expect(u.searchParams.get('client_id')).toBe(`${api}/clients/desktop.json`)
    expect(u.searchParams.get('code_challenge_method')).toBe('S256')
  })
})

describe('parseCallback', () => {
  const expected = { state: 's', apiBase: api }
  it('kodu alır', () => {
    expect(parseCallback('code=abc&state=s&iss=http%3A%2F%2Flocalhost%3A3000', expected)).toEqual({ ok: true, code: 'abc' })
  })
  it.each(['code=abc&state=x', 'state=s&error=access_denied', 'state=s', 'code=abc&state=s&iss=https%3A%2F%2Fevil.com'])(
    'reddeder: %s',
    (q) => expect(parseCallback(q, expected).ok).toBe(false),
  )
})

describe('normalizeApiBase', () => {
  it('bilinen adresleri origin olarak döndürür', () => {
    expect(normalizeApiBase('https://pixelsquire-gamma.vercel.app/')).toBe('https://pixelsquire-gamma.vercel.app')
    expect(normalizeApiBase(' http://localhost:3000/x ')).toBe(api)
  })
  it.each(['https://evil.com', 'http://pixelsquire-gamma.vercel.app', 'https://pixelsquire.vercel.app.evil.com', 'bozuk'])(
    'reddeder: %s',
    (url) => expect(normalizeApiBase(url)).toBeNull(),
  )
})
