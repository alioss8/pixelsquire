// Kalıcı ayarlar: localStorage (ayar penceresi aynı origin'de olduğu için ortak).
export type Settings = {
  soundEnabled: boolean
  sleepStart: number // dakika
  sleepEnd: number
}

export const DEFAULT_SETTINGS: Settings = {
  soundEnabled: true,
  sleepStart: 23 * 60,
  sleepEnd: 7 * 60,
}

const KEY = 'pixelsquire.settings'

export function parseSettings(raw: string | null): Settings {
  try {
    const data = raw ? (JSON.parse(raw) as Partial<Settings>) : {}
    return { ...DEFAULT_SETTINGS, ...data }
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
