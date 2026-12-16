// Giriş akışının I/O tarafı: tarayıcıyı aç, loopback'i bekle, token'ı anahtar zincirinde sakla.
import { invoke } from '@tauri-apps/api/core'
import { fetch as tauriFetch } from '@tauri-apps/plugin-http'
import { openUrl } from '@tauri-apps/plugin-opener'
import { requestToken, type Tokens, type TokenStore } from '../api/client'
import { inTauri } from '../platform/bridge'
import { authorizeUrl, challengeFor, parseCallback, randomString, redirectUriFor } from './flow'

// Rust üzerinden istek: webview'in CORS kısıtına takılmaz
export const httpFetch: typeof fetch = (input, init) => (inTauri ? tauriFetch(input, init) : window.fetch(input, init))

export const tokenStore: TokenStore = {
  async load() {
    if (!inTauri) return null
    try {
      const raw = await invoke<string | null>('token_load')
      return raw ? (JSON.parse(raw) as Tokens) : null
    } catch (err) {
      console.error('token okunamadı', err)
      return null
    }
  },
  save: (t) => invoke('token_save', { value: JSON.stringify(t) }),
  clear: () => invoke('token_clear'),
}

export async function login(apiBase: string) {
  if (!inTauri) throw new Error('giriş sadece masaüstü uygulamasında')
  const verifier = randomString()
  const state = randomString()
  const port = await invoke<number>('oauth_listen')
  const redirectUri = redirectUriFor(port)
  await openUrl(authorizeUrl({ apiBase, redirectUri, state, challenge: await challengeFor(verifier) }))

  const callback = parseCallback(await invoke<string>('oauth_wait'), { state, apiBase })
  if (!callback.ok) throw new Error(callback.error)

  const tokens = await requestToken(httpFetch, apiBase, {
    grant_type: 'authorization_code',
    code: callback.code,
    code_verifier: verifier,
    redirect_uri: redirectUri,
  })
  await tokenStore.save(tokens)
}
