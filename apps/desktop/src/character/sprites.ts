// Sprite sayfaları: yatay şerit, kare 96×96. Kaynak: apps/web/public/sprites.
export const FRAME_SIZE = 96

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

export type KnightSize = 'small' | 'medium' | 'large'

// Büyük = özgün tasarım (sprite pikseli 2 CSS pikseli); diğerleri onun oranı
const SIZE_FACTOR: Record<KnightSize, number> = { small: 0.6, medium: 0.8, large: 1 }

// Boyuta bağlı her ölçü buradan çıkar (saf). dpr = ekran ölçeklemesi (devicePixelRatio).
// Keskinlik için sprite pikseli, ekran (fiziksel) pikselinin en yakın yarım katına oturur.
export function metricsFor(size: KnightSize, dpr: number) {
  const scale = Math.max(1, Math.round(2 * SIZE_FACTOR[size] * dpr * 2) / 2) / dpr
  return {
    scale, // sprite pikseli → CSS pikseli
    k: scale / 2, // özgün tasarıma göre oran: efektler ve canavarlar bununla küçülür
    body: { width: 48 * scale, height: 50 * scale }, // gövde kutusu: tıklama ve çarpışma
  }
}

// CSS pikselini tam ekran pikseline oturtur (yarım pikselde çizim bulanmasın)
export const snap = (v: number, dpr: number) => Math.round(v * dpr) / dpr

// Zamana göre kare numarası (saf)
export function frameAt(timeMs: number, fps: number, frames: number) {
  if (fps <= 0 || frames <= 0) return 0
  return Math.floor((timeMs / 1000) * fps) % frames
}
