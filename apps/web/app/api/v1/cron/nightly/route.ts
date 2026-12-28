import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { formatInTimeZone } from "date-fns-tz";
import { getWebPush } from "@/lib/push";
import { pickMessageByCategory } from "@/lib/messages";
import { goalsToRemind, weeklyHistory } from "@/lib/goals";
import { todayFor } from "@/lib/goals-rules";
import { countOutcomes, summaryText } from "@/lib/report-rules";
import { localSlot, reminderMessage } from "@/lib/reminder-rules";
import { calcStreak } from "@/lib/streak";

// Herkese giden sabit bildirimler (cihazın yerel saatine göre). Göreve özel saatler Goal.reminderTime'da.
// Cron'un 30 dakikada bir çalışması gerekiyor, yoksa :30'lu slotlar atlanır.
const SLOTS = {
  MORNING: "09:30", // sabah kariyer bloğu
  SUMMARY: "21:00", // günlük özet
} as const;

const MORNING_INTROS = [
  "Sabah bloğu başlıyor şövalye. Kılıcını kariyerin için kuşan.",
  "Güneş doğdu, kale seni bekliyor. Kariyer bloğu vakti.",
  "Zihnin en keskin saatleri bunlar. Masaya otur, işe koyul.",
];

type Sub = Awaited<ReturnType<typeof prisma.pushSubscription.findMany>>[number] & {
  device: { id: string; userId: string; timezone: string };
};

function randomOf<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

async function sendPush(sub: Sub, title: string, body: string, url = "/") {
  const webpush = getWebPush();
  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      },
      JSON.stringify({ title, body, url }),
    );
  } catch (err) {
    const statusCode = (err as { statusCode?: number }).statusCode;
    if (statusCode === 410 || statusCode === 404) {
      await prisma.pushSubscription.delete({ where: { id: sub.id } });
    }
    console.error("push failed for", sub.device.id, err);
  }
}

// Pazar akşamı günlük özet yerine haftanın rakamları gider. Yorumu Gemini, rapor açılınca yazar.
async function sendWeeklySummary(sub: Sub, today: Date): Promise<boolean> {
  const { goals } = await weeklyHistory(sub.device.userId, sub.device.timezone, today, { finished: true });
  if (goals.every((g) => g.doneAmount === 0)) return false;
  await sendPush(sub, "⚔️ Haftalık raporun hazır", summaryText(countOutcomes(goals)), "/rapor");
  return true;
}

async function sendSummary(sub: Sub, now: Date) {
  const today = todayFor(sub.device.timezone, now);
  if (today.getUTCDay() === 0 && (await sendWeeklySummary(sub, today))) return;

  const localDateStr = formatInTimeZone(now, sub.device.timezone, "yyyy-MM-dd");
  const todayStart = new Date(localDateStr + "T00:00:00Z");
  const completedToday = await prisma.checkin.count({
    where: {
      date: todayStart,
      goal: { userId: sub.device.userId },
    },
  });

  if (completedToday === 0) {
    const streak = await calcStreak(sub.device.userId);
    if (streak > 0) {
      await sendPush(
        sub,
        "PixelSquire ⚔️",
        `${streak} günlük serin tehlikede kral! Bugün henüz hiç quest tamamlamadın, gece bitmeden bir şey yap yoksa sıfırlanır.`,
      );
    }
    return;
  }

  const quote = await pickMessageByCategory(sub.device.userId, "EVENING");
  const body = `Bugün ${completedToday} quest tamamladın!` + (quote ? `\n\n${quote.text}` : "");
  await sendPush(sub, "PixelSquire ⚔️ Günün özeti", body);
}

async function processSub(sub: Sub, now: Date) {
  const { timezone, userId } = sub.device;
  const slot = localSlot(now, timezone);

  const waiting = await goalsToRemind(userId, slot, todayFor(timezone, now));
  if (waiting.length > 0) {
    const { title, body } = reminderMessage(waiting);
    await sendPush(sub, title, body, "/quests");
  }

  if (slot === SLOTS.SUMMARY) {
    await sendSummary(sub, now);
    return;
  }

  if (slot === SLOTS.MORNING) {
    const quote = await pickMessageByCategory(sub.device.userId, "MORNING");
    const body = randomOf(MORNING_INTROS) + (quote ? `\n\n${quote.text}` : "");
    await sendPush(sub, "PixelSquire ⚔️ Kariyer bloğu", body);
    return;
  }
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const subs = await prisma.pushSubscription.findMany({
    include: { device: true },
  });

  const now = new Date();

  await Promise.all(subs.map((sub) => processSub(sub, now)));

  return NextResponse.json({ ok: true });
}
