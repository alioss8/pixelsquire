// Parşömen: şövalyenin elindeki küçük rulo ve kale sahneli rapor kartı
export function HeldScroll({ flip }: { flip: boolean }) {
  return (
    <svg
      className="held-scroll"
      style={{ left: flip ? -48 : 22 }}
      width="30"
      height="36"
      viewBox="0 0 10 12"
      shapeRendering="crispEdges"
    >
      <path d="M0 0h10v3H9v6h1v3H0V9h1V3H0z" fill="#1a1020" />
      <path d="M1 1h8v1H1zM2 3h6v6H2zM1 10h8v1H1z" fill="#e8d3a0" />
      <path d="M3 4h4v1H3zM3 6h4v1H3z" fill="#8a6a3a" />
      <path d="M4 8h2v2H4z" fill="#b3262e" />
    </svg>
  )
}

export function ScrollCard({ text, error, onRetry, onClose }: { text: string | null; error: boolean; onRetry: () => void; onClose: () => void }) {
  return (
    <div data-hit className="scroll-card">
      <div className="parchment">
        <h2>Haftanın raporu</h2>
        {error ? (
          <p>
            Parşömen açılmadı, kral. <button onClick={onRetry}>Tekrar dene</button>
          </p>
        ) : (
          <p className="scroll-text">{text ?? 'Mühür kırılıyor…'}</p>
        )}
        <button onClick={onClose}>Kapat</button>
      </div>
    </div>
  )
}
