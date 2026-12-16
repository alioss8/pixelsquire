// Konuşma, nöbet ve hızlı yazma kuralları (saf, testli).
import { inRange, minuteOfDay } from '../character/clock'

export type Block = { start: number; end: number } // dakika

export function isGuardTime(date: Date, blocks: Block[], weekdaysOnly: boolean) {
  const day = date.getDay()
  if (weekdaysOnly && (day === 0 || day === 6)) return false
  const minute = minuteOfDay(date)
  return blocks.some((b) => inRange(minute, b.start, b.end))
}

export function shouldFetchMessage(i: {
  now: number
  lastAt: number
  perHour: number
  silent: boolean
  sleeping: boolean
  guarding: boolean
}) {
  if (i.perHour <= 0 || i.silent || i.sleeping || i.guarding) return false
  return i.now - i.lastAt >= 3_600_000 / i.perHour
}

export type IntentResponse = { intent?: string; data?: Record<string, unknown> }

export type Reaction = { text: string; celebrate: null | { big: boolean; goalTitle: string }; changed: boolean }

const say = (text: string, changed = false): Reaction => ({ text, celebrate: null, changed })
const list = (v: unknown) => (Array.isArray(v) ? v : [])

// /api/v1/intent cevabını balon yazısına çevirir; sayıları sunucudan olduğu gibi okur
export function reactionFor(r: IntentResponse): Reaction {
  const d = r.data ?? {}
  const message = typeof d.message === 'string' ? d.message : null
  switch (r.intent) {
    case 'CHECKIN':
      if (d.ok !== true) return say(message ?? 'Hangi görev olduğunu anlayamadım.')
      return {
        text: `"${String(d.goal)}" işlendi!`,
        celebrate: { big: d.amount === d.target, goalTitle: String(d.goal) },
        changed: true,
      }
    case 'CREATE_GOAL':
      return d.ok === true
        ? say(`Yeni görev: ${list(d.goals).map((g) => (g as { title: string }).title).join(', ')}`, true)
        : say(message ?? 'Görevi ekleyemedim.')
    case 'STREAK_STATUS':
      return say(`Serin ${Number(d.streak ?? 0)} gün.`)
    case 'TALK_TO_KNIGHT':
      return say(String(d.reply ?? 'Buradayım, kral.'))
    case 'SUGGEST_GOAL':
      return d.ok === true ? say(`Öneri: ${String(d.title)}. ${String(d.reason ?? '')}`) : say(message ?? 'Öneri bulamadım.')
    case 'DAY_REVIEW': {
      const done = list(d.completed).map((g) => (g as { title: string }).title)
      return say(done.length ? `${String(d.date)}: ${done.join(', ')}` : `${String(d.date)}: işaretli görev yok.`)
    }
    case 'WEEKLY_REVIEW':
    case 'STREAK_ANALYSIS':
    case 'COMPARE':
      return say('Bunun için web panosuna bak, kral. Pazar akşamı parşömeni ben getiririm.')
    default:
      return say('Anlayamadım. "antrenman yaptım" gibi yazabilirsin.')
  }
}
