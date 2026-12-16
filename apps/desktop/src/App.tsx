import { useEffect, useRef, useState } from 'react'
import { patrol, type Walker } from './character/patrol'
import { BODY, CENTER_X, FOOT_Y, frameAt, SCALE, SPRITES } from './character/sprites'
import { Sprite } from './components/Sprite'
import { setHitRects } from './platform/bridge'

const WALK_SPEED = 60 // piksel/sn
const FPS = 10

export default function App() {
  const knightRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ frame: 0, dir: 1 as 1 | -1 })

  useEffect(() => {
    let walker: Walker = { x: 100, dir: 1 }
    let last = performance.now()
    let lastRects = 0
    let raf = 0
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100)
      last = now
      const half = BODY.width / 2
      walker = patrol(walker, dt, WALK_SPEED, half, window.innerWidth - half)
      const ground = window.innerHeight
      const offsetX = walker.dir === 1 ? CENTER_X : 96 - CENTER_X
      if (knightRef.current) {
        knightRef.current.style.transform = `translate(${walker.x - offsetX * SCALE}px, ${ground - FOOT_Y * SCALE}px)`
      }
      const frame = frameAt(now, FPS, SPRITES.walking.frames)
      setView((v) => (v.frame === frame && v.dir === walker.dir ? v : { frame, dir: walker.dir }))
      if (now - lastRects > 50) {
        lastRects = now
        setHitRects([{ x: walker.x - half, y: ground - BODY.height, w: BODY.width, h: BODY.height }])
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div ref={knightRef} className="knight">
      <Sprite name="walking" frame={view.frame} flip={view.dir === -1} />
    </div>
  )
}
