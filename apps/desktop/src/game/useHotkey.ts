// Genel kısayol (uygulama arkada olsa da çalışır)
import { register, unregister } from '@tauri-apps/plugin-global-shortcut'
import { useEffect, useRef } from 'react'
import { inTauri } from '../platform/bridge'

// Kayıt ve silme TEK sırada: efekt art arda çalışınca (StrictMode, ayar değişimi) birbirine girmesin
let queue: Promise<unknown> = Promise.resolve()

function enqueue(job: () => Promise<unknown>) {
  const next = queue.then(job)
  queue = next.catch(() => {})
  return next
}

export function useHotkey(shortcut: string, onPress: () => void, onFail: () => void) {
  const handlers = useRef({ onPress, onFail })
  useEffect(() => {
    handlers.current = { onPress, onFail }
  })

  useEffect(() => {
    if (!inTauri || !shortcut) return
    enqueue(async () => {
      await unregister(shortcut).catch(() => {})
      await register(shortcut, (e) => {
        if (e.state === 'Pressed') handlers.current.onPress()
      })
    }).catch((err) => {
      console.error(err)
      handlers.current.onFail()
    })
    return () => {
      void enqueue(() => unregister(shortcut)).catch(() => {})
    }
  }, [shortcut])
}
