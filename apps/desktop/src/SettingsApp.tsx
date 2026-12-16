// Ayarlar penceresi (tepsiden açılır). Her değişiklik hemen kaydedilir ve şövalyeye bildirilir.
import { emit } from '@tauri-apps/api/event'
import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart'
import { useEffect, useState } from 'react'
import { normalizeApiBase } from './auth/flow'
import { inTauri } from './platform/bridge'
import { loadSettings, saveSettings, type Settings } from './settings'

const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

function TimeRange({ start, end, onChange }: { start: number; end: number; onChange: (start: number, end: number) => void }) {
  return (
    <span>
      <input type="time" value={toTime(start)} onChange={(e) => e.target.value && onChange(toMinutes(e.target.value), end)} />
      {' – '}
      <input type="time" value={toTime(end)} onChange={(e) => e.target.value && onChange(start, toMinutes(e.target.value))} />
    </span>
  )
}

export default function SettingsApp() {
  const [s, setS] = useState(loadSettings)
  const [api, setApi] = useState(s.apiBase)
  const [hotkey, setHotkey] = useState(s.hotkey)
  const [autostart, setAutostart] = useState(false)

  useEffect(() => {
    if (inTauri) void isEnabled().then(setAutostart)
  }, [])

  const update = (patch: Partial<Settings>) => {
    setS(saveSettings(patch))
    if (inTauri) void emit('settings-changed')
  }
  const apiOk = normalizeApiBase(api)

  return (
    <main className="settings">
      <h1>PixelSquire ayarları</h1>

      <label>
        API adresi
        <input value={api} onChange={(e) => setApi(e.target.value)} onBlur={() => apiOk && update({ apiBase: apiOk })} />
        {!apiOk && <small>pixelsquire*.vercel.app ya da localhost olmalı</small>}
      </label>

      <fieldset>
        <legend>Nöbet blokları</legend>
        {s.guardBlocks.map((b, i) => (
          <div key={i} className="line">
            <TimeRange
              start={b.start}
              end={b.end}
              onChange={(start, end) => update({ guardBlocks: s.guardBlocks.map((x, j) => (j === i ? { start, end } : x)) })}
            />
            <button onClick={() => update({ guardBlocks: s.guardBlocks.filter((_, j) => j !== i) })}>Sil</button>
          </div>
        ))}
        <button onClick={() => update({ guardBlocks: [...s.guardBlocks, { start: 14 * 60, end: 16 * 60 }] })}>Blok ekle</button>
        <label className="check">
          <input type="checkbox" checked={s.guardWeekdaysOnly} onChange={(e) => update({ guardWeekdaysOnly: e.target.checked })} />
          Sadece hafta içi
        </label>
      </fieldset>

      <label>
        Uyku saatleri
        <TimeRange start={s.sleepStart} end={s.sleepEnd} onChange={(sleepStart, sleepEnd) => update({ sleepStart, sleepEnd })} />
      </label>

      <label>
        Boyut
        <select value={s.size} onChange={(e) => update({ size: e.target.value as Settings['size'] })}>
          <option value="small">Küçük</option>
          <option value="medium">Orta</option>
          <option value="large">Büyük</option>
        </select>
      </label>

      <label>
        Mesaj sıklığı
        <select value={s.messagesPerHour} onChange={(e) => update({ messagesPerHour: Number(e.target.value) })}>
          <option value={0}>Kapalı</option>
          <option value={1}>Saatte 1</option>
          <option value={2}>Saatte 2</option>
        </select>
      </label>

      <label>
        Hızlı yazma kısayolu
        <input value={hotkey} onChange={(e) => setHotkey(e.target.value)} onBlur={() => hotkey.trim() && update({ hotkey: hotkey.trim() })} />
      </label>

      <label className="check">
        <input
          type="checkbox"
          checked={autostart}
          onChange={async (e) => {
            const on = e.target.checked
            await (on ? enable() : disable())
            setAutostart(await isEnabled())
          }}
        />
        Windows ile başlat
      </label>
      <label className="check">
        <input type="checkbox" checked={s.chaos} onChange={(e) => update({ chaos: e.target.checked })} />
        Çılgın mod (pencere tırmanışı ve görev canavarları)
      </label>
      <label className="check">
        <input type="checkbox" checked={s.silent} onChange={(e) => update({ silent: e.target.checked })} />
        Sessiz mod (ses ve kendiliğinden mesaj yok)
      </label>
      <label className="check">
        <input type="checkbox" checked={s.soundEnabled} onChange={(e) => update({ soundEnabled: e.target.checked })} />
        Sesler
      </label>
    </main>
  )
}
