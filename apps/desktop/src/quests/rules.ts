// Görev panosu, zırh ve seri kuralları (saf, testli). Hesap kodda, LLM'de değil.
import type { CheckinResponse, Goal, History } from './types'

export type ArmorTier = 'temel' | 'bronz' | 'gümüş' | 'altın'

export function armorTier(level: number): ArmorTier {
  if (level >= 20) return 'altın'
  if (level >= 10) return 'gümüş'
  if (level >= 5) return 'bronz'
  return 'temel'
}

// Gerçek zırh sprite'ı yok: renk kaydırma
export const ARMOR_FILTER: Record<ArmorTier, string> = {
  temel: 'none',
  bronz: 'sepia(0.55) saturate(1.7) hue-rotate(-12deg)',
  gümüş: 'saturate(0.35) brightness(1.25) contrast(1.05)',
  altın: 'sepia(0.85) saturate(2.6) brightness(1.08)',
}

export const STREAK_FIRE_DAYS = 7
export const hasStreakFire = (goals: Pick<Goal, 'streak'>[]) => goals.some((g) => g.streak >= STREAK_FIRE_DAYS)

export function progressLabel(g: Pick<Goal, 'cadence' | 'target' | 'periodTotal' | 'periodDone'>) {
  const count = `${g.periodTotal}/${g.target}`
  if (g.cadence === 'WEEKLY') return `bu hafta ${count}`
  if (g.cadence === 'ONCE') return g.target > 1 ? count : 'tek sefer'
  if (g.target > 1) return `${count} bugün`
  return g.periodDone ? 'bugün tamam' : 'bekliyor'
}

// Check-in sonrası nasıl kutlayalım? "big": dönem hedefi tam şimdi doldu
export function celebrationFor(r: CheckinResponse, levelBefore: number | null) {
  return { big: r.periodTotal === r.target, levelUp: levelBefore !== null && r.level > levelBefore }
}

export function dayBefore(date: string) {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

// Dün yapılmamış günlük görevler (dün zaten var olanlar)
export function missedYesterday(h: History) {
  const yesterday = dayBefore(h.to)
  return h.goals.filter((g) => g.cadence === 'DAILY' && g.createdDate <= yesterday && !g.doneDates.includes(yesterday))
}
