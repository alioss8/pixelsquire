// Kapanmış haftanın Gemini yorumu. Kullanıcı + hafta için bir kez üretilir, sonra veritabanından okunur.
import { GoogleGenAI } from "@google/genai";
import { prisma } from "./db";
import { weeklyHistory } from "./goals";
import { describeHistory } from "./goals-format";
import { isReviewStale } from "./report-rules";
import {
  buildWeeklyReviewPrompt,
  cleanReviewText,
  WEEKLY_REVIEW_MODEL,
  WEEKLY_REVIEW_TIMEOUT_MS,
  weekStartFor,
  withoutNotes,
} from "./weekly-review-rules";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export type WeeklyReviewResult = { status: "ok"; weekStart: Date; text: string } | { status: "empty" } | { status: "failed" };

export async function getWeeklyReview(userId: string, timezone: string, sunday: Date): Promise<WeeklyReviewResult> {
  const weekStart = weekStartFor(sunday);
  const where = { userId_weekStart: { userId, weekStart } };

  const cached = await prisma.weeklyReview.findUnique({ where });
  if (cached && !isReviewStale(cached.createdAt, sunday, timezone)) return { status: "ok", weekStart, text: cached.text };

  const history = await weeklyHistory(userId, timezone, sunday, { finished: true });
  if (history.goals.every((g) => g.doneAmount === 0)) return { status: "empty" }; // yorumlanacak bir şey yok

  let text: string | null = null;
  try {
    const response = await ai.models.generateContent({
      model: WEEKLY_REVIEW_MODEL,
      contents: buildWeeklyReviewPrompt(describeHistory(withoutNotes(history))),
      config: { abortSignal: AbortSignal.timeout(WEEKLY_REVIEW_TIMEOUT_MS) },
    });
    text = cleanReviewText(response.text);
  } catch (err) {
    console.error("weekly-review GEMINI ERROR:", err);
  }
  if (!text) return { status: "failed" };

  // Aynı anda iki istek gelirse ikisi de üretmiş olabilir: ilk yazılan kalır, ikisi de onu döner.
  // Bayat yorumun üstüne ise yenisi yazılır.
  const saved = await prisma.weeklyReview.upsert({
    where,
    create: { userId, weekStart, text },
    update: cached ? { text, createdAt: new Date() } : {},
  });
  return { status: "ok", weekStart, text: saved.text };
}
