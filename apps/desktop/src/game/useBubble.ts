import { useCallback, useEffect, useRef, useState } from 'react'

export const BUBBLE_MS = 8000

export function useBubble() {
  const [text, setText] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const say = useCallback((next: string, ms = BUBBLE_MS) => {
    window.clearTimeout(timer.current)
    setText(next)
    timer.current = window.setTimeout(() => setText(null), ms)
  }, [])

  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current)
    setText(null)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return { text, say, dismiss }
}
