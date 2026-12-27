// Challenge'ın veritabanı katmanı. Kurallar challenge-rules.ts'te.
import type { CreateChallengeInput } from "@pixelsquire/shared";
import { summarizeChallenge } from "./challenge-rules";
import { prisma } from "./db";

const iso = (date: Date) => date.toISOString().slice(0, 10);

export async function currentChallenge(userId: string, today: Date) {
  const challenge = await prisma.challenge.findFirst({
    where: { userId, finishedAt: null },
    orderBy: { createdAt: "desc" },
    include: {
      goals: {
        where: { archivedAt: null },
        orderBy: { createdAt: "asc" },
        include: { checkins: { select: { date: true } } },
      },
    },
  });
  if (!challenge) return null;

  const tasks = challenge.goals.map((g) => ({
    id: g.id,
    title: g.title,
    cue: g.cue,
    minimum: g.minimum,
    doneDates: g.checkins.map((c) => iso(c.date)),
  }));

  return {
    id: challenge.id,
    title: challenge.title,
    days: challenge.days,
    startDate: iso(challenge.startDate),
    tasks: tasks.map(({ doneDates, ...t }) => ({ ...t, doneToday: doneDates.includes(iso(today)) })),
    ...summarizeChallenge({ startDate: challenge.startDate, days: challenge.days, today, tasks }),
  };
}

export type CurrentChallenge = NonNullable<Awaited<ReturnType<typeof currentChallenge>>>;

// Zaten süren bir challenge varsa null döner.
export async function createChallenge(userId: string, input: CreateChallengeInput) {
  const active = await prisma.challenge.findFirst({ where: { userId, finishedAt: null } });
  if (active) return null;

  // Görevler aynı anda yazılınca createdAt eşit olur ve sıra karışır; aralarına 1 ms koyuyoruz.
  const now = Date.now();
  return prisma.challenge.create({
    data: {
      userId,
      title: input.title,
      startDate: new Date(input.startDate + "T00:00:00Z"),
      days: input.days,
      goals: {
        create: input.tasks.map((t, i) => ({
          userId,
          title: t.title,
          cue: t.cue || null,
          minimum: t.minimum || null,
          createdAt: new Date(now + i),
        })),
      },
    },
  });
}

// Bitirir ve görevlerini arşivler. Geçmiş check-in'ler durur.
export async function finishChallenge(userId: string, id: string): Promise<boolean> {
  const challenge = await prisma.challenge.findFirst({ where: { id, userId, finishedAt: null } });
  if (!challenge) return false;

  const finishedAt = new Date();
  await prisma.$transaction([
    prisma.challenge.update({ where: { id }, data: { finishedAt } }),
    prisma.goal.updateMany({ where: { challengeId: id, archivedAt: null }, data: { archivedAt: finishedAt } }),
  ]);
  return true;
}
