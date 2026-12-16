import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { checkinGoal, undoCheckin } from "@/lib/goals";
import { todayFor } from "@/lib/goals-rules";
import { levelFromXp } from "@/lib/xp";
import { CheckinInput } from "@pixelsquire/shared";
import { NextRequest } from "next/server";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const goal = await prisma.goal.findFirst({
    where: { id, userId: auth.userId },
  });
  if (!goal) {
    return Response.json({ error: "goal not found" }, { status: 404 });
  }

  // Gövde opsiyonel: { "note": "30 şınav" }
  const raw = await request.json().catch(() => ({}));
  const parsed = CheckinInput.safeParse(raw ?? {});
  if (!parsed.success) {
    return Response.json({ error: "invalid input", details: parsed.error.flatten() }, { status: 400 });
  }

  const result = await checkinGoal(goal, auth.userId, todayFor(auth.timezone), parsed.data.note);
  const xp = result.xp ?? auth.user.xp;

  return Response.json(
    {
      ok: true,
      checkin: result.checkin,
      created: result.created,
      periodTotal: result.periodTotal,
      target: goal.target,
      xpGained: result.xpGained,
      xp,
      level: levelFromXp(xp),
    },
    { status: 201 },
  );
}

export async function DELETE(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const goal = await prisma.goal.findFirst({
    where: { id, userId: auth.userId },
  });
  if (!goal) {
    return Response.json({ error: "goal not found" }, { status: 404 });
  }

  const result = await undoCheckin(goal, auth.userId, todayFor(auth.timezone));
  const xp = result.xp ?? auth.user.xp;

  return Response.json({ ok: true, xp, level: levelFromXp(xp) });
}
