// Check-in mantığının TEK adresi. Route'lar (REST, intent, MCP) buradan çağırır.
import { prisma } from "./db";
import { awardXp, XP_PER_CHECKIN } from "./xp";
import { checkinEffects, undoEffects, type Cadence } from "./goals-rules";

type GoalLike = { id: string; target: number; cadence: Cadence; archivedAt: Date | null };

export async function checkinGoal(goal: GoalLike, userId: string, today: Date) {
  const checkin = await prisma.checkin.upsert({
    where: { goalId_date: { goalId: goal.id, date: today } },
    create: { goalId: goal.id, date: today },
    update: { amount: { increment: 1 } },
  });

  const { earnsXp, archive } = checkinEffects({
    amountAfter: checkin.amount,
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
    xpGained: earnsXp ? XP_PER_CHECKIN : 0,
    xp, // null ise XP değişmedi
  };
}

export async function undoCheckin(goal: GoalLike, userId: string, today: Date) {
  const existing = await prisma.checkin.findUnique({
    where: { goalId_date: { goalId: goal.id, date: today } },
  });
  if (!existing) return { undone: false, xp: null };

  const { deleteRow, losesXp, unarchive } = undoEffects({
    amountBefore: existing.amount,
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
