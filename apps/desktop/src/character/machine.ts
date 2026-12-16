// Şövalyenin davranış durum makinesi (saf, testli). Konum/fizik burada yok.
import { inRange } from './clock'
import { nextRandom } from './rng'

export type Mode =
  | 'patrol'
  | 'idle'
  | 'sharpen'
  | 'sleep'
  | 'lookAtCursor'
  | 'guard'
  | 'celebrate'
  | 'sad'
  | 'talk'
  | 'peek'
  | 'sit'
  | 'dragged'
  | 'falling'

export type BrainEvent =
  | { type: 'click' | 'interact' | 'dragStart' | 'dragEnd' | 'landed' | 'guardStart' | 'guardEnd' | 'streakBroken' | 'fall' | 'sit' }
  | { type: 'checkIn'; big?: boolean }
  | { type: 'message'; durationMs?: number }

export type Senses = {
  now: number // ms
  minute: number // yerel saat, gece yarısından dakika
  cursorDistance: number // piksel
  cursorApproachSpeed: number // imlecin yaklaşma hızı, piksel/sn
}

export type BrainConfig = { sleepStart: number; sleepEnd: number }

export type Brain = {
  mode: Mode
  until: number | null // süreli durumların bitişi
  lastInteraction: number
  lastSharpen: number
  wakeUntil: number
  shieldUntil: number
  guarding: boolean
  seed: number
}

export const DEFAULT_CONFIG: BrainConfig = { sleepStart: 23 * 60, sleepEnd: 7 * 60 }

export const TIMING = {
  wakeMs: 10_000,
  celebrateMs: 3_000,
  bigCelebrateMs: 6_000,
  sadMs: 5_000,
  talkMs: 8_000,
  sharpenAfterMs: 2 * 60_000,
  sharpenMs: 15_000,
  peekAfterMs: 10 * 60_000,
  peekMs: 25_000,
  sitMs: 25_000,
  shieldMs: 1_500,
}

export const NEAR_DISTANCE = 170
export const FAST_APPROACH = 900

export function initialBrain(now: number, seed = 1): Brain {
  return {
    mode: 'idle',
    until: now + 1000,
    lastInteraction: now,
    lastSharpen: now,
    wakeUntil: 0,
    shieldUntil: 0,
    guarding: false,
    seed,
  }
}

function timed(b: Brain, mode: Mode, now: number, ms: number): Brain {
  return { ...b, mode, until: now + ms }
}

function applyEvent(b: Brain, e: BrainEvent, now: number): Brain {
  const busy = b.mode === 'dragged' || b.mode === 'falling'
  switch (e.type) {
    case 'click':
    case 'interact': {
      const touched = { ...b, lastInteraction: now }
      if (b.mode === 'sleep') return { ...timed(touched, 'idle', now, TIMING.wakeMs), wakeUntil: now + TIMING.wakeMs }
      if (b.mode === 'peek') return timed(touched, 'idle', now, 2000)
      return touched
    }
    case 'dragStart':
      return { ...b, mode: 'dragged', until: null, lastInteraction: now, wakeUntil: now + TIMING.wakeMs }
    case 'dragEnd':
      return b.mode === 'dragged' ? { ...b, mode: 'falling', until: null, lastInteraction: now } : b
    case 'fall':
      return b.mode === 'dragged' ? b : { ...b, mode: 'falling', until: null }
    case 'landed':
      return b.mode === 'falling' ? timed(b, 'idle', now, 1500) : b
    case 'guardStart':
      return { ...b, guarding: true }
    case 'guardEnd':
      return { ...b, guarding: false }
    case 'sit':
      return busy || b.mode === 'sleep' ? b : timed(b, 'sit', now, TIMING.sitMs)
    case 'checkIn':
      if (busy) return b
      return timed({ ...b, lastInteraction: now }, 'celebrate', now, e.big ? TIMING.bigCelebrateMs : TIMING.celebrateMs)
    case 'streakBroken':
      return busy ? b : timed(b, 'sad', now, TIMING.sadMs)
    case 'message':
      return busy ? b : timed(b, 'talk', now, e.durationMs ?? TIMING.talkMs)
  }
}

// Serbest dolaşırken sıradaki davranış
function wander(b: Brain, now: number): Brain {
  const quiet = now - b.lastInteraction
  const first = nextRandom(b.seed)
  const second = nextRandom(first.seed)
  const next = { ...b, seed: second.seed }

  if (quiet >= TIMING.peekAfterMs && first.value < 0.25) return timed(next, 'peek', now, TIMING.peekMs)
  if (quiet >= TIMING.sharpenAfterMs && now - b.lastSharpen >= TIMING.sharpenAfterMs)
    return { ...timed(next, 'sharpen', now, TIMING.sharpenMs), lastSharpen: now }
  if (first.value < 0.65) return timed(next, 'patrol', now, 6000 + second.value * 8000)
  return timed(next, 'idle', now, 3000 + second.value * 4000)
}

export function step(brain: Brain, senses: Senses, events: BrainEvent[], config: BrainConfig): Brain {
  const { now, minute } = senses
  const b = events.reduce((acc, e) => applyEvent(acc, e, now), brain)

  // Elde taşınırken ya da düşerken başka hiçbir kural işlemez
  if (b.mode === 'dragged' || b.mode === 'falling') return b

  // Kutlama/üzülme/konuşma bitene kadar bozulmaz
  const playing = (b.mode === 'celebrate' || b.mode === 'sad' || b.mode === 'talk') && b.until !== null && now < b.until
  if (playing) return b

  if (inRange(minute, config.sleepStart, config.sleepEnd) && now >= b.wakeUntil) {
    return b.mode === 'sleep' ? b : { ...b, mode: 'sleep', until: null }
  }
  if (b.guarding) return b.mode === 'guard' ? b : { ...b, mode: 'guard', until: null }

  // Pencere kenarında otururken imleç onu kaldırmaz
  if (b.mode === 'sit' && b.until !== null && now < b.until) return b

  if (senses.cursorDistance <= NEAR_DISTANCE) {
    if (b.mode === 'peek') return b // saklambaç: yaklaşınca saklanır (hareket katmanı)
    const fast = senses.cursorApproachSpeed >= FAST_APPROACH
    return { ...b, mode: 'lookAtCursor', until: null, shieldUntil: fast ? now + TIMING.shieldMs : b.shieldUntil }
  }

  // Uyku/nöbet/bakış bittiyse (until = null) hemen yeni davranış seçilir
  return b.until === null || now >= b.until ? wander(b, now) : b
}
