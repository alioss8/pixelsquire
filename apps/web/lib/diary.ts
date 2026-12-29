// Günlüğün veritabanı katmanı. Bilerek goals.ts'ten ayrı: MCP ve Gemini kodu buraya hiç dokunmaz.
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { DIARY_PAGE_SIZE, fromDateKey, mergeDiaryTexts, toDateKey, type DiaryDay } from "./diary-rules";

export async function listDiary(userId: string, before?: string): Promise<{ entries: DiaryDay[]; hasMore: boolean }> {
  const rows = await prisma.diaryEntry.findMany({
    where: { userId, ...(before ? { date: { lt: fromDateKey(before) } } : {}) },
    orderBy: { date: "desc" },
    take: DIARY_PAGE_SIZE + 1, // bir fazlası: devamı var mı?
    select: { date: true, text: true },
  });
  return {
    entries: rows.slice(0, DIARY_PAGE_SIZE).map((r) => ({ date: toDateKey(r.date), text: r.text })),
    hasMore: rows.length > DIARY_PAGE_SIZE,
  };
}

export async function saveDiary(userId: string, entry: DiaryDay): Promise<void> {
  const date = fromDateKey(entry.date);
  await prisma.diaryEntry.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, text: entry.text },
    update: { text: entry.text },
  });
}

export async function deleteDiary(userId: string, date: string): Promise<void> {
  await prisma.diaryEntry.deleteMany({ where: { userId, date: fromDateKey(date) } });
}

// Anonim hesap Google hesabına katılırken yazılar da taşınır (yoksa hesapla birlikte silinirdi).
export async function moveDiary(tx: Prisma.TransactionClient, fromUserId: string, toUserId: string): Promise<void> {
  const [incoming, kept] = await Promise.all([
    tx.diaryEntry.findMany({ where: { userId: fromUserId } }),
    tx.diaryEntry.findMany({ where: { userId: toUserId } }),
  ]);
  const keptByDate = new Map(kept.map((e) => [toDateKey(e.date), e]));
  for (const entry of incoming) {
    const same = keptByDate.get(toDateKey(entry.date));
    if (same) await tx.diaryEntry.update({ where: { id: same.id }, data: { text: mergeDiaryTexts(same.text, entry.text) } });
  }
  await tx.diaryEntry.updateMany({
    where: { userId: fromUserId, date: { notIn: kept.map((e) => e.date) } },
    data: { userId: toUserId },
  });
}
