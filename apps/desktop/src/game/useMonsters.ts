// Canavarları saatte bir yeniler; check-in gelen canavara şövalyeyi koşturur.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ApiClient } from '../api/client'
import { metricsFor, type KnightSize } from '../character/sprites'
import { monstersFrom, strikeX, type Monster } from '../monsters/rules'
import type { History } from '../quests/types'

const REFRESH_MS = 60 * 60_000
const ATTACK_TIMEOUT_MS = 15_000
const POOF_MS = 700
const KEY = 'pixelsquire.slain'

function slainToday(): string[] {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { day?: string; ids?: string[] }
    return data.day === new Date().toDateString() ? (data.ids ?? []) : []
  } catch {
    return []
  }
}

export type LiveMonster = Monster & { dying: boolean }

export function useMonsters(deps: {
  api: ApiClient
  enabled: boolean
  walkTo: (x: number, onArrive: () => void, from?: number, face?: 1 | -1) => void
  onSlash: () => void
  size: KnightSize
}) {
  const { api, enabled } = deps
  const [monsters, setMonsters] = useState<LiveMonster[]>([])
  const list = useRef<LiveMonster[]>([])
  const queue = useRef<string[]>([])
  const attacking = useRef(false)
  const nextRef = useRef<() => void>(() => {})
  const depsRef = useRef(deps)
  useEffect(() => {
    depsRef.current = deps
  })

  const put = useCallback((next: LiveMonster[]) => {
    list.current = next
    setMonsters(next)
  }, [])

  // Sıradaki canavara saldır (aynı anda tek saldırı)
  const next = useCallback(() => {
    if (attacking.current) return
    const id = queue.current.shift()
    if (!id) return
    const index = list.current.findIndex((m) => m.id === id)
    if (index < 0) return nextRef.current()
    attacking.current = true
    let done = false
    const strike = () => {
      if (done) return
      done = true
      window.clearTimeout(timeout)
      depsRef.current.onSlash()
      localStorage.setItem(KEY, JSON.stringify({ day: new Date().toDateString(), ids: [...slainToday(), id] }))
      put(list.current.map((m) => (m.id === id ? { ...m, dying: true } : m)))
      window.setTimeout(() => {
        put(list.current.filter((m) => m.id !== id))
        attacking.current = false
        nextRef.current()
      }, POOF_MS)
    }
    const timeout = window.setTimeout(strike, ATTACK_TIMEOUT_MS) // yol kesilirse (uyku vb.) yine de puf
    const { k } = metricsFor(depsRef.current.size, window.devicePixelRatio)
    depsRef.current.walkTo(strikeX(index, window.innerWidth, k), strike, undefined, 1)
  }, [put])
  useEffect(() => {
    nextRef.current = next
  }, [next])

  useEffect(() => {
    if (!enabled) return
    const load = async () => {
      try {
        const history = await api.request<History>('/api/v1/goals/history')
        if (!attacking.current) put(monstersFrom(history, slainToday()).map((m) => ({ ...m, dying: false })))
      } catch (err) {
        console.error(err)
      }
    }
    const first = window.setTimeout(() => void load(), 2000)
    const id = window.setInterval(() => void load(), REFRESH_MS)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [api, enabled, put])

  const attack = useCallback(
    (match: { id?: string | null; title?: string }) => {
      const monster = list.current.find((m) => m.id === match.id || m.title === match.title)
      if (!monster || monster.dying || queue.current.includes(monster.id)) return false
      queue.current.push(monster.id)
      nextRef.current()
      return true
    },
    [],
  )

  return { monsters: enabled ? monsters : [], attack }
}
