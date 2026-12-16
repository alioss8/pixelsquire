import { describe, expect, it } from 'vitest'
import { shouldOfferScroll, weekKey } from './rules'

const sunday = (h: number, m = 0) => new Date(2026, 11, 20, h, m)

describe('pazar parşömeni', () => {
  it('hafta anahtarı pazartesidir (pazar dahil)', () => {
    expect(weekKey(sunday(21))).toBe('2026-12-14')
    expect(weekKey(new Date(2026, 11, 14, 0, 0))).toBe('2026-12-14')
    expect(weekKey(new Date(2027, 0, 1))).toBe('2026-12-28')
  })
  it('pazar 20:00 sonrası bir kez gelir', () => {
    expect(shouldOfferScroll(sunday(19, 59), null)).toBe(false)
    expect(shouldOfferScroll(sunday(20), null)).toBe(true)
    expect(shouldOfferScroll(sunday(22), '2026-12-14')).toBe(false)
    expect(shouldOfferScroll(sunday(22), '2026-12-07')).toBe(true)
  })
  it('diğer günlerde gelmez', () => {
    expect(shouldOfferScroll(new Date(2026, 11, 19, 21), null)).toBe(false)
  })
})
