// Küçük pixel konfeti; key değişince yeniden oynar
const COLORS = ['#ffd75e', '#b3262e', '#4aa3df', '#6abe30', '#ede4d3']

export function Confetti({ big }: { big: boolean }) {
  const count = big ? 36 : 16
  return (
    <div className="confetti">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2
        const radius = (big ? 120 : 70) + (i % 3) * 18
        const style = {
          background: COLORS[i % COLORS.length],
          '--dx': `${Math.round(Math.cos(angle) * radius)}px`,
          '--dy': `${Math.round(Math.sin(angle) * radius - 40)}px`,
          animationDelay: `${(i % 4) * 40}ms`,
        } as React.CSSProperties
        return <i key={i} style={style} />
      })}
    </div>
  )
}
