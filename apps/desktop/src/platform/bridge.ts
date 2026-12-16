// Tauri ile konuşan ince katman. Tarayıcıda (vite dev, Tauri yok) zararsız yedekler çalışır.
import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'

export const inTauri = isTauri()

export type Rect = { x: number; y: number; w: number; h: number }
export type Point = { x: number; y: number }

// Tıklanabilir bölgeler: imleç bunların dışındayken pencere tıklamaları arkaya geçirir
export function setHitRects(rects: Rect[]) {
  if (inTauri) void invoke('set_hit_rects', { rects })
}

// Sürükleme sürerken pencere tıklanabilir kalsın
export function setDragLock(locked: boolean) {
  if (inTauri) void invoke('set_drag_lock', { locked })
}

export function setAuthMenu(loggedIn: boolean) {
  if (inTauri) void invoke('set_auth_menu', { loggedIn })
}

// Panel/giriş kutusu açılınca klavye bizde olsun (dışarı tıklanınca "blur" ile kapanır)
export function focusWindow() {
  if (inTauri) void getCurrentWindow().setFocus()
}

// Çılgın mod açıkken Rust pencere listesini "windows" olayıyla gönderir
export function setChaos(enabled: boolean) {
  if (inTauri) void invoke('set_chaos', { enabled })
}

export function onCursor(handler: (p: Point) => void): () => void {
  if (!inTauri) {
    const move = (e: MouseEvent) => handler({ x: e.clientX, y: e.clientY })
    window.addEventListener('mousemove', move)
    return () => window.removeEventListener('mousemove', move)
  }
  return subscribe<Point>('cursor', handler)
}

export function subscribe<T>(event: string, handler: (payload: T) => void): () => void {
  if (!inTauri) return () => {}
  let stop: (() => void) | null = null
  let cancelled = false
  void listen<T>(event, (e) => handler(e.payload)).then((un) => {
    if (cancelled) un()
    else stop = un
  })
  return () => {
    cancelled = true
    stop?.()
  }
}
