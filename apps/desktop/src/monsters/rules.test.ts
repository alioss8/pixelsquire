import { describe, expect, it } from 'vitest'
import type { History } from '../quests/types'
import { monstersFrom, monsterX, strikeX } from './rules'

const goal = (id: string, status: string) => ({ id, title: id, cadence: 'DAILY' as const, createdDate: '', doneDates: [], status })

describe('monstersFrom', () => {
  const history: History = {
    to: '2026-12-16',
    goals: [goal('a', 'aksıyor'), goal('b', 'iyi'), goal('c', 'aksıyor'), goal('d', 'yetişir'), goal('e', 'aksıyor'), goal('f', 'aksıyor')],
  }
  it('sadece aksayanlar, en fazla 3', () => {
    expect(monstersFrom(history, []).map((m) => m.id)).toEqual(['a', 'c', 'e'])
  })
  it('bugün kesilen geri gelmez', () => {
    expect(monstersFrom(history, ['a']).map((m) => m.id)).toEqual(['c', 'e', 'f'])
  })
})

describe('canavar yerleşimi', () => {
  it('aralık ve vuruş mesafesi boyutla birlikte küçülür', () => {
    expect([monsterX(0, 1000, 1), monsterX(1, 1000, 1), strikeX(0, 1000, 1)]).toEqual([960, 896, 890])
    expect([monsterX(0, 1000, 0.5), monsterX(1, 1000, 0.5), strikeX(0, 1000, 0.5)]).toEqual([980, 948, 945])
  })
})
