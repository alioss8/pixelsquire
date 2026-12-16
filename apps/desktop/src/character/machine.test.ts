import { describe, expect, it } from 'vitest'
import { inRange } from './clock'
import { DEFAULT_CONFIG, initialBrain, step, TIMING, type Brain, type BrainEvent, type Senses } from './machine'

const NOON = 12 * 60
const run = (b: Brain, now: number, events: BrainEvent[] = [], over: Partial<Senses> = {}) =>
  step(b, { now, minute: NOON, cursorDistance: 2000, cursorApproachSpeed: 0, ...over }, events, DEFAULT_CONFIG)

describe('uyku', () => {
  it('23:00–07:00 arası uyur, gündüz uyumaz', () => {
    expect(run(initialBrain(0), 10, [], { minute: 23 * 60 }).mode).toBe('sleep')
    expect(run(initialBrain(0), 10, [], { minute: 6 * 60 + 59 }).mode).toBe('sleep')
    expect(run(initialBrain(0), 10, [], { minute: 7 * 60 }).mode).not.toBe('sleep')
  })
  it('tıklanınca uyanır, 10 sn sonra yine uyur', () => {
    const night = { minute: 2 * 60 }
    const asleep = run(initialBrain(0), 0, [], night)
    const awake = run(asleep, 100, [{ type: 'click' }], night)
    expect(awake.mode).toBe('idle')
    expect(run(awake, 5000, [], night).mode).not.toBe('sleep')
    expect(run(awake, 100 + TIMING.wakeMs, [], night).mode).toBe('sleep')
  })
  it('gece yarısını aşan aralığı doğru hesaplar', () => {
    expect(inRange(0, 23 * 60, 7 * 60)).toBe(true)
    expect(inRange(12 * 60, 23 * 60, 7 * 60)).toBe(false)
    expect(inRange(600, 570, 780)).toBe(true)
    expect(inRange(600, 600, 600)).toBe(false)
  })
})

describe('gezinme', () => {
  it('aynı tohum aynı davranış dizisini üretir', () => {
    const seq = (seed: number) => {
      let b = initialBrain(0, seed)
      const out: string[] = []
      for (let t = 2000; t < 90_000; t += 2000) {
        b = run(b, t)
        out.push(b.mode)
      }
      return out
    }
    expect(seq(42)).toEqual(seq(42))
    expect(new Set(seq(42))).toEqual(new Set(['patrol', 'idle']))
  })
  it('süre dolmadan davranış değiştirmez', () => {
    const b = run(initialBrain(0), 2000)
    expect(run(b, 2100)).toBe(b)
  })
  it('2 dk etkileşim yoksa kılıç biler, sonra yine dolaşır', () => {
    const b = run(initialBrain(0, 5), TIMING.sharpenAfterMs + 1)
    expect(b.mode).toBe('sharpen')
    expect(run(b, b.until! + 1).mode).not.toBe('sharpen')
  })
  it('10 dk etkileşim yoksa ara sıra saklambaç oynar', () => {
    let b = initialBrain(0, 3)
    const modes = new Set<string>()
    for (let t = TIMING.peekAfterMs; t < TIMING.peekAfterMs + 600_000; t += 5000) {
      b = run(b, t)
      modes.add(b.mode)
    }
    expect(modes.has('peek')).toBe(true)
  })
  it('10 dk dolmadan saklambaç oynamaz', () => {
    let b = initialBrain(0, 3)
    for (let t = 2000; t < TIMING.peekAfterMs; t += 5000) {
      b = run(b, t)
      expect(b.mode).not.toBe('peek')
    }
  })
})

describe('imleç', () => {
  it('imleç yakınsa ona bakar, uzaklaşınca bırakır', () => {
    const b = run(initialBrain(0), 100, [], { cursorDistance: 100 })
    expect(b.mode).toBe('lookAtCursor')
    expect(run(b, 200).mode).not.toBe('lookAtCursor')
  })
  it('hızlı yaklaşırsa kalkan kaldırır, yavaşsa kaldırmaz', () => {
    const fast = run(initialBrain(0), 100, [], { cursorDistance: 100, cursorApproachSpeed: 2000 })
    expect(fast.shieldUntil).toBe(100 + TIMING.shieldMs)
    const slow = run(initialBrain(0), 100, [], { cursorDistance: 100, cursorApproachSpeed: 50 })
    expect(slow.shieldUntil).toBe(0)
  })
})

describe('olaylar', () => {
  it('check-in kutlatır; büyük kutlama daha uzun sürer', () => {
    expect(run(initialBrain(0), 0, [{ type: 'checkIn' }]).until).toBe(TIMING.celebrateMs)
    const big = run(initialBrain(0), 0, [{ type: 'checkIn', big: true }])
    expect(big.mode).toBe('celebrate')
    expect(big.until).toBe(TIMING.bigCelebrateMs)
  })
  it('seri bozulunca üzülür, mesaj gelince konuşur', () => {
    expect(run(initialBrain(0), 0, [{ type: 'streakBroken' }]).mode).toBe('sad')
    expect(run(initialBrain(0), 0, [{ type: 'message' }]).mode).toBe('talk')
  })
  it('nöbet başlayınca nöbette kalır, bitince çıkar', () => {
    const g = run(initialBrain(0), 0, [{ type: 'guardStart' }])
    expect(g.mode).toBe('guard')
    expect(run(g, 60_000, [], { cursorDistance: 10 }).mode).toBe('guard')
    expect(run(g, 61_000, [{ type: 'guardEnd' }]).mode).not.toBe('guard')
  })
  it('sürükle → bırak → düş → yere inince idle', () => {
    const d = run(initialBrain(0), 0, [{ type: 'dragStart' }])
    expect(d.mode).toBe('dragged')
    expect(run(d, 10, [{ type: 'checkIn' }]).mode).toBe('dragged')
    const f = run(d, 20, [{ type: 'dragEnd' }])
    expect(f.mode).toBe('falling')
    expect(run(f, 30, [], { minute: 0 }).mode).toBe('falling')
    expect(run(f, 40, [{ type: 'landed' }]).mode).toBe('idle')
  })
})
