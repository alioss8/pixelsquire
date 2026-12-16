import { describe, expect, it } from 'vitest'
import { armorTier, celebrationFor, dayBefore, hasStreakFire, missedYesterday, progressLabel } from './rules'
import type { History } from './types'

describe('zırh ve seri', () => {
  it.each([
    [1, 'temel'], [4, 'temel'], [5, 'bronz'], [9, 'bronz'], [10, 'gümüş'], [19, 'gümüş'], [20, 'altın'], [55, 'altın'],
  ])('seviye %i → %s', (level, tier) => expect(armorTier(level)).toBe(tier))
  it('herhangi bir seri 7 güne ulaşınca ateş yanar', () => {
    expect(hasStreakFire([{ streak: 2 }, { streak: 7 }])).toBe(true)
    expect(hasStreakFire([{ streak: 6 }])).toBe(false)
  })
})

describe('ilerleme yazısı', () => {
  it('dönem tipine göre yazar', () => {
    expect(progressLabel({ cadence: 'WEEKLY', target: 4, periodTotal: 2, periodDone: false })).toBe('bu hafta 2/4')
    expect(progressLabel({ cadence: 'DAILY', target: 3, periodTotal: 1, periodDone: false })).toBe('1/3 bugün')
    expect(progressLabel({ cadence: 'DAILY', target: 1, periodTotal: 1, periodDone: true })).toBe('bugün tamam')
    expect(progressLabel({ cadence: 'ONCE', target: 1, periodTotal: 0, periodDone: false })).toBe('tek sefer')
  })
})

describe('kutlama', () => {
  const r = { periodTotal: 3, target: 3, xpGained: 10, level: 6 }
  it('hedef tam dolunca büyük, seviye artınca levelUp', () => {
    expect(celebrationFor(r, 5)).toEqual({ big: true, levelUp: true })
    expect(celebrationFor({ ...r, periodTotal: 4 }, 6)).toEqual({ big: false, levelUp: false })
    expect(celebrationFor(r, null).levelUp).toBe(false)
  })
})

describe('dün kaçırılanlar', () => {
  it('ay başında bir önceki günü bulur', () => expect(dayBefore('2027-01-01')).toBe('2026-12-31'))
  it('sadece dün var olan ve yapılmayan günlük görevler', () => {
    const goal = (id: string, over: object = {}) => ({
      id, title: id, cadence: 'DAILY' as const, createdDate: '2026-12-01', doneDates: [] as string[], status: 'iyi', ...over,
    })
    const h: History = {
      to: '2026-12-16',
      goals: [
        goal('kacan'),
        goal('yapilan', { doneDates: ['2026-12-15'] }),
        goal('bugun-eklenen', { createdDate: '2026-12-16' }),
        goal('haftalik', { cadence: 'WEEKLY' }),
      ],
    }
    expect(missedYesterday(h).map((g) => g.id)).toEqual(['kacan'])
  })
})
