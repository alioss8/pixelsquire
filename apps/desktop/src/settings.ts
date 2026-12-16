// Kalıcı ayarlar: localStorage (ayar penceresi aynı origin'de olduğu için ortak).
import { DEFAULT_API_BASE, normalizeApiBase } from './auth/flow'

export type Settings = {
  apiBase: string
  soundEnabled: boolean
  sleepStart: number // dakika
  sleepEnd: number
}

export const DEFAULT_SETTINGS: Settings = {
  // Geliştirmede: VITE_API_BASE=http://localhost:3000
  apiBase: normalizeApiBase((import.meta.env.VITE_API_BASE as string | undefined) ?? '') ?? DEFAULT_API_BASE,
  soundEnabled: true,
  sleepStart: 23 * 60,
  sleepEnd: 7 * 60,
}

const KEY = 'pixelsquire.settings'

export function parseSettings(raw: string | null): Settings {
  try {
    const data = raw ? (JSON.parse(raw) as Partial<Settings>) : {}
    const merged = { ...DEFAULT_SETTINGS, ...data }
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
