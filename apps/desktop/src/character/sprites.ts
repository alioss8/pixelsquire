// Sprite sayfaları: yatay şerit, kare 96×96. Kaynak: apps/web/public/sprites.
export const FRAME_SIZE = 96
export const SCALE = 2

export const SPRITES = {
  idle: { file: 'idle', frames: 9 },
  walking: { file: 'walking', frames: 8 },
  happy: { file: 'happy', frames: 9 },
  sad: { file: 'sad', frames: 9 },
  talking: { file: 'talking', frames: 9 },
} as const

export type SpriteName = keyof typeof SPRITES

// Karenin içinde şövalyenin yeri (piksel ölçümünden): ayaklar y=71'de, gövde merkezi x=46'da.
export const FOOT_Y = 71
export const CENTER_X = 46

// Şövalyenin gövde kutusu (ekran pikseli): tıklama ve çarpışma için
export const BODY = { width: 48 * SCALE, height: 50 * SCALE } as const

// Zamana göre kare numarası (saf)
export function frameAt(timeMs: number, fps: number, frames: number) {
  if (fps <= 0 || frames <= 0) return 0
  return Math.floor((timeMs / 1000) * fps) % frames
}
