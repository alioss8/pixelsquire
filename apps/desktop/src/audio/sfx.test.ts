import { describe, expect, it } from 'vitest'
import { shouldPlay, SOUNDS } from './sfx'

describe('sesler', () => {
  it('sessiz modda, uykuda ve kapalıyken çalmaz', () => {
    expect(shouldPlay({ enabled: true, silent: false, sleeping: false })).toBe(true)
    expect(shouldPlay({ enabled: false, silent: false, sleeping: false })).toBe(false)
    expect(shouldPlay({ enabled: true, silent: true, sleeping: false })).toBe(false)
    expect(shouldPlay({ enabled: true, silent: false, sleeping: true })).toBe(false)
  })
  it('tüm sesler kısa ve pozitif frekanslı', () => {
    for (const notes of Object.values(SOUNDS))
      for (const n of notes) {
        expect(n.freq).toBeGreaterThan(0)
        expect(n.at + n.dur).toBeLessThan(2)
      }
  })
})
