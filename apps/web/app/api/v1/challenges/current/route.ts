import { authenticateRequest } from "@/lib/auth";
import { currentChallenge } from "@/lib/challenges";
import { todayFor } from "@/lib/goals-rules";
import { NextRequest } from "next/server";

// Süren challenge yoksa { challenge: null } döner; bu bir hata değil.
export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return Response.json({ error: "unauthorized" }, { status: 401 });

  return Response.json({ challenge: await currentChallenge(auth.userId, todayFor(auth.timezone)) });
}
