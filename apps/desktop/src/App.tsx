import { useCallback, useEffect, useState } from 'react'
import { BODY, CENTER_X, FOOT_Y, FRAME_SIZE, SCALE } from './character/sprites'
import { Effects } from './components/Effects'
import { SleepCard } from './components/SleepCard'
import { Sprite } from './components/Sprite'
import { useGame } from './game/useGame'
import { subscribe } from './platform/bridge'
import { loadSettings, saveSettings } from './settings'

export default function App() {
  const [settings, setSettings] = useState(loadSettings)
  const onClick = useCallback(() => {}, [])
  const { anchorRef, spinRef, view, pointer } = useGame(settings, onClick)

  useEffect(
    () =>
      subscribe<string>('tray', (id) => {
        if (id === 'sound') setSettings(saveSettings({ soundEnabled: !loadSettings().soundEnabled }))
      }),
    [],
  )

  return (
    <>
      {view.mode === 'sleep' && <SleepCard />}
      <div ref={anchorRef} className="knight">
        <div ref={spinRef} className="spin">
          <Sprite
            name={view.sprite}
            frame={view.frame}
            flip={view.flip}
            style={{ left: -(view.flip ? FRAME_SIZE - CENTER_X : CENTER_X) * SCALE, top: -FOOT_Y * SCALE }}
          />
        </div>
        <Effects effect={view.effect} flip={view.flip} />
        <div
          data-hit
          className="hitbox"
          style={{ left: -BODY.width / 2, top: -BODY.height, width: BODY.width, height: BODY.height }}
          {...pointer}
        />
      </div>
    </>
  )
}
