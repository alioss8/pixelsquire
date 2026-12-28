import { NextRequest } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { weeklyHistory } from "@/lib/goals";
import { todayFor } from "@/lib/goals-rules";
import { lastFinishedSunday } from "@/lib/report-rules";

// ?view=recent → son 7 gün (canlı); varsayılan → kapanmış son hafta
export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return Response.json({ error: "unauthorized" }, { status: 401 });

  const { userId, timezone } = auth;
  const recent = request.nextUrl.searchParams.get("view") === "recent";
  return Response.json(
    recent
      ? await weeklyHistory(userId, timezone, todayFor(timezone))
      : await weeklyHistory(userId, timezone, lastFinishedSunday(timezone), { finished: true }),
  );
}
