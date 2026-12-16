import { describe, expect, it } from 'vitest'
import { frameAt, metricsFor, snap, SPRITES } from './sprites'

describe('frameAt', () => {
  it('fps hızında ilerler ve başa döner', () => {
    expect(frameAt(0, 10, SPRITES.walking.frames)).toBe(0)
    expect(frameAt(350, 10, 8)).toBe(3)
    expect(frameAt(800, 10, 8)).toBe(0)
  })
  it('geçersiz değerde 0 döner', () => {
    expect(frameAt(500, 0, 8)).toBe(0)
  })
})

describe('metricsFor', () => {
  const sizes = ['small', 'medium', 'large'] as const
  const device = (dpr: number) => sizes.map((s) => metricsFor(s, dpr).scale * dpr)

  it('sprite pikselini ekran pikselinin en yakın yarım katına oturtur, üç boyut ayrı kalır', () => {
    expect(device(1)).toEqual([1, 1.5, 2])
    expect(device(1.25)).toEqual([1.5, 2, 2.5])
    expect(device(1.5)).toEqual([2, 2.5, 3])
  })
  it('büyük boyut eski boyutla aynı, küçük yaklaşık yarısı–%67si', () => {
    expect(metricsFor('large', 1)).toEqual({ scale: 2, k: 1, body: { width: 96, height: 100 } })
    for (const dpr of [1, 1.25, 1.5, 2]) {
      expect(metricsFor('small', dpr).k).toBeGreaterThanOrEqual(0.5)
      expect(metricsFor('small', dpr).k).toBeLessThanOrEqual(0.67)
    }
  })
  it('CSS pikselini ekran pikseline yuvarlar', () => {
    expect(snap(10.4, 1)).toBe(10)
    expect(snap(10.4, 1.25)).toBe(10.4)
  })
})
