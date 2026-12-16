// Pencere listesi → yürünebilir kenar parçaları (saf, testli).
import { GRAVITY, type Platform } from './physics'

// Liste z-sırasıyla gelir: ilk pencere en üstte
export type WinRect = { id: string; x: number; y: number; w: number; h: number; active: boolean }

type Span = [number, number]

function subtract(spans: Span[], from: number, to: number): Span[] {
  return spans.flatMap(([a, b]): Span[] => {
    if (to <= a || from >= b) return [[a, b]]
    const out: Span[] = []
    if (from > a) out.push([a, from])
    if (to < b) out.push([to, b])
    return out
  })
}

export function platformsFrom(
  windows: WinRect[],
  screen: { width: number; ground: number },
  bodyHeight: number,
  minWidth: number,
): Platform[] {
  return windows.flatMap((win, i) => {
    // Üstünde şövalyeye yer yoksa (büyütülmüş pencere) ya da zemine yapışıksa platform değil
    if (win.y < bodyHeight || win.y > screen.ground - 40) return []
    let spans: Span[] = [[Math.max(0, win.x), Math.min(screen.width, win.x + win.w)]]
    // Üstteki pencerelerin örttüğü kısım sayılmaz
    for (const above of windows.slice(0, i)) {
      if (above.y <= win.y && above.y + above.h >= win.y) spans = subtract(spans, above.x, above.x + above.w)
    }
    return spans.filter(([a, b]) => b - a >= minWidth).map(([x1, x2]) => ({ id: win.id, x1, x2, y: win.y }))
  })
}

// Platformun altındaki kalkış noktası ve dikey sıçrama hızı
export function climbPlan(from: { x: number; y: number }, p: Platform, halfWidth: number) {
  const x = Math.min(Math.max(from.x, p.x1 + halfWidth), p.x2 - halfWidth)
  const rise = from.y - p.y
  return rise <= 0 ? null : { x, vy: -Math.sqrt(2 * GRAVITY * (rise + 40)) }
}

export const SIT_AFTER_MS = 30_000
const SIT_COOLDOWN_MS = 90_000
const EXPLORE_COOLDOWN_MS = 60_000

// Tırmanalım mı? sit: aynı pencerede uzun süredir çalışılıyor; explore: canı istedi
export function chooseClimb(i: { now: number; activeSince: number | null; lastClimb: number; random: number }) {
  const rested = i.now - i.lastClimb
  if (i.activeSince !== null && i.now - i.activeSince >= SIT_AFTER_MS && rested >= SIT_COOLDOWN_MS && i.random < 0.35)
    return 'sit'
  if (rested >= EXPLORE_COOLDOWN_MS && i.random > 0.8) return 'explore'
  return null
}
