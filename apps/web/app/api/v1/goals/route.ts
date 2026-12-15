import { authenticate } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calcGoalStreak } from "@/lib/streak";
import { CreateGoalInput } from "@pixelsquire/shared";
import { periodTotal } from "@/lib/goals";
import { todayFor } from "@/lib/goals-rules";
import { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  const device = await authenticate(request);
  if (!device) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    raw = {};
  }

  const parsed = CreateGoalInput.safeParse(raw);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid input", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { title, cadence, target } = parsed.data;

  const goal = await prisma.goal.create({
    data: {
      title: title,
      cadence: cadence,
      ...(target ? { target } : {}),
      userId: device.userId,
    },
  });

  return Response.json(goal, { status: 201 });
}

export async function GET(request: NextRequest) {
  const device = await authenticate(request);
  if (!device) return Response.json({ error: "unauthorized" }, { status: 401 });

  const goals = await prisma.goal.findMany({
    where: { userId: device.userId, archivedAt: null },
    orderBy: { createdAt: "asc" },
  });

  const today = todayFor(device.timezone);

  const enriched = await Promise.all(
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

  return Response.json(enriched, { status: 200 });
}
