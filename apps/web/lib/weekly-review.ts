// Kapanmış haftanın Gemini yorumu. Bir kez üretilir ve saklanır; haftanın rakamları ya da
// yorum kuralları değişirse yeniden yazılır.
import { GoogleGenAI } from "@google/genai";
import { prisma } from "./db";
import { weeklyHistory } from "./goals";
import { describeHistory } from "./goals-format";
import {
  buildWeeklyReviewPrompt,
  cleanReviewText,
  hashInput,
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

  const [cached, history] = await Promise.all([
    prisma.weeklyReview.findUnique({ where }),
    weeklyHistory(userId, timezone, sunday, { finished: true }),
  ]);
  if (history.goals.every((g) => g.doneAmount === 0)) return { status: "empty" }; // yorumlanacak bir şey yok

  // Kayıtlı yorum ancak bugün göstereceğimiz rakamlardan ve kurallardan yazıldıysa geçerli.
  const prompt = buildWeeklyReviewPrompt(describeHistory(withoutNotes(history)));
  const inputHash = hashInput(prompt);
  if (cached?.inputHash === inputHash) return { status: "ok", weekStart, text: cached.text };

  let text: string | null = null;
  try {
    const response = await ai.models.generateContent({
      model: WEEKLY_REVIEW_MODEL,
      contents: prompt,
      config: { abortSignal: AbortSignal.timeout(WEEKLY_REVIEW_TIMEOUT_MS) },
    });
    text = cleanReviewText(response.text);
  } catch (err) {
    console.error("weekly-review GEMINI ERROR:", err);
  }
  if (!text) return { status: "failed" };

  await prisma.weeklyReview.upsert({
    where,
    create: { userId, weekStart, text, inputHash },
    update: { text, inputHash, createdAt: new Date() },
  });
  return { status: "ok", weekStart, text };
}
