#!/usr/bin/env node
// PixelSquire MCP sunucusu — Claude'un görevleri (goal) senin yerine yönetmesi için.
// Claude masaüstü uygulaması bunu stdio üzerinden çalıştırır.
//
// Gerekli ortam değişkenleri:
//   PIXELSQUIRE_URL  ör. https://pixelsquire-gamma.vercel.app
//   MCP_API_KEY      Vercel'deki MCP_API_KEY ile aynı değer
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const BASE_URL = (process.env.PIXELSQUIRE_URL ?? "").replace(/\/$/, "");
const API_KEY = process.env.MCP_API_KEY ?? "";

if (!BASE_URL || !API_KEY) {
  console.error("PIXELSQUIRE_URL ve MCP_API_KEY ortam değişkenleri gerekli.");
  process.exit(1);
}

type Goal = {
  id: string;
  title: string;
  cadence: "DAILY" | "WEEKLY" | "ONCE";
  streak?: number;
  doneToday?: boolean;
};

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}/api/v1${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
      ...init.headers,
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`${init.method ?? "GET"} ${path} → ${res.status}: ${JSON.stringify(body)}`);
  }
  return body as T;
}

function text(value: string) {
  return { content: [{ type: "text" as const, text: value }] };
}


// WEEKLY'de target haftalık toplamdır; DAILY'de günlük.
function progressLine(g: { cadence: string; doneCount: number; trackedDays: number; target: number; doneAmount: number }) {
  if (g.cadence === "WEEKLY") return `son 7 günde ${g.doneAmount} birim (hedef: haftada ${g.target})`;
  const days = `${g.doneCount}/${g.trackedDays} gün`;
  return g.target > 1 ? `${days}, ${g.doneAmount}/${g.target * g.trackedDays} birim` : days;
}

function describeGoal(g: Goal) {
  const cadence = { DAILY: "günlük", WEEKLY: "haftalık", ONCE: "tek seferlik" }[g.cadence];
  const done = g.doneToday ? "✅" : "⬜";
  const streak = g.streak ? `, seri: ${g.streak}` : "";
  return `${done} ${g.title} (${cadence}${streak}) [id: ${g.id}]`;
}

const server = new McpServer({ name: "pixelsquire", version: "0.1.0" });

server.registerTool(
  "list_goals",
  {
    title: "Görevleri listele",
    description:
      "PixelSquire'daki aktif görevleri (quest) listeler: başlık, sıklık, bugün yapıldı mı, seri ve id.",
    inputSchema: {},
  },
  async () => {
    const goals = await api<Goal[]>("/goals");
    if (goals.length === 0) return text("Aktif görev yok.");
    return text(goals.map(describeGoal).join("\n"));
  },
);
type History = {
  from: string;
  to: string;
  goals: (Goal & { doneDates: string[]; doneCount: number; createdDate: string; trackedDays: number,target: number; doneAmount: number; notes?: { date: string; note: string }[] })[];
};

server.registerTool(
  "get_weekly_history",
  {
    title: "Haftalık geçmiş",
    description:
  "Tüm aktif görevlerin son 7 gündeki durumunu döndürür: her görev için kaç gün ve hangi tarihlerde yapıldığı. " +
  "Kullanıcı haftasının nasıl geçtiğini, neleri aksattığını ya da ilerlemesini sorduğunda kullan.",
    inputSchema: {},
  },
  async () => {
    const h = await api<History>("/goals/history");
    const lines = h.goals.map(
      (g) =>
        `${g.title} (${g.cadence}, eklendi: ${g.createdDate}): ${progressLine(g)} — ${g.doneDates.join(", ") || "hiç"}` +
        (g.notes?.length ? `\n   notlar: ${g.notes.map((n) => `${n.date}: ${n.note.replace(/\n/g, " / ")}`).join("; ")}` : ""),
    );
    return text(`${h.from} → ${h.to}\n` + lines.join("\n"));
  },
);

server.registerTool(
  "create_goals",
  {
    title: "Görev ekle",
    description:
      "PixelSquire'a bir veya birden fazla görev ekler. Her gün tekrar eden rutinler için DAILY, " +
      "haftalık işler için WEEKLY, yarın/bir kere yapılacak işler için ONCE kullan. " +
      "Eklemeden önce list_goals ile aynı görevin zaten olup olmadığına bak.",
    inputSchema: {
      goals: z
        .array(
          z.object({
            title: z.string().min(1).max(120).describe("Kısa ve net görev başlığı"),
            cadence: z.enum(["DAILY", "WEEKLY", "ONCE"]),
          }),
        )
        .min(1)
        .max(20),
    },
  },
  async ({ goals }) => {
    const created: Goal[] = [];
    const failed: { title: string; error: string }[] = [];
    for (const goal of goals) {
      try {
        created.push(await api<Goal>("/goals", { method: "POST", body: JSON.stringify(goal) }));
      } catch (error) {
        failed.push({ title: goal.title, error: (error as Error).message }); 
      }
      
    }
  let message = `${created.length} görev eklendi:\n` + created.map(describeGoal).join("\n");
  if (failed.length > 0) {
    message += `\n\n${failed.length} görev eklenemedi:\n` + failed.map(f => f.title + ": " + f.error).join("\n");
  }
  return text(message);
  },
);

server.registerTool(
  "delete_goal",
  {
    title: "Görevi sil",
    description:
      "Bir görevi ve geçmiş check-in'lerini kalıcı olarak siler. Sadece kullanıcı açıkça istediğinde kullan.",
    inputSchema: { id: z.string().describe("list_goals'tan gelen görev id'si") },
  },
  async ({ id }) => {
    await api(`/goals/${id}`, { method: "DELETE" });
    return text(`Görev silindi (id: ${id}).`);
  },
);

server.registerTool(
  "checkin_goal",
  {
    title: "Görevi tamamlandı işaretle",
    description:
      "Bir görevi bugün için tamamlandı olarak işaretler (XP kazandırır). ONCE görevler tamamlanınca arşivlenir.",
    inputSchema: {
      id: z.string().describe("list_goals'tan gelen görev id'si"),
      note: z
        .string()
        .max(280)
        .optional()
        .describe("Opsiyonel kısa not, ör. '30 şınav, 20 dips'"),
    },
  },
  async ({ id, note }) => {
    const res = await api<{
      xpGained: number;
      xp: number;
      level: number;
      periodTotal: number;
      target: number;
    }>(`/goals/${id}/checkin`, { method: "POST", body: JSON.stringify(note ? { note } : {}) });
    const progress = res.target > 1 ? ` İlerleme: ${res.periodTotal}/${res.target}.` : "";
    return text(
      res.xpGained > 0
        ? `İşaretlendi!${progress} XP: ${res.xp}, seviye: ${res.level}.`
        : `İşaretlendi, hedef zaten dolmuştu (XP yok).${progress}`,
    );
  },
);

server.registerTool(
  "undo_checkin",
  {
    title: "Tamamlamayı geri al",
    description: "Bir görevin bugünkü tamamlandı işaretini geri alır.",
    inputSchema: { id: z.string().describe("list_goals'tan gelen görev id'si") },
  },
  async ({ id }) => {
    await api(`/goals/${id}/checkin`, { method: "DELETE" });
    return text("Bugünkü işaret geri alındı.");
  },
);

await server.connect(new StdioServerTransport());
