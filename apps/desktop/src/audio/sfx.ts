// 8-bit sesler: dosya yok, Web Audio ile sentez (kendi küçük sentezleyicimiz).

export type Note = {
  at: number // sn
  dur: number // sn
  freq: number
  to?: number // kayma hedefi
  wave?: OscillatorType
  gain?: number
}

const sq = (at: number, freq: number, dur: number, to?: number): Note => ({ at, freq, dur, to, wave: 'square' })
const tri = (at: number, freq: number, dur: number, to?: number): Note => ({ at, freq, dur, to, wave: 'triangle' })
const saw = (freq: number, to: number, dur: number, gain: number): Note => ({ at: 0, freq, to, dur, gain, wave: 'sawtooth' })
const arp = (notes: number[], step: number, dur: number): Note[] => notes.map((f, i) => sq(i * step, f, dur))

export const SOUNDS = {
  jump: [sq(0, 220, 0.14, 660)],
  drop: [tri(0, 700, 0.22, 200)],
  thud: [tri(0, 140, 0.12, 50), saw(90, 60, 0.07, 0.6)],
  slash: [saw(1400, 200, 0.12, 0.5)],
  checkin: arp([523, 659, 784], 0.08, 0.1),
  goal: arp([523, 659, 784, 1047, 784, 1047], 0.09, 0.11),
  levelup: [...arp([392, 523, 659, 784], 0.1, 0.1), sq(0.42, 1047, 0.35)],
  blip: [sq(0, 880, 0.05), sq(0.07, 1175, 0.05)],
  sad: [tri(0, 440, 0.2), tri(0.22, 370, 0.2), tri(0.44, 294, 0.4, 260)],
  scroll: [tri(0, 300, 0.3, 900), sq(0.32, 784, 0.1), sq(0.44, 1047, 0.2)],
} satisfies Record<string, Note[]>

export type SoundName = keyof typeof SOUNDS

export const MASTER_GAIN = 0.06 // varsayılan ses kısık

export type SoundState = { enabled: boolean; silent: boolean; sleeping: boolean }

export const shouldPlay = (s: SoundState) => s.enabled && !s.silent && !s.sleeping

let ctx: AudioContext | null = null

export function playSound(name: SoundName) {
  if (typeof AudioContext === 'undefined') return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  const start = ctx.currentTime + 0.01
  for (const note of SOUNDS[name]) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const t = start + note.at
    osc.type = note.wave ?? 'square'
    osc.frequency.setValueAtTime(note.freq, t)
    if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, t + note.dur)
    gain.gain.setValueAtTime(MASTER_GAIN * (note.gain ?? 1), t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + note.dur)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + note.dur)
  }
}
