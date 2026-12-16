// Fizik (saf, testli). x = gövde merkezi, y = ayakların yüksekliği (ekran pikseli, aşağı doğru artar).

export type Platform = { id: string; x1: number; x2: number; y: number }

export type Body = {
  x: number
  y: number
  vx: number
  vy: number
  grounded: boolean
  platformId: string | null // null: zemin
  bounces: number
}

export type World = {
  width: number
  ground: number
  halfWidth: number
  height: number // gövde yüksekliği
  platforms: Platform[]
}

export type PhysicsEvent = 'bounce' | 'land' | 'wall' | 'fall'

export const GRAVITY = 2200
export const MAX_SPEED = 2600
const BOUNCE_MIN_SPEED = 450
const MAX_BOUNCES = 2
const RESTITUTION = 0.4

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max)

export function createBody(x: number, y: number): Body {
  return { x, y, vx: 0, vy: 0, grounded: true, platformId: null, bounces: 0 }
}

const under = (p: Platform, x: number) => x >= p.x1 && x <= p.x2

export function stepBody(body: Body, dtMs: number, world: World): { body: Body; events: PhysicsEvent[] } {
  const dt = Math.min(dtMs, 50) / 1000
  const events: PhysicsEvent[] = []
  const minX = world.halfWidth
  const maxX = Math.max(minX, world.width - world.halfWidth)
  const b = { ...body }

  if (b.grounded) {
    b.x += b.vx * dt // yürürken kenar sınırı yok: saklambaçta ekran dışına çıkabilir
    if (b.platformId === null) {
      b.y = world.ground
      return { body: b, events }
    }
    const support = world.platforms.find((p) => p.id === b.platformId && under(p, b.x))
    if (support) {
      b.y = support.y // pencere taşındıysa onunla birlikte
    } else {
      // platform gitti/küçüldü ya da kenardan yürüyüp düştü
      b.grounded = false
      b.platformId = null
      b.bounces = MAX_BOUNCES
      events.push('fall')
    }
    return { body: b, events }
  }

  const prevY = b.y
  b.vy = Math.min(b.vy + GRAVITY * dt, MAX_SPEED)
  b.x += b.vx * dt
  b.y += b.vy * dt

  if (b.x < minX || b.x > maxX) {
    b.x = clamp(b.x, minX, maxX)
    b.vx = -b.vx * 0.6
    events.push('wall')
  }
  if (b.y < world.height) {
    b.y = world.height
    b.vy = Math.max(b.vy, 0)
  }

  if (b.vy >= 0) {
    // Tek yönlü platformlar: sadece yukarıdan inerken tutar; en üsttekine konar
    const landing = world.platforms
      .filter((p) => prevY <= p.y && b.y >= p.y && under(p, b.x))
      .sort((a, c) => a.y - c.y)[0]
    const floor = landing ? landing.y : b.y >= world.ground ? world.ground : null
    if (floor !== null) {
      b.y = floor
      if (b.vy > BOUNCE_MIN_SPEED && b.bounces < MAX_BOUNCES) {
        b.vy = -b.vy * RESTITUTION
        b.vx *= 0.6
        b.bounces += 1
        events.push('bounce')
      } else {
        b.vx = 0
        b.vy = 0
        b.grounded = true
        b.platformId = landing?.id ?? null
        b.bounces = 0
        events.push('land')
      }
    }
  }
  return { body: b, events }
}

export function launch(body: Body, vx: number, vy: number): Body {
  return {
    ...body,
    vx: clamp(vx, -MAX_SPEED, MAX_SPEED),
    vy: clamp(vy, -MAX_SPEED, MAX_SPEED),
    grounded: false,
    platformId: null,
    bounces: 0,
  }
}

export type Sample = { x: number; y: number; t: number }

// Bırakma anındaki hız: son ~100 ms'deki imleç hareketinden
export function releaseVelocity(samples: Sample[], now: number) {
  const recent = samples.filter((s) => now - s.t <= 100)
  if (recent.length < 2) return { vx: 0, vy: 0 }
  const a = recent[0]
  const z = recent[recent.length - 1]
  const dt = (z.t - a.t) / 1000
  if (dt <= 0) return { vx: 0, vy: 0 }
  return { vx: (z.x - a.x) / dt, vy: (z.y - a.y) / dt }
}
