// Haftalık koç değerlendirmesi (masaüstü pet'in pazar parşömeni).
// Aynı kullanıcı + aynı hafta için metin bir kez üretilir, sonra önbellekten döner.
import { GoogleGenAI } from "@google/genai";
import { NextRequest } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { weeklyHistory } from "@/lib/goals";
import { describeHistory } from "@/lib/goals-format";
import { todayFor } from "@/lib/goals-rules";
import {
  buildWeeklyReviewPrompt,
  cleanReviewText,
  formatWeekStart,
  WEEKLY_REVIEW_MODEL,
  WEEKLY_REVIEW_TIMEOUT_MS,
  weekStartFor,
} from "@/lib/weekly-review-rules";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return Response.json({ error: "unauthorized" }, { status: 401 });

  const today = todayFor(auth.timezone);
  const weekStart = weekStartFor(today);

  const cached = await prisma.weeklyReview.findUnique({
    where: { userId_weekStart: { userId: auth.userId, weekStart } },
  });
  if (cached) return Response.json({ weekStart: formatWeekStart(weekStart), text: cached.text });

  const history = await weeklyHistory(auth.userId, auth.timezone, today);

  let text: string | null;
  try {
    const response = await ai.models.generateContent({
      model: WEEKLY_REVIEW_MODEL,
      contents: buildWeeklyReviewPrompt(describeHistory(history)),
      config: { abortSignal: AbortSignal.timeout(WEEKLY_REVIEW_TIMEOUT_MS) },
    });
    text = cleanReviewText(response.text);
  } catch (err) {
    console.error("weekly-review GEMINI ERROR:", err);
    return Response.json({ error: "değerlendirme üretilemedi" }, { status: 502 });
  }
  if (!text) return Response.json({ error: "değerlendirme üretilemedi" }, { status: 502 });

  // Aynı anda iki istek gelirse ikisi de üretmiş olabilir: ilk yazılan kalır, ikisi de onu döner
  const saved = await prisma.weeklyReview.upsert({
    where: { userId_weekStart: { userId: auth.userId, weekStart } },
    create: { userId: auth.userId, weekStart, text },
    update: {},
  });

  return Response.json({ weekStart: formatWeekStart(weekStart), text: saved.text });
}
