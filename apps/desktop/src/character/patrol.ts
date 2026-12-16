// Zeminde devriye: uca gelince geri döner (saf).
export type Walker = { x: number; dir: 1 | -1 }

export function patrol(w: Walker, dtMs: number, speed: number, minX: number, maxX: number): Walker {
  let x = w.x + w.dir * speed * (dtMs / 1000)
  let dir = w.dir
  if (x >= maxX) {
    x = maxX
    dir = -1
  } else if (x <= minX) {
    x = minX
    dir = 1
  }
  return { x, dir }
}
