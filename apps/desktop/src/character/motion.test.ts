import { describe, expect, it } from 'vitest'
import { steer, WALK_SPEED, type SteerInput } from './motion'

const base: SteerInput = {
  mode: 'patrol', x: 500, dir: 1, minX: 50, maxX: 950, width: 1000, cursorX: 0, sleepX: 800, cursorNear: false, halfWidth: 48,
}

describe('steer', () => {
  it('devriyede uçta döner', () => {
    expect(steer(base).vx).toBe(WALK_SPEED)
    expect(steer({ ...base, x: 950 }).dir).toBe(-1)
    expect(steer({ ...base, x: 50, dir: -1 }).dir).toBe(1)
  })
  it('uykuda yatağa yürür ve varınca durur', () => {
    expect(steer({ ...base, mode: 'sleep' }).vx).toBeGreaterThan(0)
    expect(steer({ ...base, mode: 'sleep', x: 800 })).toMatchObject({ vx: 0, arrived: true })
  })
  it('yavaş karede hedefi aşmadan durur (yön değişmez)', () => {
    expect(steer({ ...base, mode: 'idle', target: 530, dtMs: 100 })).toMatchObject({ arrived: true, dir: 1 })
  })
  it('saklanırken gövde boyuna göre dışarı çıkar: küçük şövalye de tamamen görünmez olur', () => {
    for (const halfWidth of [24, 48]) {
      let x = 1000
      for (let i = 0; i < 100; i++) x += steer({ ...base, mode: 'peek', x, cursorNear: true, halfWidth }).vx * 0.01
      expect(x - halfWidth).toBeGreaterThan(base.width)
    }
  })
  it('imlece döner', () => {
    expect(steer({ ...base, mode: 'lookAtCursor' }).dir).toBe(-1)
  })
  it('saklambaçta imleç yaklaşınca ekran dışına kaçar, sonra geri döner', () => {
    expect(steer({ ...base, mode: 'peek', x: 1000 })).toMatchObject({ arrived: true, dir: -1 })
    expect(steer({ ...base, mode: 'peek', x: 1000, cursorNear: true }).vx).toBeGreaterThan(0)
    expect(steer({ ...base, mode: 'idle', x: 1070 }).vx).toBeLessThan(0)
  })
})
