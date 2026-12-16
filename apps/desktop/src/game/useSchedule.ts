// Zamana bağlı davranışlar: nöbet blokları ve ara sıra gelen şövalye mesajları.
import { useEffect, useRef } from 'react'
import type { ApiClient } from '../api/client'
import { inRange, minuteOfDay } from '../character/clock'
import type { BrainEvent } from '../character/machine'
import type { Settings } from '../settings'
import { isGuardTime, shouldFetchMessage } from '../talk/rules'

const TICK_MS = 5_000

export function useSchedule(deps: {
  api: ApiClient
  loggedIn: boolean | null
  settings: Settings
  send: (e: BrainEvent) => void
  say: (text: string) => void
}) {
  const ref = useRef(deps)
  useEffect(() => {
    ref.current = deps
  })

  useEffect(() => {
    let guarding = false
    // İlk mesaj açılıştan hemen sonra değil, birkaç dakika sonra gelsin
    let lastAt = Date.now() - 3_600_000 + 3 * 60_000

    const tick = async () => {
      const { api, loggedIn, settings, send, say } = ref.current
      const now = new Date()
      const sleeping = inRange(minuteOfDay(now), settings.sleepStart, settings.sleepEnd)
      const guardNow = !sleeping && isGuardTime(now, settings.guardBlocks, settings.guardWeekdaysOnly)
      if (guardNow !== guarding) {
        guarding = guardNow
        send({ type: guardNow ? 'guardStart' : 'guardEnd' })
        if (!sleeping && !settings.silent) say(guardNow ? 'Nöbet başladı. Sen çalış, kapı bende.' : 'Mola, kral!')
      }

      if (!loggedIn) return
      if (!shouldFetchMessage({ now: now.getTime(), lastAt, perHour: settings.messagesPerHour, silent: settings.silent, sleeping, guarding }))
        return
      lastAt = now.getTime()
      try {
        const m = await api.request<{ text: string }>('/api/v1/messages/next')
        say(m.text)
      } catch (err) {
        console.error(err) // mesaj gelmemesi sorun değil, sessiz geç
      }
    }

    const first = window.setTimeout(() => void tick(), 1500)
    const id = window.setInterval(() => void tick(), TICK_MS)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [])
}
