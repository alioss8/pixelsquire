// Görevler ve özet: yükleme, check-in, geri alma.
import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthLostError, type ApiClient } from '../api/client'
import { celebrationFor } from '../quests/rules'
import type { CheckinResponse, Goal, Summary } from '../quests/types'

const REFRESH_MS = 5 * 60_000
const LEVEL_KEY = 'pixelsquire.level'

export type Celebration = { big: boolean; levelUp: boolean; level: number; goalId: string | null }

export function useQuests(
  api: ApiClient,
  loggedIn: boolean | null,
  onCelebrate: (c: Celebration) => void,
  onError: (text: string) => void,
) {
  const [goals, setGoals] = useState<Goal[] | null>(null)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const handlers = useRef({ onCelebrate, onError })
  useEffect(() => {
    handlers.current = { onCelebrate, onError }
  })

  const fail = useCallback((err: unknown) => {
    console.error(err)
    if (!(err instanceof AuthLostError)) handlers.current.onError('Sunucuya ulaşamadım, kral.')
  }, [])

  // Başka yerde (web, Claude) kazanılan seviyeler de kutlansın diye son seviye saklanır
  const noteLevel = useCallback((level: number) => {
    const before = Number(localStorage.getItem(LEVEL_KEY)) || null
    localStorage.setItem(LEVEL_KEY, String(level))
    return before
  }, [])

  const load = useCallback(async () => {
    const [g, s] = await Promise.all([api.request<Goal[]>('/api/v1/goals'), api.request<Summary>('/api/v1/me/summary')])
    setGoals(g)
    setSummary(s)
    return s
  }, [api])

  const refresh = useCallback(async () => {
    try {
      const s = await load()
      const before = noteLevel(s.level)
      if (before !== null && s.level > before)
        handlers.current.onCelebrate({ big: false, levelUp: true, level: s.level, goalId: null })
    } catch (err) {
      fail(err)
    }
  }, [load, noteLevel, fail])

  useEffect(() => {
    if (!loggedIn) return
    const first = window.setTimeout(() => void refresh(), 0)
    const id = window.setInterval(() => void refresh(), REFRESH_MS)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [loggedIn, refresh])

  // Aynı anda tek işlem: çift tıklama iki check-in yazmasın
  const exclusive = useCallback(
    async (work: () => Promise<void>) => {
      if (busyRef.current) return
      busyRef.current = true
      setBusy(true)
      try {
        await work()
      } catch (err) {
        fail(err)
      } finally {
        busyRef.current = false
        setBusy(false)
      }
    },
    [fail],
  )

  const checkin = useCallback(
    (goalId: string, note?: string) =>
      exclusive(async () => {
        const r = await api.request<CheckinResponse>(`/api/v1/goals/${goalId}/checkin`, {
          method: 'POST',
          body: note?.trim() ? { note: note.trim() } : {},
        })
        const before = noteLevel(r.level)
        handlers.current.onCelebrate({ ...celebrationFor(r, before), level: r.level, goalId })
        await load()
      }),
    [api, exclusive, load, noteLevel],
  )

  const undo = useCallback(
    (goalId: string) =>
      exclusive(async () => {
        const r = await api.request<{ level: number }>(`/api/v1/goals/${goalId}/checkin`, { method: 'DELETE' })
        noteLevel(r.level)
        await load()
      }),
    [api, exclusive, load, noteLevel],
  )

  return { goals: loggedIn ? goals : null, summary: loggedIn ? summary : null, busy, refresh, checkin, undo }
}
