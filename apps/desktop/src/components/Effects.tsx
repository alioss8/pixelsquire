// Sprite'ı olmayan animasyonlar için küçük pixel efektler
import type { Effect } from '../character/visuals'

function Shield() {
  return (
    <svg width="36" height="42" viewBox="0 0 12 14" shapeRendering="crispEdges">
      <path d="M0 0h12v8h-1v2h-2v2H7v2H5v-2H3v-2H1V8H0z" fill="#1a1020" />
      <path d="M1 1h10v7h-1v2H8v2H7v1H5v-1H4v-2H2V8H1z" fill="#c9d1dc" />
      <path d="M5 2h2v3h3v2H7v4H5V7H2V5h3z" fill="#b3262e" />
    </svg>
  )
}

export function Effects({ effect, flip }: { effect: Effect | null; flip: boolean }) {
  if (effect === 'zz')
    return (
      <div className="fx-zz">
        <span>Z</span>
        <span>z</span>
        <span>z</span>
      </div>
    )
  if (effect === 'shield')
    return (
      <div style={{ position: 'absolute', top: -58, left: flip ? -52 : 16 }}>
        <Shield />
      </div>
    )
  if (effect === 'sparks')
    return (
      <div className="fx-sparks" style={{ left: flip ? 34 : -40 }}>
        <i />
        <i />
        <i />
      </div>
    )
  return null
}
