import { authenticate } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatInTimeZone } from "date-fns-tz";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const device = await authenticate(request);
  if (!device) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  // Bugün (kullanıcının saat diliminde) ve 6 gün öncesi → toplam 7 gün
  const todayStr = formatInTimeZone(new Date(), device.timezone, "yyyy-MM-dd");
  const to = new Date(todayStr + "T00:00:00Z");
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - 6);

  // 1) Kullanıcının arşivlenmemiş hedeflerini, son 7 günün checkin'leriyle birlikte çek
  const goals = await prisma.goal.findMany({
    where: { userId: device.userId, archivedAt:null },
    include: {
      checkins: {
        where: { date: { gte: from, lte:to } },
      },
    },
  });

  // Hedefin eklendiği gün ile bugün arasındaki gün sayısı (+1), en fazla 7
  const DAY_MS = 1000 * 60 * 60 * 24;
  const trackedDays = (createdAt: Date) => {
    const createdStr = formatInTimeZone(createdAt, device.timezone, "yyyy-MM-dd");
    const created = new Date(createdStr + "T00:00:00Z");
    const days = Math.floor((to.getTime() - created.getTime()) / DAY_MS) + 1;
    return Math.min(7, Math.max(1, days));
  };

  // 2) JSON'u istediğimiz şekle sok
  return Response.json({
    from: from.toISOString().slice(0, 10),
    to: todayStr,
    goals: goals.map((g) => ({
      id: g.id,
      title: g.title,
      cadence: g.cadence,
      doneDates: g.checkins.map((c) =>c.date.toISOString().slice(0,10) ),
      doneCount: g.checkins.length,
      // Hedef 7 günlük pencerenin kaç gününde vardı? (bugün eklendiyse 1)
      createdDate: formatInTimeZone(g.createdAt, device.timezone, "yyyy-MM-dd"),
      trackedDays: trackedDays(g.createdAt),
      target: g.target,
      doneAmount: g.checkins.reduce((toplam, c) => toplam + c.amount, 0),
      notes: g.checkins
        .filter((c) => c.note)
        .map((c) => ({ date: c.date.toISOString().slice(0, 10), note: c.note })),
    })),
  });
}