// Oyun döngüsü: saf makine + fizik + hareketi her karede birleştirir, React sadece çizer.
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { playSound, shouldPlay, type SoundName } from '../audio/sfx'
import { minuteOfDay } from '../character/clock'
import { initialBrain, NEAR_DISTANCE, step, type Brain, type BrainEvent, type Mode } from '../character/machine'
import { steer } from '../character/motion'
import { createBody, launch, releaseVelocity, stepBody, type Platform, type Sample } from '../character/physics'
import { chooseClimb, climbPlan, platformsFrom, type WinRect } from '../character/platforms'
import { frameAt, metricsFor, snap, SPRITES, type SpriteName } from '../character/sprites'
import { visualFor, type Effect } from '../character/visuals'
import { onCursor, setChaos, setDragLock, setHitRects, subscribe, type Rect } from '../platform/bridge'
import type { Settings } from '../settings'
import { SLEEP_CARD } from './layout'

export type View = {
  mode: Mode
  sprite: SpriteName
  frame: number
  flip: boolean
  effect: Effect | null
  inBed: boolean
}

const FRAME_MS = 33 // ~30 fps yeter; boşta CPU'yu düşük tutar
const DRAG_THRESHOLD = 4

// Ayar değişince bir sonraki karede yeni boyut geçerli olur
const metrics = (settings: Settings) => metricsFor(settings.size, window.devicePixelRatio)

export function useGame(settings: Settings, onClick: () => void) {
  const anchorRef = useRef<HTMLDivElement>(null)
  const spinRef = useRef<HTMLDivElement>(null)
  // Balon, panel, giriş kutusu: şövalyenin üstünde, ekran içinde tutulur
  const floatRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>({ mode: 'idle', sprite: 'idle', frame: 0, flip: false, effect: null, inBed: false })

  const settingsRef = useRef(settings)
  const onClickRef = useRef(onClick)
  useEffect(() => {
    settingsRef.current = settings
    onClickRef.current = onClick
  })

  const world = useRef({
    brain: null as Brain | null,
    body: createBody(120, window.innerHeight),
    dir: 1 as 1 | -1,
    events: [] as BrainEvent[],
    cursor: { x: -9999, y: -9999, t: 0, distance: 9999, speed: 0 },
    drag: null as null | { dx: number; dy: number; startX: number; startY: number; moved: boolean; samples: Sample[] },
    platforms: [] as Platform[],
    target: null as number | null, // koşulacak x; varınca onArrive
    onArrive: null as null | (() => void),
    hold: false, // panel açıkken yerinde dur
    angle: 0,
    windows: [] as WinRect[],
    active: null as null | { id: string; since: number },
    lastClimb: 0,
    lastChoice: 0,
    sitOnLanding: false,
  })

  // Çılgın mod: görünür pencereler Rust'tan gelir
  useEffect(() => {
    setChaos(settings.chaos)
    if (!settings.chaos) world.current.windows = []
  }, [settings.chaos])

  useEffect(
    () =>
      subscribe<WinRect[]>('windows', (list) => {
        const w = world.current
        w.windows = settingsRef.current.chaos ? list : []
        const active = list.find((x) => x.active)
        if (!active) w.active = null
        else if (w.active?.id !== active.id) w.active = { id: active.id, since: Date.now() }
      }),
    [],
  )

  const send = useCallback((event: BrainEvent) => {
    world.current.events.push(event)
  }, [])

  // Panel/giriş kutusu açıkken yerinde dursun
  const setHold = useCallback((hold: boolean) => {
    world.current.hold = hold
  }, [])

  // Hedef x'e koş; varınca onArrive. from verilirse oradan (ekran dışı olabilir) başlar.
  const walkTo = useCallback((x: number, onArrive: () => void, from?: number, face?: 1 | -1) => {
    const w = world.current
    if (from !== undefined && !w.drag) w.body = createBody(from, window.innerHeight)
    w.target = x
    w.onArrive = face
      ? () => {
          w.dir = face // varınca hedefe dönsün
          onArrive()
        }
      : onArrive
  }, [])

  const sound = useCallback((name: SoundName) => {
    const sleeping = world.current.brain?.mode === 'sleep'
    if (shouldPlay({ enabled: settingsRef.current.soundEnabled, silent: settingsRef.current.silent, sleeping })) playSound(name)
  }, [])

  useEffect(
    () =>
      onCursor(({ x, y }) => {
        const w = world.current
        const now = performance.now()
        const distance = Math.hypot(x - w.body.x, y - (w.body.y - metrics(settingsRef.current).body.height / 2))
        const dt = Math.max((now - w.cursor.t) / 1000, 0.016)
        w.cursor = { x, y, t: now, distance, speed: (w.cursor.distance - distance) / dt }
      }),
    [],
  )

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let lastRects = 0
    let lastKey = ''

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (now - last < FRAME_MS) return
      const dt = Math.min(now - last, 100)
      last = now
      const w = world.current
      const width = window.innerWidth
      const ground = window.innerHeight
      const { body: BODY, k } = metrics(settingsRef.current)
      const half = BODY.width / 2
      const wallNow = Date.now()
      w.brain ??= initialBrain(wallNow, wallNow & 0xffff)

      w.platforms = platformsFrom(w.windows, { width, ground }, BODY.height, BODY.width)

      // Ara sıra bir pencereye tırman
      const free = w.brain.mode === 'patrol' || w.brain.mode === 'idle'
      if (free && w.body.grounded && !w.hold && w.target === null && wallNow - w.lastChoice > 10_000) {
        w.lastChoice = wallNow
        const choice = chooseClimb({ now: wallNow, activeSince: w.active?.since ?? null, lastClimb: w.lastClimb, random: Math.random() })
        const above = w.platforms.filter((p) => p.y < w.body.y - 20)
        const platform =
          choice === 'sit' ? above.find((p) => p.id === w.active?.id) : above[Math.floor(Math.random() * above.length)]
        const plan = choice && platform ? climbPlan(w.body, platform, half) : null
        if (plan) {
          w.lastClimb = wallNow
          w.target = plan.x
          w.onArrive = () => {
            w.body = { ...launch(w.body, 0, plan.vy), bounces: 2 } // konunca sekmesin
            w.events.push({ type: 'fall' })
            sound('jump')
            if (choice === 'sit') w.sitOnLanding = true
          }
        }
      }

      const events = w.events.splice(0)
      w.brain = step(
        w.brain,
        {
          now: wallNow,
          minute: minuteOfDay(new Date()),
          cursorDistance: w.cursor.distance,
          cursorApproachSpeed: now - w.cursor.t > 150 ? 0 : w.cursor.speed,
        },
        events,
        settingsRef.current,
      )
      const mode = w.brain.mode

      let moving = false
      let inBed = false
      if (!w.drag?.moved) {
        if (w.body.grounded) {
          const s = steer({
            mode,
            x: w.body.x,
            dir: w.dir,
            minX: half,
            maxX: width - half,
            width,
            cursorX: w.cursor.x,
            sleepX: width - SLEEP_CARD.width + SLEEP_CARD.bedX,
            cursorNear: w.cursor.distance <= NEAR_DISTANCE,
            halfWidth: half,
            target: w.target,
            dtMs: dt,
          })
          w.dir = s.dir
          w.body.vx = w.hold && mode !== 'sleep' && w.target === null ? 0 : s.vx
          moving = w.body.vx !== 0
          inBed = mode === 'sleep' && s.arrived
          if (s.arrived && w.target !== null && mode !== 'sleep' && mode !== 'peek') {
            w.target = null
            const done = w.onArrive
            w.onArrive = null
            done?.()
          }
        }
        const r = stepBody(w.body, dt, { width, ground, halfWidth: half, height: BODY.height, platforms: w.platforms })
        w.body = r.body
        for (const e of r.events) {
          if (e === 'bounce' || e === 'land') sound('thud')
          if (e === 'land') {
            w.events.push({ type: 'landed' })
            if (w.sitOnLanding && w.body.platformId !== null) w.events.push({ type: 'sit' })
            w.sitOnLanding = false
          }
          if (e === 'fall') w.events.push({ type: 'fall' })
        }
      }

      const visual = visualFor(mode, moving, wallNow < w.brain.shieldUntil)
      w.angle = visual.spin && !w.body.grounded ? w.angle + (dt / 1000) * (w.body.vx >= 0 ? 360 : -360) : 0

      const lift = inBed ? SLEEP_CARD.lift : 0
      if (anchorRef.current)
        anchorRef.current.style.transform = `translate(${snap(w.body.x, window.devicePixelRatio)}px, ${snap(w.body.y - lift + (visual.offsetY ?? 0) * k, window.devicePixelRatio)}px)`
      if (spinRef.current) spinRef.current.style.transform = w.angle ? `rotate(${w.angle}deg)` : ''

      const float = floatRef.current
      if (float) {
        const fx = Math.min(Math.max(w.body.x - float.offsetWidth / 2, 8), width - float.offsetWidth - 8)
        const fy = Math.max(w.body.y - lift - BODY.height - 12 - float.offsetHeight, 8)
        float.style.transform = `translate(${Math.round(fx)}px, ${Math.round(fy)}px)`
      }

      const next: View = {
        mode,
        sprite: visual.sprite,
        frame: frameAt(now, visual.fps, SPRITES[visual.sprite].frames),
        flip: w.dir === -1,
        effect: visual.effect,
        inBed,
      }
      const key = Object.values(next).join('|')
      if (key !== lastKey) {
        lastKey = key
        setView(next)
      }

      if (now - lastRects > 60) {
        lastRects = now
        const rects: Rect[] = Array.from(document.querySelectorAll('[data-hit]'), (el) => {
          const r = el.getBoundingClientRect()
          return { x: r.left, y: r.top, w: r.width, h: r.height }
        })
        setHitRects(rects)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [sound])

  const onPointerDown = useCallback((e: ReactPointerEvent) => {
    if (e.button !== 0) return
    const w = world.current
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragLock(true)
    w.drag = { dx: w.body.x - e.clientX, dy: w.body.y - e.clientY, startX: e.clientX, startY: e.clientY, moved: false, samples: [] }
  }, [])

  const onPointerMove = useCallback(
    (e: ReactPointerEvent) => {
      const w = world.current
      const d = w.drag
      if (!d) return
      if (!d.moved) {
        if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD) return
        d.moved = true
        send({ type: 'dragStart' })
      }
      d.samples.push({ x: e.clientX, y: e.clientY, t: performance.now() })
      if (d.samples.length > 20) d.samples.shift()
      const { body: BODY } = metrics(settingsRef.current)
      const half = BODY.width / 2
      w.body = {
        ...w.body,
        x: Math.min(Math.max(e.clientX + d.dx, half), window.innerWidth - half),
        y: Math.min(Math.max(e.clientY + d.dy, BODY.height), window.innerHeight),
        grounded: false,
        platformId: null,
        vx: 0,
        vy: 0,
      }
    },
    [send],
  )

  const onPointerUp = useCallback(() => {
    const w = world.current
    const d = w.drag
    if (!d) return
    w.drag = null
    setDragLock(false)
    if (d.moved) {
      const v = releaseVelocity(d.samples, performance.now())
      w.body = launch(w.body, v.vx, v.vy)
      send({ type: 'dragEnd' })
      sound('drop')
    } else {
      send({ type: 'click' })
      onClickRef.current()
    }
  }, [send, sound])

  return {
    anchorRef,
    spinRef,
    floatRef,
    view,
    setHold,
    walkTo,
    send,
    sound,
    pointer: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  }
}
