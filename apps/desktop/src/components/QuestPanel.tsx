import { useRef, useState } from 'react'
import { inRange, minuteOfDay } from '../character/clock'
import { armorTier, progressLabel } from '../quests/rules'
import type { Goal, Summary } from '../quests/types'

type Props = {
  goals: Goal[] | null
  summary: Summary | null
  busy: boolean
  onCheckin: (goalId: string, note: string) => void
  onUndo: (goalId: string) => void
  onClose: () => void
}

const LONG_PRESS_MS = 550

function Row({ goal, busy, onCheckin, onUndo }: { goal: Goal; busy: boolean; onCheckin: () => void; onUndo: () => void }) {
  const press = useRef<number | undefined>(undefined)
  const long = useRef(false)
  const cancel = () => window.clearTimeout(press.current)
  return (
    <li>
      <button
        className={goal.periodDone ? 'row done' : 'row'}
        disabled={busy}
        title="Tıkla: check-in · Sağ tık / basılı tut: geri al"
        onPointerDown={(e) => {
          if (e.button !== 0) return
          long.current = false
          press.current = window.setTimeout(() => {
            long.current = true
            onUndo()
          }, LONG_PRESS_MS)
        }}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onClick={() => {
          if (!long.current) onCheckin()
        }}
        onContextMenu={(e) => {
          e.preventDefault()
          cancel()
          if (!long.current) onUndo()
        }}
      >
        <span className="row-title">
          {goal.periodDone ? '✔ ' : '▢ '}
          {goal.title}
        </span>
        <span className="row-meta">
          {progressLabel(goal)}
          {goal.streak > 0 && ` · 🔥${goal.streak}`}
        </span>
      </button>
    </li>
  )
}

export function QuestPanel({ goals, summary, busy, onCheckin, onUndo, onClose }: Props) {
  const [note, setNote] = useState('')
  const night = inRange(minuteOfDay(new Date()), 21 * 60, 6 * 60)
  return (
    <div data-hit className={night ? 'panel night' : 'panel'} onContextMenu={(e) => e.preventDefault()}>
      <div className="panel-shade">
        <header>
          <strong>Görev panosu</strong>
          <button className="close" onClick={onClose} aria-label="Kapat">
            ✕
          </button>
        </header>
        {summary && (
          <div className="xp">
            <span>
              Sv {summary.level} · {armorTier(summary.level)} zırh
            </span>
            <div className="xp-bar">
              <i style={{ width: `${(100 * summary.xpIntoLevel) / summary.xpForNextLevel}%` }} />
            </div>
            <span>
              {summary.xpIntoLevel}/{summary.xpForNextLevel}
            </span>
          </div>
        )}
        {!goals ? (
          <p className="empty">Yükleniyor…</p>
        ) : goals.length === 0 ? (
          <p className="empty">Görev yok. Web'den ya da hızlı yazmayla ekle.</p>
        ) : (
          <ul>
            {goals.map((g) => (
              <Row
                key={g.id}
                goal={g}
                busy={busy}
                onCheckin={() => {
                  onCheckin(g.id, note)
                  setNote('')
                }}
                onUndo={() => onUndo(g.id)}
              />
            ))}
          </ul>
        )}
        <input value={note} maxLength={280} placeholder="Not (opsiyonel), sonra göreve tıkla" onChange={(e) => setNote(e.target.value)} />
      </div>
    </div>
  )
}
