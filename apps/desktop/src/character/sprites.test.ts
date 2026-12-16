import { describe, expect, it } from 'vitest'
import { frameAt, SPRITES } from './sprites'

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
