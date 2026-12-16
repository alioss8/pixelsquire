// Eksik animasyonların taklitleri TEK yerde. Gerçek sprite gelince sadece bu dosya değişir.
import type { Mode } from './machine'
import type { SpriteName } from './sprites'

export type Effect = 'zz' | 'shield' | 'sparks'

export type Visual = { sprite: SpriteName; fps: number; effect: Effect | null; spin: boolean; offsetY?: number }

const v = (sprite: SpriteName, fps: number, effect: Effect | null = null, spin = false): Visual => ({
  sprite,
  fps,
  effect,
  spin,
})

export function visualFor(mode: Mode, moving: boolean, shield: boolean): Visual {
  if (moving) return v('walking', 10)
  switch (mode) {
    case 'sleep':
      return v('idle', 2, 'zz')
    case 'sit':
      return { ...v('idle', 3), offsetY: 16 } // bacaklar kenarın arkasında: oturmuş gibi
    case 'sharpen':
      return v('idle', 6, 'sparks')
    case 'guard':
      return v('idle', 4, 'shield')
    case 'lookAtCursor':
      return v('idle', 8, shield ? 'shield' : null)
    case 'celebrate':
      return v('happy', 10)
    case 'sad':
      return v('sad', 7)
    case 'talk':
      return v('talking', 9)
    case 'falling':
      return v('idle', 4, null, true)
    case 'dragged':
      return v('idle', 12)
    default:
      return v('idle', 8)
  }
}
