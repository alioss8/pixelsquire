// Davranış durumu → yürüme hızı ve yön (saf).
import type { Mode } from './machine'

export type Steer = { vx: number; dir: 1 | -1; arrived: boolean }

export const WALK_SPEED = 60
export const HURRY_SPEED = 140
export const RUN_SPEED = 320

export type SteerInput = {
  mode: Mode
  x: number
  dir: 1 | -1
  minX: number
  maxX: number
  width: number
  cursorX: number
  sleepX: number
  cursorNear: boolean
  halfWidth: number // gövdenin yarısı: saklanırken ne kadar dışarı kaçacağı
  target?: number | null // zorunlu hedef (canavar, tırmanma noktası, parşömen)
  dtMs?: number // bu karenin süresi: yavaş karede hedefi aşıp geri dönmesin
}

function toward(x: number, target: number, speed: number, dir: 1 | -1, dtMs: number): Steer {
  const d = target - x
  if (Math.abs(d) <= Math.max(4, (speed * Math.max(dtMs, 50)) / 1000)) return { vx: 0, dir, arrived: true }
  const nd = d > 0 ? 1 : -1
  return { vx: nd * speed, dir: nd, arrived: false }
}

export function steer(i: SteerInput): Steer {
  const dt = i.dtMs ?? 50
  if (i.mode === 'sleep') return toward(i.x, i.sleepX, HURRY_SPEED, i.dir, dt)
  if (i.mode === 'peek') {
    // Yakın kenardan yarısı dışarıda kafa uzatır; imleç gelince saklanır
    const left = i.x < i.width / 2
    const out = i.cursorNear ? i.halfWidth + 22 : 0 // 22: "vardım" toleransından (16 px) büyük olmalı
    const s = toward(i.x, left ? -out : i.width + out, i.cursorNear ? RUN_SPEED : HURRY_SPEED, i.dir, dt)
    return s.arrived ? { ...s, dir: left ? 1 : -1 } : s
  }
  if (i.target != null) return toward(i.x, i.target, RUN_SPEED, i.dir, dt)
  // Saklambaçtan dönerken ekrana geri yürü
  if (i.x < i.minX - 4) return toward(i.x, i.minX, HURRY_SPEED, i.dir, dt)
  if (i.x > i.maxX + 4) return toward(i.x, i.maxX, HURRY_SPEED, i.dir, dt)
  if (i.mode === 'patrol') {
    let dir = i.dir
    if (i.x >= i.maxX) dir = -1
    else if (i.x <= i.minX) dir = 1
    return { vx: dir * WALK_SPEED, dir, arrived: false }
  }
  if (i.mode === 'lookAtCursor') return { vx: 0, dir: i.cursorX >= i.x ? 1 : -1, arrived: false }
  return { vx: 0, dir: i.dir, arrived: false }
}
