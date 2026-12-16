import { useCallback, useEffect, useState } from 'react'
import { BODY, CENTER_X, FOOT_Y, FRAME_SIZE, SCALE } from './character/sprites'
import { Confetti } from './components/Confetti'
import { Effects } from './components/Effects'
import { QuestPanel } from './components/QuestPanel'
import { SleepCard } from './components/SleepCard'
import { Sprite } from './components/Sprite'
import { useBubble } from './game/useBubble'
import { useGame } from './game/useGame'
import { useQuests, type Celebration } from './game/useQuests'
import { useSession } from './game/useSession'
import { useStreakCheck } from './game/useStreakCheck'
import { focusWindow, subscribe } from './platform/bridge'
import { ARMOR_FILTER, armorTier, hasStreakFire } from './quests/rules'
import { loadSettings, saveSettings } from './settings'

export default function App() {
  const [settings, setSettings] = useState(loadSettings)
  const [panelOpen, setPanelOpen] = useState(false)
  const [confetti, setConfetti] = useState<{ id: number; big: boolean } | null>(null)
  const bubble = useBubble()
  const { say } = bubble
  const { api, loggedIn, login, logout } = useSession(settings.apiBase, say)

  const onClick = useCallback(() => {
    if (loggedIn) setPanelOpen((open) => !open)
    else if (loggedIn === false) say('Önce giriş yapalım, kral! (tepsi menüsü → Giriş yap)')
  }, [loggedIn, say])
  const { anchorRef, spinRef, floatRef, view, setHold, pointer, send, sound } = useGame(settings, onClick)

  const celebrate = useCallback(
    (c: Celebration) => {
      const big = c.big || c.levelUp
      send({ type: 'checkIn', big })
      setConfetti({ id: Date.now(), big })
      sound(c.levelUp ? 'levelup' : c.big ? 'goal' : 'checkin')
      if (c.levelUp) say(`Seviye ${c.level}! Güçleniyoruz, kral!`)
      else if (c.big) say('Hedef doldu!')
    },
    [say, send, sound],
  )
  const quests = useQuests(api, loggedIn, celebrate, say)

  useStreakCheck(api, loggedIn, settings, (title) => {
    send({ type: 'streakBroken' })
    sound('sad')
    say(`Dün "${title}" kaldı. Olur öyle, bugün yeniden başlarız.`)
  })

  const showPanel = panelOpen && loggedIn === true
  const { refresh } = quests

  useEffect(() => {
    setHold(showPanel)
    if (!showPanel) return
    focusWindow()
    void refresh()
    const close = () => setPanelOpen(false)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('blur', close) // panel dışına (başka pencereye) tıklandı
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('blur', close)
      window.removeEventListener('keydown', key)
    }
  }, [showPanel, setHold, refresh])

  // Balon çıkınca şövalye "konuşur" (kutlama/üzülme sırasında ayrıca bozmaz)
  useEffect(() => {
    if (bubble.text && view.mode !== 'celebrate' && view.mode !== 'sad') send({ type: 'message' })
    // view.mode bilerek bağımlılık değil: sadece yeni balonda tetiklenir
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const filter = quests.summary ? ARMOR_FILTER[armorTier(quests.summary.level)] : 'none'
  const onFire = quests.goals ? hasStreakFire(quests.goals) : false

  return (
    <>
      {view.mode === 'sleep' && <SleepCard />}
      <div ref={anchorRef} className="knight">
        <div className={onFire ? 'streak-fire' : undefined}>
          <div ref={spinRef} className="spin">
            <Sprite
              name={view.sprite}
              frame={view.frame}
              flip={view.flip}
              style={{ left: -(view.flip ? FRAME_SIZE - CENTER_X : CENTER_X) * SCALE, top: -FOOT_Y * SCALE, filter }}
            />
          </div>
        </div>
        <Effects effect={view.effect} flip={view.flip} />
        {confetti && <Confetti key={confetti.id} big={confetti.big} />}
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
        {showPanel && (
          <QuestPanel
            goals={quests.goals}
            summary={quests.summary}
            busy={quests.busy}
            onCheckin={(id, note) => void quests.checkin(id, note)}
            onUndo={(id) => void quests.undo(id)}
            onClose={() => setPanelOpen(false)}
          />
        )}
      </div>
    </>
  )
}
