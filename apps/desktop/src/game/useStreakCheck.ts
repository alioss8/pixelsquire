// Günde bir kez (uyku saati dışında): dünkü günlük görevlerden kaçan var mı?
import { useEffect, useRef } from 'react'
import type { ApiClient } from '../api/client'
import { inRange, minuteOfDay } from '../character/clock'
import { missedYesterday } from '../quests/rules'
import type { History } from '../quests/types'
import type { Settings } from '../settings'

const KEY = 'pixelsquire.streakCheck'

export function useStreakCheck(api: ApiClient, loggedIn: boolean | null, settings: Settings, onBroken: (title: string) => void) {
  const handler = useRef(onBroken)
  useEffect(() => {
    handler.current = onBroken
  })

  useEffect(() => {
    if (!loggedIn) return
    const check = async () => {
      const now = new Date()
      const today = now.toDateString()
      if (localStorage.getItem(KEY) === today) return
      if (inRange(minuteOfDay(now), settings.sleepStart, settings.sleepEnd)) return
      try {
        const missed = missedYesterday(await api.request<History>('/api/v1/goals/history'))
        localStorage.setItem(KEY, today)
        if (missed.length) handler.current(missed[0].title)
      } catch (err) {
        console.error(err)
      }
    }
    void check()
    const id = window.setInterval(() => void check(), 10 * 60_000)
    return () => window.clearInterval(id)
  }, [api, loggedIn, settings.sleepStart, settings.sleepEnd])
}
