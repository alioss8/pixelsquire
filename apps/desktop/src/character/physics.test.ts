import { describe, expect, it } from 'vitest'
import { createBody, launch, releaseVelocity, stepBody, type Body, type PhysicsEvent, type World } from './physics'

const world: World = { width: 1000, ground: 800, halfWidth: 50, height: 100, platforms: [] }

function simulate(start: Body, w: World = world) {
  let body = start
  const events: PhysicsEvent[] = []
  for (let t = 0; t < 5000; t += 16) {
    const r = stepBody(body, 16, w)
    body = r.body
    events.push(...r.events)
    if (r.events.includes('land')) break
  }
  return { body, events }
}

describe('düşme', () => {
  it('yerçekimiyle zemine iner ve durur', () => {
    const { body } = simulate({ ...createBody(500, 200), grounded: false })
    expect(body).toMatchObject({ y: 800, grounded: true, vx: 0, vy: 0 })
  })
  it('yüksekten düşünce 1–2 kez seker', () => {
    const { events } = simulate(launch(createBody(500, 150), 0, 0))
    const bounces = events.filter((e) => e === 'bounce').length
    expect(bounces).toBeGreaterThanOrEqual(1)
    expect(bounces).toBeLessThanOrEqual(2)
  })
  it('alçaktan bırakınca sekmez', () => {
    const { events } = simulate(launch(createBody(500, 780), 0, 0))
    expect(events).toEqual(['land'])
  })
})

describe('ekran sınırları', () => {
  it('kenara fırlatılınca geri seker, ekran dışına çıkmaz', () => {
    let body = launch(createBody(900, 300), 2000, 0)
    let hitWall = false
    for (let i = 0; i < 200; i++) {
      const r = stepBody(body, 16, world)
      body = r.body
      hitWall ||= r.events.includes('wall')
      expect(body.x).toBeGreaterThanOrEqual(50)
      expect(body.x).toBeLessThanOrEqual(950)
    }
    expect(hitWall).toBe(true)
  })
  it('tavandan yukarı çıkamaz', () => {
    let body = launch(createBody(500, 300), 0, -9999)
    for (let i = 0; i < 30; i++) {
      body = stepBody(body, 16, world).body
      expect(body.y).toBeGreaterThanOrEqual(100)
    }
  })
})

describe('platformlar', () => {
  const w: World = { ...world, platforms: [{ id: 'a', x1: 300, x2: 600, y: 500 }] }
  const on: Body = { ...createBody(450, 500), platformId: 'a' }
  it('yukarıdan inerken platforma konar', () => {
    const { body } = simulate(launch(createBody(450, 450), 0, 0), w)
    expect(body).toMatchObject({ y: 500, platformId: 'a', grounded: true })
  })
  it('alttan geçerken platforma takılmaz', () => {
    expect(stepBody(launch(createBody(450, 520), 0, -900), 16, w).body.grounded).toBe(false)
  })
  it('kenardan yürüyünce düşer', () => {
    const r = stepBody({ ...on, x: 599, vx: 200 }, 50, w)
    expect(r.events).toEqual(['fall'])
    expect(r.body.grounded).toBe(false)
  })
  it('platform kaybolursa düşer, taşınırsa birlikte gider', () => {
    expect(stepBody(on, 16, world).events).toEqual(['fall'])
    const moved = { ...w, platforms: [{ id: 'a', x1: 300, x2: 600, y: 420 }] }
    expect(stepBody(on, 16, moved).body.y).toBe(420)
  })
})

describe('bırakma hızı', () => {
  it('son örneklerden hesaplar', () => {
    const v = releaseVelocity([{ x: 0, y: 0, t: 0 }, { x: 100, y: -50, t: 950 }, { x: 150, y: -50, t: 1000 }], 1000)
    expect(v).toEqual({ vx: 1000, vy: 0 })
  })
  it('tek örnekte hız 0', () => {
    expect(releaseVelocity([{ x: 1, y: 1, t: 0 }], 10)).toEqual({ vx: 0, vy: 0 })
  })
})
