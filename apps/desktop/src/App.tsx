import { useCallback, useEffect, useRef, useState } from 'react'
import { CENTER_X, FOOT_Y, FRAME_SIZE, metricsFor, snap } from './character/sprites'
import { Confetti } from './components/Confetti'
import { Effects } from './components/Effects'
import { MonsterSprite } from './components/Monster'
import { QuestPanel } from './components/QuestPanel'
import { QuickInput } from './components/QuickInput'
import { HeldScroll, ScrollCard } from './components/Scroll'
import { SleepCard } from './components/SleepCard'
import { Sprite } from './components/Sprite'
import { useBubble } from './game/useBubble'
import { useGame } from './game/useGame'
import { useHotkey } from './game/useHotkey'
import { useMonsters } from './game/useMonsters'
import { monsterX } from './monsters/rules'
import { useQuests, type Celebration } from './game/useQuests'
import { useSchedule } from './game/useSchedule'
import { useScroll } from './game/useScroll'
import { useSession } from './game/useSession'
import { useStreakCheck } from './game/useStreakCheck'
import { focusWindow, subscribe } from './platform/bridge'
import { ARMOR_FILTER, armorTier, hasStreakFire } from './quests/rules'
import { loadSettings, saveSettings } from './settings'
import { reactionFor, type IntentResponse } from './talk/rules'

export default function App() {
  const [settings, setSettings] = useState(loadSettings)
  const [panelOpen, setPanelOpen] = useState(false)
  const [confetti, setConfetti] = useState<{ id: number; big: boolean } | null>(null)
  const bubble = useBubble()
  const { say, dismiss: dismissBubble } = bubble
  const { api, loggedIn, login, logout } = useSession(settings.apiBase, say)

  // Parşömen beklerken tıklama panoyu değil parşömeni açar
  const openScrollRef = useRef<(() => boolean) | null>(null)
  const onClick = useCallback(() => {
    if (openScrollRef.current?.()) return
    if (loggedIn) setPanelOpen((open) => !open)
    else if (loggedIn === false) say('Önce giriş yapalım, kral! (tepsi menüsü → Giriş yap)')
  }, [loggedIn, say])
  const { anchorRef, spinRef, floatRef, view, setHold, walkTo, pointer, send, sound } = useGame(settings, onClick)

  const [slash, setSlash] = useState(0)
  const { monsters, attack } = useMonsters({
    api,
    enabled: settings.chaos && loggedIn === true,
    walkTo,
    size: settings.size,
    onSlash: () => {
      send({ type: 'checkIn' })
      setSlash(Date.now())
      sound('slash')
    },
  })

  const celebrate = useCallback(
    (c: Celebration) => {
      const big = c.big || c.levelUp
      send({ type: 'checkIn', big })
      setConfetti({ id: Date.now(), big })
      sound(c.levelUp ? 'levelup' : c.big ? 'goal' : 'checkin')
      if (c.levelUp) say(`Seviye ${c.level}! Güçleniyoruz, kral!`)
      else if (c.big) say('Hedef doldu!')
      if (attack({ id: c.goalId })) setPanelOpen(false) // canavarın üstüne koşacak
    },
    [say, send, sound, attack],
  )
  const quests = useQuests(api, loggedIn, celebrate, say)

  useStreakCheck(api, loggedIn, settings, (title) => {
    send({ type: 'streakBroken' })
    sound('sad')
    say(`Dün "${title}" kaldı. Olur öyle, bugün yeniden başlarız.`)
  })

  useSchedule({ api, loggedIn, settings, send, say })

  const scroll = useScroll(api, loggedIn, settings, () => {
    walkTo(
      window.innerWidth * 0.55,
      () => {
        sound('blip')
        say('Haftanın raporu hazır', 60_000)
      },
      window.innerWidth + metricsFor(settings.size, window.devicePixelRatio).body.width,
    )
  })
  const { open: openScroll } = scroll
  const scrollKind = scroll.state.kind
  useEffect(() => {
    openScrollRef.current =
      scrollKind === 'waiting'
        ? () => {
            dismissBubble()
            sound('scroll')
            void openScroll()
            return true
          }
        : null
  }, [scrollKind, openScroll, sound, dismissBubble])

  const [quickOpen, setQuickOpen] = useState(false)
  const [thinking, setThinking] = useState(false)
  useHotkey(
    settings.hotkey,
    () => {
      if (!loggedIn) return say('Önce giriş yapalım, kral!')
      send({ type: 'interact' })
      setPanelOpen(false)
      setQuickOpen(true)
      focusWindow()
    },
    () => say(`${settings.hotkey} kısayolunu alamadım; ayarlardan değiştir.`),
  )

  const { refresh: reload } = quests
  const submitQuick = useCallback(
    async (text: string) => {
      setThinking(true)
      try {
        const reaction = reactionFor(await api.request<IntentResponse>('/api/v1/intent', { method: 'POST', body: { text } }))
        say(reaction.text)
        if (reaction.celebrate) {
          send({ type: 'checkIn', big: reaction.celebrate.big })
          setConfetti({ id: Date.now(), big: reaction.celebrate.big })
          sound(reaction.celebrate.big ? 'goal' : 'checkin')
          attack({ title: reaction.celebrate.goalTitle })
        }
        if (reaction.changed) await reload()
      } catch (err) {
        console.error(err)
        say('Sunucuya ulaşamadım, kral.')
      } finally {
        setThinking(false)
        setQuickOpen(false)
      }
    },
    [api, say, send, sound, reload, attack],
  )

  const showQuick = quickOpen && loggedIn === true
  const showPanel = panelOpen && loggedIn === true && !showQuick
  const { refresh } = quests

  useEffect(() => {
    setHold(showPanel || showQuick)
    if (!showPanel && !showQuick) return
    focusWindow()
    if (showPanel) void refresh()
    const close = () => {
      setPanelOpen(false)
      setQuickOpen(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('blur', close) // panel dışına (başka pencereye) tıklandı
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('blur', close)
      window.removeEventListener('keydown', key)
    }
  }, [showPanel, showQuick, setHold, refresh])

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

  // Ayarlar penceresinde yapılan değişiklikler
  useEffect(() => subscribe('settings-changed', () => setSettings(loadSettings())), [])

  const dpr = window.devicePixelRatio
  const { scale, k, body } = metricsFor(settings.size, dpr)
  const filter = quests.summary ? ARMOR_FILTER[armorTier(quests.summary.level)] : 'none'
  const onFire = quests.goals ? hasStreakFire(quests.goals) : false

  return (
    <>
      {view.mode === 'sleep' && <SleepCard />}
      {view.mode !== 'sleep' &&
        monsters.map((m, i) => (
          <MonsterSprite key={m.id} title={m.title} dying={m.dying} x={monsterX(i, window.innerWidth, k)} k={k} />
        ))}
      <div ref={anchorRef} className="knight">
        <div className={onFire ? 'streak-fire' : undefined}>
          <div ref={spinRef} className="spin" style={{ transformOrigin: `0 ${-24 * scale}px` }}>
            <Sprite
              name={view.sprite}
              frame={view.frame}
              flip={view.flip}
              scale={scale}
              style={{
                left: -snap((view.flip ? FRAME_SIZE - CENTER_X : CENTER_X) * scale, dpr),
                top: -snap(FOOT_Y * scale, dpr),
                filter,
              }}
            />
          </div>
        </div>
        {/* Efektler özgün boyuta göre çizili: ayaklar (0,0) merkezli tek ölçekle küçülür */}
        <div className="gear" style={{ transform: `scale(${k})` }}>
          <Effects effect={view.effect} flip={view.flip} />
          {scroll.state.kind === 'waiting' && <HeldScroll flip={view.flip} />}
          {slash > 0 && <div key={slash} className={view.flip ? 'slash flip' : 'slash'} />}
          {confetti && <Confetti key={confetti.id} big={confetti.big} />}
        </div>
        <div
          data-hit
          className="hitbox"
          style={{ left: -body.width / 2, top: -body.height, width: body.width, height: body.height }}
          {...pointer}
        />
      </div>
      <div ref={floatRef} className="float">
        {bubble.text && (
          <div data-hit className="bubble" onClick={bubble.dismiss}>
            {bubble.text}
          </div>
        )}
        {showQuick && <QuickInput busy={thinking} onSubmit={(t) => void submitQuick(t)} onClose={() => setQuickOpen(false)} />}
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
      {scroll.state.kind === 'open' && (
        <ScrollCard
          text={scroll.state.text}
          error={scroll.state.error}
          onRetry={() => void scroll.open()}
          onClose={scroll.close}
        />
      )}
    </>
  )
}
