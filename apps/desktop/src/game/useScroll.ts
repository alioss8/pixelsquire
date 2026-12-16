// Parşömenin akışı: yürüyerek getir → bekle → tıklanınca aç → bu haftayı "gösterildi" işaretle.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ApiClient } from '../api/client'
import { inRange, minuteOfDay } from '../character/clock'
import { shouldOfferScroll, weekKey } from '../scroll/rules'
import type { Settings } from '../settings'

const KEY = 'pixelsquire.scrollWeek'
// Sadece geliştirme: VITE_FORCE_SCROLL=1 ile günü beklemeden dene
const FORCE = import.meta.env.DEV && import.meta.env.VITE_FORCE_SCROLL === '1'

export type ScrollState =
  | { kind: 'none' }
  | { kind: 'waiting' }
  | { kind: 'open'; text: string | null; error: boolean }

export function useScroll(api: ApiClient, loggedIn: boolean | null, settings: Settings, onArrive: () => void) {
  const [state, setState] = useState<ScrollState>({ kind: 'none' })
  const offered = useRef(false)
  const handler = useRef(onArrive)
  useEffect(() => {
    handler.current = onArrive
  })

  useEffect(() => {
    if (!loggedIn) return
    const check = () => {
      const now = new Date()
      if (offered.current || inRange(minuteOfDay(now), settings.sleepStart, settings.sleepEnd)) return
      if (!FORCE && !shouldOfferScroll(now, localStorage.getItem(KEY))) return
      offered.current = true
      setState({ kind: 'waiting' })
      handler.current()
    }
    const first = window.setTimeout(check, 3000)
    const id = window.setInterval(check, 60_000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [loggedIn, settings.sleepStart, settings.sleepEnd])

  const open = useCallback(async () => {
    setState({ kind: 'open', text: null, error: false })
    try {
      const r = await api.request<{ weekStart: string; text: string }>('/api/v1/coach/weekly-review')
      setState((s) => (s.kind === 'open' ? { kind: 'open', text: r.text, error: false } : s))
      localStorage.setItem(KEY, weekKey(new Date()))
    } catch (err) {
      console.error(err)
      setState((s) => (s.kind === 'open' ? { kind: 'open', text: null, error: true } : s))
    }
  }, [api])

  // Okunmadan kapatılırsa (hata) şövalye beklemeye devam eder
  const close = useCallback(() => {
    setState((s) => (s.kind === 'open' && s.text === null ? { kind: 'waiting' } : { kind: 'none' }))
  }, [])

  return { state: loggedIn ? state : ({ kind: 'none' } as const), open, close }
}
