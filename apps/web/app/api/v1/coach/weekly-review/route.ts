// Kapanmış son haftanın koç yorumu (rapor sayfası ve masaüstü pet okur).
import { NextRequest } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { lastFinishedSunday } from "@/lib/report-rules";
import { getWeeklyReview } from "@/lib/weekly-review";
import { formatWeekStart } from "@/lib/weekly-review-rules";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return Response.json({ error: "unauthorized" }, { status: 401 });

  const review = await getWeeklyReview(auth.userId, auth.timezone, lastFinishedSunday(auth.timezone));
  if (review.status === "empty") return Response.json({ error: "o hafta için kayıt yok" }, { status: 404 });
  if (review.status !== "ok") return Response.json({ error: "değerlendirme üretilemedi" }, { status: 502 });
  return Response.json({ weekStart: formatWeekStart(review.weekStart), text: review.text });
}
