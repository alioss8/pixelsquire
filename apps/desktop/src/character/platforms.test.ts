import { describe, expect, it } from 'vitest'
import { createBody, launch, stepBody } from './physics'
import { metricsFor } from './sprites'
import { chooseClimb, climbPlan, platformsFrom, type WinRect } from './platforms'

const screen = { width: 1920, ground: 1040 }
const win = (id: string, x: number, y: number, w: number, h: number): WinRect => ({ id, x, y, w, h, active: false })
const { body: large } = metricsFor('large', 1)
const { body: small } = metricsFor('small', 1)
const of = (...w: WinRect[]) => platformsFrom(w, screen, large.height, large.width)

describe('platformsFrom', () => {
  it('pencerenin üst kenarını platform yapar, ekrana kırpar', () => {
    expect(of(win('a', -50, 300, 500, 400))).toEqual([{ id: 'a', x1: 0, x2: 450, y: 300 }])
  })
  it('büyütülmüş ve zemine yapışık pencereler platform değil', () => {
    expect(of(win('max', 0, 0, 1920, 1040), win('dip', 0, 1020, 500, 100))).toEqual([])
  })
  it('üstteki pencerenin örttüğü kısmı çıkarır (ikiye böler)', () => {
    const list = of(win('top', 400, 200, 200, 400), win('under', 100, 300, 800, 400))
    expect(list.filter((p) => p.id === 'under')).toEqual([
      { id: 'under', x1: 100, x2: 400, y: 300 },
      { id: 'under', x1: 600, x2: 900, y: 300 },
    ])
  })
  it('üstteki pencere o yüksekliğe değmiyorsa örtmez; alttaki üsttekini etkilemez', () => {
    const list = of(win('top', 400, 500, 200, 100), win('under', 100, 300, 800, 400))
    expect(list.map((p) => [p.id, p.x1, p.x2])).toEqual([['top', 400, 600], ['under', 100, 900]])
  })
  it('büyütülmüş pencere arkasındakileri tamamen gizler; dar parçalar atılır', () => {
    expect(of(win('max', 0, 0, 1920, 1040), win('b', 100, 300, 500, 300))).toEqual([])
    expect(of(win('top', 150, 200, 800, 400), win('b', 100, 300, 500, 300)).map((p) => p.id)).toEqual(['top'])
  })
})

describe('boyut', () => {
  it('küçük şövalye daha dar ve daha yüksekteki kenarlarda da yürür', () => {
    const windows = [win('dar', 100, 300, 60, 200), win('tepe', 500, 60, 400, 200)]
    expect(platformsFrom(windows, screen, large.height, large.width)).toEqual([])
    expect(platformsFrom(windows, screen, small.height, small.width).map((p) => p.id)).toEqual(['dar', 'tepe'])
  })
})

describe('tırmanma', () => {
  const p = { id: 'p', x1: 500, x2: 900, y: 400 }
  it('sıçrayınca platforma konar', () => {
    const plan = climbPlan({ x: 100, y: 1040 }, p, 48)!
    expect(plan.x).toBe(548)
    let body = { ...launch(createBody(plan.x, 1040), 0, plan.vy), bounces: 2 }
    for (let i = 0; i < 200 && !body.grounded; i++)
      body = stepBody(body, 16, { width: 1920, ground: 1040, halfWidth: 48, height: 100, platforms: [p] }).body
    expect(body).toMatchObject({ platformId: 'p', y: 400 })
  })
  it('aşağıdaki platforma sıçramaz', () => expect(climbPlan({ x: 1, y: 300 }, p, 48)).toBeNull())
  it('30 sn aynı pencerede çalışınca bazen oturmaya gelir', () => {
    const base = { now: 200_000, activeSince: 100_000, lastClimb: 0, random: 0.1 }
    expect(chooseClimb(base)).toBe('sit')
    expect(chooseClimb({ ...base, activeSince: 190_000 })).toBeNull()
    expect(chooseClimb({ ...base, lastClimb: 150_000 })).toBeNull()
    expect(chooseClimb({ ...base, activeSince: null, random: 0.9 })).toBe('explore')
  })
})
