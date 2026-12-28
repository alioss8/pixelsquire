// Check-in mantığının TEK adresi. Route'lar (REST, intent, MCP) buradan çağırır.
import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "./db";
import { calcGoalStreak } from "./streak";
import { awardXp, XP_PER_CHECKIN } from "./xp";
import {
  checkinEffects,
  daysLeftInWeek,
  evaluateGoal,
  mergeNote,
  needsReminder,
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

// ---------- Okuma ve yönetim: REST route'ları ve MCP araçları bunları paylaşır ----------
// Henüz başlamamış challenge'ın görevleri listede görünmez.
const startedBy = (today: Date) => ({
  OR: [{ challengeId: null }, { challenge: { startDate: { lte: today } } }],
});

export async function listGoals(userId: string, today: Date) {
  const goals = await prisma.goal.findMany({
    where: { userId, archivedAt: null, ...startedBy(today) },
    orderBy: { createdAt: "asc" },
  });

  return Promise.all(
    goals.map(async (goal) => {
      const [streak, todayCheckin, total] = await Promise.all([
        calcGoalStreak(goal.id),
        prisma.checkin.findUnique({
          where: { goalId_date: { goalId: goal.id, date: today } },
        }),
        periodTotal(goal, today),
      ]);
      return {
        ...goal,
        streak,
        doneToday: Boolean(todayCheckin),
        // Dönem ilerlemesi: DAILY → bugün, WEEKLY → bu hafta (ör. 2/3)
        periodTotal: total,
        periodDone: total >= goal.target,
      };
    }),
  );
}

// Hatırlatma saati bu yarım saate denk gelen ve hâlâ yapılmamış görevler.
export async function goalsToRemind(userId: string, slot: string, today: Date) {
  const goals = await prisma.goal.findMany({
    where: { userId, archivedAt: null, reminderTime: slot, ...startedBy(today) },
    include: { checkins: { where: { date: today }, select: { id: true } } },
    orderBy: { createdAt: "asc" },
  });
  const checked = await Promise.all(
    goals.map(async (goal) => ({
      title: goal.title,
      due: needsReminder({
        cadence: goal.cadence,
        doneToday: goal.checkins.length > 0,
        periodDone: (await periodTotal(goal, today)) >= goal.target,
      }),
    })),
  );
  return checked.filter((g) => g.due).map((g) => g.title);
}

// finished: hafta kapandı mı? Kapandıysa kalan gün 0'dır, yetişmemiş haftalık hedef "yetişir" sayılmaz.
export async function weeklyHistory(userId: string, timezone: string, today: Date, { finished = false } = {}) {
  // Bugün ve 6 gün öncesi → toplam 7 gün
  const from = new Date(today);
  from.setUTCDate(from.getUTCDate() - 6);

  const all = await prisma.goal.findMany({
    where: {
      userId,
      // Tek seferlik hedef bitince arşivlenir; bu hafta bitenler de geçmişte görünsün
      AND: [startedBy(today), { OR: [{ archivedAt: null }, { cadence: "ONCE", archivedAt: { gte: from } }] }],
    },
    include: {
      checkins: { where: { date: { gte: from, lte: today } } },
      challenge: { select: { startDate: true } },
    },
  });

  // Hedefin eklendiği gün ile bugün arasındaki gün sayısı (+1), en fazla 7
  const DAY_MS = 1000 * 60 * 60 * 24;
  // Challenge görevi önceden eklenmiş olabilir; o zaman sayım challenge'ın ilk gününden başlar.
  const trackedDays = (createdAt: Date, challengeStart?: Date) => {
    const created = new Date(formatInTimeZone(createdAt, timezone, "yyyy-MM-dd") + "T00:00:00Z");
    const start = Math.max(created.getTime(), challengeStart?.getTime() ?? 0);
    const days = Math.floor((today.getTime() - start) / DAY_MS) + 1;
    return Math.min(7, Math.max(1, days));
  };

  // Bu takvim haftasının pazartesisi her zaman son 7 günün içinde kalır
  const monday = periodStart("WEEKLY", today)!;
  const daysLeft = finished ? 0 : daysLeftInWeek(today);

  // Geçmiş bir haftaya bakarken sonradan eklenmiş hedefler sayılmaz
  const to = today.toISOString().slice(0, 10);
  const goals = all.filter((g) => formatInTimeZone(g.createdAt, timezone, "yyyy-MM-dd") <= to);

  return {
    from: from.toISOString().slice(0, 10),
    to,
    goals: goals.map((g) => {
      const base = {
        cadence: g.cadence,
        target: g.target,
        doneCount: g.checkins.length,
        doneAmount: g.checkins.reduce((toplam, c) => toplam + c.amount, 0),
        trackedDays: trackedDays(g.createdAt, g.challenge?.startDate),
        weekTotal: g.checkins.filter((c) => c.date >= monday).reduce((t, c) => t + c.amount, 0),
        daysLeftInWeek: daysLeft,
      };
      return {
        id: g.id,
        title: g.title,
        createdDate: formatInTimeZone(g.createdAt, timezone, "yyyy-MM-dd"),
        doneDates: g.checkins.map((c) => c.date.toISOString().slice(0, 10)),
        dayAmounts: Object.fromEntries(g.checkins.map((c) => [c.date.toISOString().slice(0, 10), c.amount])) as Record<string, number>,
        ...base,
        ...evaluateGoal(base), // ratio + status: LLM hesap yapmasın, sadece yorumlasın
        notes: g.checkins
          .filter((c) => c.note)
          .map((c) => ({ date: c.date.toISOString().slice(0, 10), note: c.note as string })),
      };
    }),
  };
}

// Kullanıcıya ait görevi bulur; başkasının görevine erişimi engeller.
export function findOwnGoal(userId: string, goalId: string) {
  return prisma.goal.findFirst({ where: { id: goalId, userId } });
}
