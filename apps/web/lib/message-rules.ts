// Saf kural: aynı sözün üst üste çıkmasını önler.

// Havuzun bu kadarı "yeni gösterildi" sayılıp dışarıda bırakılır; kalandan rastgele seçilir.
// 1'e yakın olursa sıra ezberlenir, 0'a yakın olursa sözler sık tekrar eder.
export const RECENT_SHARE = 0.75;

export function recentLimit(poolSize: number): number {
  return Math.floor(poolSize * RECENT_SHARE);
}

// recentIds: son gösterilenler, yeniden eskiye. Aynı söz birden fazla geçebilir.
export function pickFresh<T extends { id: string }>(
  pool: readonly T[],
  recentIds: readonly string[],
  random: () => number = Math.random,
): T | null {
  if (pool.length === 0) return null;

  const inPool = new Set(pool.map((m) => m.id));
  const recent = new Set(
    [...new Set(recentIds)].filter((id) => inPool.has(id)).slice(0, recentLimit(pool.length)),
  );
  const fresh = pool.filter((m) => !recent.has(m.id));
  return fresh[Math.floor(random() * fresh.length)];
}
