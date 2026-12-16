import { useState } from 'react'

export function QuickInput({ busy, onSubmit, onClose }: { busy: boolean; onSubmit: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState('')
  return (
    <form
      data-hit
      className="quick"
      onSubmit={(e) => {
        e.preventDefault()
        if (text.trim() && !busy) onSubmit(text.trim())
      }}
    >
      <input
        autoFocus
        value={text}
        maxLength={280}
        disabled={busy}
        placeholder={busy ? 'Düşünüyorum…' : 'antrenman yaptım, 30 şınav'}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
        }}
      />
    </form>
  )
}
