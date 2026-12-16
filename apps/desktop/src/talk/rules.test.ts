import { describe, expect, it } from 'vitest'
import { isGuardTime, reactionFor, shouldFetchMessage } from './rules'

const blocks = [{ start: 9 * 60 + 30, end: 13 * 60 }]

describe('nöbet', () => {
  it('hafta içi blok içinde açık, dışında ve hafta sonu kapalı', () => {
    expect(isGuardTime(new Date(2026, 11, 16, 10, 0), blocks, true)).toBe(true) // çarşamba
    expect(isGuardTime(new Date(2026, 11, 16, 13, 0), blocks, true)).toBe(false)
    expect(isGuardTime(new Date(2026, 11, 19, 10, 0), blocks, true)).toBe(false) // cumartesi
    expect(isGuardTime(new Date(2026, 11, 19, 10, 0), blocks, false)).toBe(true)
  })
})

describe('mesaj sıklığı', () => {
  const base = { now: 3_600_000, lastAt: 0, perHour: 1, silent: false, sleeping: false, guarding: false }
  it('saatte bir ya da iki', () => {
    expect(shouldFetchMessage(base)).toBe(true)
    expect(shouldFetchMessage({ ...base, now: 1_800_000 })).toBe(false)
    expect(shouldFetchMessage({ ...base, now: 1_800_000, perHour: 2 })).toBe(true)
  })
  it.each([{ silent: true }, { sleeping: true }, { guarding: true }, { perHour: 0 }])('susar: %o', (over) => {
    expect(shouldFetchMessage({ ...base, ...over })).toBe(false)
  })
})

describe('hızlı yazma cevabı', () => {
  it('check-in kutlatır, hedef dolunca büyük', () => {
    const r = reactionFor({ intent: 'CHECKIN', data: { ok: true, goal: 'Antrenman', amount: 1, target: 1 } })
    expect(r.celebrate).toEqual({ big: true, goalTitle: 'Antrenman' })
    expect(r.changed).toBe(true)
  })
  it('anlaşılmayanda özür diler, kutlamaz', () => {
    expect(reactionFor({ intent: 'UNKNOWN' }).text).toContain('Anlayamadım')
    expect(reactionFor({ intent: 'CHECKIN', data: { ok: false, message: 'hangi quest?' } })).toMatchObject({
      text: 'hangi quest?',
      celebrate: null,
    })
  })
})
