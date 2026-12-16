// Kalıcı ayarlar: localStorage (ayar penceresi aynı origin'de olduğu için ortak).
import { DEFAULT_API_BASE, normalizeApiBase } from './auth/flow'
import type { KnightSize } from './character/sprites'
import type { Block } from './talk/rules'

export type Settings = {
  apiBase: string
  soundEnabled: boolean
  sleepStart: number // dakika
  sleepEnd: number
  silent: boolean // sessiz mod: ses ve kendiliğinden mesaj yok
  guardBlocks: Block[]
  guardWeekdaysOnly: boolean
  messagesPerHour: number // 0, 1, 2
  hotkey: string
  chaos: boolean // çılgın mod: pencere tırmanışı ve görev canavarları
  size: KnightSize // şövalye ve canavar boyutu
}

export const DEFAULT_SETTINGS: Settings = {
  // Geliştirmede: VITE_API_BASE=http://localhost:3000
  apiBase: normalizeApiBase((import.meta.env.VITE_API_BASE as string | undefined) ?? '') ?? DEFAULT_API_BASE,
  soundEnabled: true,
  sleepStart: 23 * 60,
  sleepEnd: 7 * 60,
  silent: false,
  guardBlocks: [{ start: 9 * 60 + 30, end: 13 * 60 }],
  guardWeekdaysOnly: true,
  messagesPerHour: 1,
  hotkey: 'Ctrl+Alt+K',
  chaos: true,
  size: 'small',
}

const KEY = 'pixelsquire.settings'

export function parseSettings(raw: string | null): Settings {
  try {
    const data = raw ? (JSON.parse(raw) as Partial<Settings>) : {}
    const merged = { ...DEFAULT_SETTINGS, ...data }
    if (!['small', 'medium', 'large'].includes(merged.size)) merged.size = DEFAULT_SETTINGS.size
    return { ...merged, apiBase: normalizeApiBase(merged.apiBase) ?? DEFAULT_SETTINGS.apiBase }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export const loadSettings = () => parseSettings(localStorage.getItem(KEY))

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...loadSettings(), ...patch }
  localStorage.setItem(KEY, JSON.stringify(next))
  return next
}
