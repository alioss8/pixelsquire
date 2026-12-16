// Oturum durumu + API istemcisi.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createApiClient } from '../api/client'
import { httpFetch, login as doLogin, tokenStore } from '../auth/session'
import { setAuthMenu } from '../platform/bridge'

const AUTH_LOST = 'pixelsquire:auth-lost'

export function useSession(apiBase: string, say: (text: string) => void) {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null) // null: henüz bakılmadı
  const sayRef = useRef(say)
  useEffect(() => {
    sayRef.current = say
  })

  const api = useMemo(
    () =>
      createApiClient({
        fetch: httpFetch,
        store: tokenStore,
        onAuthLost: () => window.dispatchEvent(new Event(AUTH_LOST)),
      }),
    [],
  )

  useEffect(() => {
    const lost = () => {
      setLoggedIn(false)
      sayRef.current('Tekrar giriş yap, kral! (tepsi menüsü)')
    }
    window.addEventListener(AUTH_LOST, lost)
    return () => window.removeEventListener(AUTH_LOST, lost)
  }, [])

  // Token'lar alındığı adrese bağlıdır: ayardaki adres değiştiyse oturum yok sayılır
  useEffect(() => {
    let alive = true
    void tokenStore.load().then((t) => {
      if (alive) setLoggedIn(t?.apiBase === apiBase)
    })
    return () => {
      alive = false
    }
  }, [apiBase])

  useEffect(() => {
    if (loggedIn !== null) setAuthMenu(loggedIn)
  }, [loggedIn])

  const login = useCallback(async () => {
    sayRef.current('Tarayıcıda giriş ekranını açıyorum…')
    try {
      await doLogin(apiBase)
      setLoggedIn(true)
      sayRef.current('Hoş geldin, kral!')
    } catch (err) {
      console.error(err)
      sayRef.current('Giriş olmadı. Tekrar deneyelim mi?')
    }
  }, [apiBase])

  const logout = useCallback(async () => {
    await tokenStore.clear()
    setLoggedIn(false)
    sayRef.current('Çıkış yaptım. Görüşürüz!')
  }, [])

  return { api, loggedIn, login, logout }
}
