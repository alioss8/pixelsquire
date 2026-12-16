import { useCallback, useEffect, useState } from 'react'
import { BODY, CENTER_X, FOOT_Y, FRAME_SIZE, SCALE } from './character/sprites'
import { Effects } from './components/Effects'
import { SleepCard } from './components/SleepCard'
import { Sprite } from './components/Sprite'
import { useBubble } from './game/useBubble'
import { useGame } from './game/useGame'
import { useSession } from './game/useSession'
import { subscribe } from './platform/bridge'
import { loadSettings, saveSettings } from './settings'

export default function App() {
  const [settings, setSettings] = useState(loadSettings)
  const bubble = useBubble()
  const { say } = bubble
  const session = useSession(settings.apiBase, say)
  const { loggedIn, login, logout } = session

  const onClick = useCallback(() => {
    if (loggedIn === false) say('Önce giriş yapalım, kral! (tepsi menüsü → Giriş yap)')
  }, [loggedIn, say])
  const { anchorRef, spinRef, floatRef, view, pointer, send } = useGame(settings, onClick)

  useEffect(() => {
    if (bubble.text) send({ type: 'message' })
  }, [bubble.text, send])

  useEffect(
    () =>
      subscribe<string>('tray', (id) => {
        if (id === 'sound') setSettings(saveSettings({ soundEnabled: !loadSettings().soundEnabled }))
        if (id === 'login') void login()
        if (id === 'logout') void logout()
      }),
    [login, logout],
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
      <div ref={floatRef} className="float">
        {bubble.text && (
          <div data-hit className="bubble" onClick={bubble.dismiss}>
            {bubble.text}
          </div>
        )}
      </div>
    </>
  )
}
