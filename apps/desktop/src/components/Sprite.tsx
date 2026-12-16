import { forwardRef, type CSSProperties } from 'react'
import { FRAME_SIZE, SPRITES, type SpriteName } from '../character/sprites'

type Props = {
  name: SpriteName
  frame: number
  flip?: boolean
  scale?: number
  style?: CSSProperties
}

// Tek kare çizer; kare zamanlamasını çağıran taraf (oyun döngüsü) yapar.
export const Sprite = forwardRef<HTMLDivElement, Props>(function Sprite(
  { name, frame, flip = false, scale = 2, style },
  ref,
) {
  const sheet = SPRITES[name]
  const size = FRAME_SIZE * scale
  return (
    <div
      ref={ref}
      className="sprite"
      style={{
        width: size,
        height: size,
        backgroundImage: `url(/sprites/${sheet.file}.png)`,
        backgroundSize: `${sheet.frames * size}px ${size}px`,
        backgroundPosition: `-${frame * size}px 0`,
        transform: flip ? 'scaleX(-1)' : undefined,
        ...style,
      }}
    />
  )
})
