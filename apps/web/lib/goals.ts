// Check-in mantığının TEK adresi. Route'lar (REST, intent, MCP) buradan çağırır.
import { prisma } from "./db";
import { awardXp, XP_PER_CHECKIN } from "./xp";
import {
  checkinEffects,
  mergeNote,
  periodStart,
  undoEffects,
  type Cadence,
} from "./goals-rules";

type GoalLike = { id: string; target: number; cadence: Cadence; archivedAt: Date | null };

// Hedefin içinde bulunduğu dönemdeki toplam birim (bugün dahil).
export async function periodTotal(goal: Pick<GoalLike, "id" | "cadence">, today: Date) {
  const start = periodStart(goal.cadence, today);
  const agg = await prisma.checkin.aggregate({
    _sum: { amount: true },
    where: { goalId: goal.id, date: start ? { gte: start, lte: today } : { lte: today } },
  });
  return agg._sum.amount ?? 0;
}

export async function checkinGoal(goal: GoalLike, userId: string, today: Date, note?: string) {
  const where = { goalId_date: { goalId: goal.id, date: today } };
  const existing = note ? await prisma.checkin.findUnique({ where }) : null;

  const checkin = await prisma.checkin.upsert({
    where,
    create: { goalId: goal.id, date: today, note: note ?? null },
    update: {
      amount: { increment: 1 },
      ...(note ? { note: mergeNote(existing?.note, note) } : {}),
    },
  });

  const total = await periodTotal(goal, today);
  const { earnsXp, archive } = checkinEffects({
    totalAfter: total,
    target: goal.target,
    cadence: goal.cadence,
  });

  const xp = earnsXp ? await awardXp(userId, XP_PER_CHECKIN) : null;

  if (archive) {
    await prisma.goal.update({ where: { id: goal.id }, data: { archivedAt: new Date() } });
  }

  return {
    checkin,
    created: checkin.amount === 1,
    periodTotal: total,
    xpGained: earnsXp ? XP_PER_CHECKIN : 0,
    xp, // null ise XP değişmedi
  };
}

export async function undoCheckin(goal: GoalLike, userId: string, today: Date) {
  const existing = await prisma.checkin.findUnique({
    where: { goalId_date: { goalId: goal.id, date: today } },
  });
  if (!existing) return { undone: false, xp: null };

  const totalBefore = await periodTotal(goal, today);
  const { deleteRow, losesXp, unarchive } = undoEffects({
    dayAmountBefore: existing.amount,
    totalBefore,
    target: goal.target,
    cadence: goal.cadence,
    archived: goal.archivedAt !== null,
  });

  if (deleteRow) {
    await prisma.checkin.delete({ where: { id: existing.id } });
  } else {
    await prisma.checkin.update({
      where: { id: existing.id },
      data: { amount: { decrement: 1 } },
    });
  }

  const xp = losesXp ? await awardXp(userId, -XP_PER_CHECKIN) : null;

  if (unarchive) {
    await prisma.goal.update({ where: { id: goal.id }, data: { archivedAt: null } });
  }

  return { undone: true, xp };
}
