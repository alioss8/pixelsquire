// Genel kısayol (uygulama arkada olsa da çalışır)
import { register, unregister } from '@tauri-apps/plugin-global-shortcut'
import { useEffect, useRef } from 'react'
import { inTauri } from '../platform/bridge'

export function useHotkey(shortcut: string, onPress: () => void, onFail: () => void) {
  const handlers = useRef({ onPress, onFail })
  useEffect(() => {
    handlers.current = { onPress, onFail }
  })

  useEffect(() => {
    if (!inTauri || !shortcut) return
    // Kayıt/silme sırayla: eski kayıt silinmeden yenisi yapılmasın
    const ready = unregister(shortcut)
      .catch(() => {})
      .then(() =>
        register(shortcut, (e) => {
          if (e.state === 'Pressed') handlers.current.onPress()
        }),
      )
      .catch((err) => {
        console.error(err)
        handlers.current.onFail()
      })
    return () => {
      void ready.then(() => unregister(shortcut)).catch(() => {})
    }
  }, [shortcut])
}
