// Görev canavarları (saf, testli): aksayan her görev için bir balçık, en fazla 3.
import type { History } from '../quests/types'

export const MAX_MONSTERS = 3

export type Monster = { id: string; title: string }

// slain: bugün kesilenler (check-in sonrası durum hâlâ "aksıyor" olabilir, geri gelmesin)
export function monstersFrom(history: History, slain: string[]): Monster[] {
  return history.goals
    .filter((g) => g.status === 'aksıyor' && !slain.includes(g.id))
    .slice(0, MAX_MONSTERS)
    .map((g) => ({ id: g.id, title: g.title }))
}

export const monsterX = (index: number, width: number) => width - 40 - index * 64
