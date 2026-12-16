import { SLEEP_CARD } from '../game/layout'

export function SleepCard() {
  return (
    <div className="sleep-card" style={{ width: SLEEP_CARD.width, height: SLEEP_CARD.height }}>
      <div className="fire-glow" />
    </div>
  )
}
