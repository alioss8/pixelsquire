import { authenticateRequest } from "@/lib/auth";
import { isValidStart } from "@/lib/challenge-rules";
import { createChallenge } from "@/lib/challenges";
import { todayFor } from "@/lib/goals-rules";
import { CreateChallengeInput } from "@pixelsquire/shared";
import { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return Response.json({ error: "unauthorized" }, { status: 401 });

  const raw = await request.json().catch(() => ({}));
  const parsed = CreateChallengeInput.safeParse(raw);
  if (!parsed.success) {
    return Response.json({ error: "invalid input", details: parsed.error.flatten() }, { status: 400 });
  }

  // "2026-02-31" gibi olmayan günler Invalid Date olur ve buradan da geçemez
  const startDate = new Date(parsed.data.startDate + "T00:00:00Z");
  if (!isValidStart(startDate, todayFor(auth.timezone))) {
    return Response.json({ error: "invalid start date" }, { status: 400 });
  }

  const challenge = await createChallenge(auth.userId, parsed.data);
  if (!challenge) return Response.json({ error: "active challenge exists" }, { status: 409 });

  return Response.json({ id: challenge.id }, { status: 201 });
}
