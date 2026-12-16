// Kodla çizilmiş özgün 16×16 pixel balçık (büyük boyutta 3× ölçek)
import { MONSTER_SIZE } from '../monsters/rules'

const ROWS = [
  '................',
  '................',
  '................',
  '................',
  '......####......',
  '....##gggg##....',
  '...#gGGgggggg#..',
  '..#gGggggggggg#.',
  '..#ggwkgggwkgg#.',
  '.#gggkkgggkkggg#',
  '.#gggggggggggdg#',
  '.#ggggkkkkgggdg#',
  '#gggggggggggddg#',
  '#dggggggggggddd#',
  '#ddddddddddddd#.',
  '.##############.',
]
const COLORS: Record<string, string> = { '#': '#1a1020', g: '#6abe30', G: '#b8f27a', d: '#3f7f2a', w: '#ffffff', k: '#111111' }

export function Slime() {
  return (
    <svg width="100%" height="100%" viewBox="0 0 16 16" shapeRendering="crispEdges">
      {ROWS.flatMap((row, y) =>
        [...row].map((c, x) => (COLORS[c] ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={COLORS[c]} /> : null)),
      )}
    </svg>
  )
}

export function MonsterSprite({ title, x, k, dying }: { title: string; x: number; k: number; dying: boolean }) {
  const size = MONSTER_SIZE * k
  return (
    <div data-hit={dying ? undefined : true} className={dying ? 'monster dying' : 'monster'} style={{ left: x - size / 2, width: size, height: size, '--k': k } as React.CSSProperties}>
      <span className="monster-name">{title}</span>
      {dying ? (
        Array.from({ length: 12 }, (_, i) => (
          <i key={i} style={{ '--dx': `${Math.cos(i / 1.9) * 44 * k}px`, '--dy': `${(Math.sin(i / 1.9) * 44 - 16) * k}px` } as React.CSSProperties} />
        ))
      ) : (
        <Slime />
      )}
    </div>
  )
}
