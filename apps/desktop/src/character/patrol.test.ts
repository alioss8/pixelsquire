import { describe, expect, it } from 'vitest'
import { patrol } from './patrol'

describe('patrol', () => {
  it('hız kadar ilerler', () => {
    expect(patrol({ x: 100, dir: 1 }, 1000, 50, 0, 500)).toEqual({ x: 150, dir: 1 })
  })
  it('uçlarda döner', () => {
    expect(patrol({ x: 490, dir: 1 }, 1000, 50, 0, 500)).toEqual({ x: 500, dir: -1 })
    expect(patrol({ x: 10, dir: -1 }, 1000, 50, 0, 500)).toEqual({ x: 0, dir: 1 })
  })
})
