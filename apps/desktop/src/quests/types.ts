// REST cevaplarının masaüstünde kullanılan alanları (apps/web/app/api/v1).
export type Cadence = 'DAILY' | 'WEEKLY' | 'ONCE'

export type Goal = {
  id: string
  title: string
  cadence: Cadence
  target: number
  streak: number
  doneToday: boolean
  periodTotal: number
  periodDone: boolean
}

export type Summary = { level: number; xp: number; xpIntoLevel: number; xpForNextLevel: number; streak: number }

export type CheckinResponse = { periodTotal: number; target: number; xpGained: number; level: number }

export type History = {
  to: string
  goals: { id: string; title: string; cadence: Cadence; createdDate: string; doneDates: string[]; status: string }[]
}
