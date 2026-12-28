// Remote MCP sunucusu: Claude (web/mobil/Duet) ve Python ajanı buraya bağlanır.
// Bütün iş mantığı lib/goals'ta; burası sadece araç tanımı + metin formatı.
import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { ReminderTime } from "@pixelsquire/shared";
import { z } from "zod";
import { authenticateToken } from "@/lib/auth";
import { MCP_SCOPE } from "@/lib/oauth-metadata";
import { verifyAccessToken } from "@/lib/oauth-token";
import { prisma } from "@/lib/db";
import { WEEKLY_REVIEW_PROMPT } from "@/lib/coach-prompt";
import {
  checkinGoal,
  findOwnGoal,
  listGoals,
  undoCheckin,
  weeklyHistory,
} from "@/lib/goals";
import { describeGoal, describeHistory } from "@/lib/goals-format";
import { todayFor } from "@/lib/goals-rules";

type Extra = { authInfo?: { extra?: Record<string, unknown> } };

// withMcpAuth'un doğruladığı cihazdan kullanıcıyı ve saat dilimini al
function who(extra: Extra) {
  const userId = extra.authInfo?.extra?.userId as string;
  const timezone = (extra.authInfo?.extra?.timezone as string) ?? "Europe/Istanbul";
  return { userId, timezone, today: todayFor(timezone) };
}

const text = (value: string) => ({ content: [{ type: "text" as const, text: value }] });

const goalId = z.string().describe("list_goals'tan gelen görev id'si");
const cadence = z.enum(["DAILY", "WEEKLY", "ONCE"]);
const target = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Dönemdeki toplam birim: DAILY'de günde, WEEKLY'de haftada, ONCE'da toplam. Varsayılan 1.");
const reminderTime = ReminderTime.describe(
  "Hatırlatma saati, kullanıcının yerel saatiyle, sadece :00 ya da :30 (ör. 21:30). O saatte görev yapılmadıysa bildirim gider.",
);

const handler = createMcpHandler(
  (server) => {
    server.tool(
      "list_goals",
      "PixelSquire'daki aktif görevleri listeler: başlık, sıklık, dönem ilerlemesi (ör. 2/4 bu hafta), seri ve id.",
      {},
      async (_args, extra) => {
        const { userId, today } = who(extra);
        const goals = await listGoals(userId, today);
        return text(goals.length ? goals.map(describeGoal).join("\n") : "Aktif görev yok.");
      },
    );

    server.tool(
      "get_weekly_history",
      "Aktif görevlerin son 7 gündeki durumu: hangi günler yapıldı, birimler ve notlar. " +
        "Kullanıcı haftasının nasıl geçtiğini, neleri aksattığını sorduğunda kullan.",
      {},
      async (_args, extra) => {
        const { userId, timezone, today } = who(extra);
        return text(describeHistory(await weeklyHistory(userId, timezone, today)));
      },
    );

    server.tool(
      "create_goals",
      "Bir veya birden fazla görev ekler. Her gün tekrar eden rutinler için DAILY, haftalık işler için WEEKLY " +
        "(ör. 'haftada 3 antrenman' → WEEKLY, target 3), bir kere yapılacak işler için ONCE. " +
        "Eklemeden önce list_goals ile aynı görev var mı bak.",
      {
        goals: z
          .array(
            z.object({
              title: z.string().min(1).max(120).describe("Kısa ve net görev başlığı"),
              cadence,
              target: target.optional(),
              reminderTime: reminderTime.optional(),
            }),
          )
          .min(1)
          .max(20),
      },
      async ({ goals }, extra) => {
        const { userId } = who(extra);
        const created = await prisma.$transaction(
          goals.map((g) =>
            prisma.goal.create({
              data: { title: g.title, cadence: g.cadence, target: g.target ?? 1, reminderTime: g.reminderTime, userId },
            }),
          ),
        );
        return text(`${created.length} görev eklendi:\n` + created.map(describeGoal).join("\n"));
      },
    );

    server.tool(
      "update_goal",
      "Bir görevin sıklığını, hedefini ve/veya hatırlatma saatini değiştirir (ör. antrenmanı 'haftada 4' yapmak için cadence WEEKLY, target 4). Hatırlatmayı kaldırmak için reminderTime null.",
      {
        id: goalId,
        cadence: cadence.optional(),
        target: target.optional(),
        reminderTime: reminderTime.nullable().optional(),
      },
      async ({ id, cadence, target, reminderTime }, extra) => {
        const { userId } = who(extra);
        if (!cadence && !target && reminderTime === undefined)
          return text("Değiştirilecek bir şey verilmedi (cadence, target ya da reminderTime).");
        const goal = await findOwnGoal(userId, id);
        if (!goal) return text("Görev bulunamadı.");
        const updated = await prisma.goal.update({
          where: { id },
          data: {
            ...(cadence ? { cadence } : {}),
            ...(target ? { target } : {}),
            ...(reminderTime !== undefined ? { reminderTime } : {}),
          },
        });
        return text(`Güncellendi: ${describeGoal(updated)}`);
      },
    );

    server.tool(
      "delete_goal",
      "Bir görevi ve geçmiş check-in'lerini kalıcı olarak siler. Sadece kullanıcı açıkça istediğinde kullan.",
      { id: goalId },
      async ({ id }, extra) => {
        const { userId } = who(extra);
        const goal = await findOwnGoal(userId, id);
        if (!goal) return text("Görev bulunamadı.");
        await prisma.goal.delete({ where: { id } });
        return text(`Görev silindi: ${goal.title}`);
      },
    );

    server.tool(
      "checkin_goal",
      "Bir görevi bugün için 1 birim işaretler (XP kazandırır). Hedefi 3 olan görevde 3 kez çağrılabilir. " +
        "ONCE görevler hedefe ulaşınca arşivlenir.",
      {
        id: goalId,
        note: z.string().trim().min(1).max(280).optional().describe("Opsiyonel kısa not, ör. '30 şınav, 20 dips'"),
      },
      async ({ id, note }, extra) => {
        const { userId, today } = who(extra);
        const goal = await findOwnGoal(userId, id);
        if (!goal) return text("Görev bulunamadı.");
        const r = await checkinGoal(goal, userId, today, note);
        const progress = goal.target > 1 ? ` İlerleme: ${r.periodTotal}/${goal.target}.` : "";
        return text(
          r.xpGained > 0
            ? `İşaretlendi: ${goal.title}.${progress} +${r.xpGained} XP.`
            : `İşaretlendi: ${goal.title}, hedef zaten dolmuştu (XP yok).${progress}`,
        );
      },
    );

    server.tool(
      "undo_checkin",
      "Bir görevin bugünkü son işaretini (1 birim) geri alır.",
      { id: goalId },
      async ({ id }, extra) => {
        const { userId, today } = who(extra);
        const goal = await findOwnGoal(userId, id);
        if (!goal) return text("Görev bulunamadı.");
        const r = await undoCheckin(goal, userId, today);
        return text(r.undone ? `Geri alındı: ${goal.title}.` : `${goal.title} için bugün işaret yok.`);
      },
    );

    // Değerlendirme kuralları: istemci (Python ajanı, Claude) prompt'u buradan çeker
    server.prompt("weekly_review", "Haftalık koç değerlendirmesinin kuralları ve formatı.", () => ({
      messages: [{ role: "user", content: { type: "text", text: WEEKLY_REVIEW_PROMPT } }],
    }));
  },
  {},
  { basePath: "/api", maxDuration: 60 },
);

// İki tür token kabul ediliyor:
// - Cihaz token'ı ("deviceId.secret"): Python ajanı, Inspector
// - OAuth access token'ı (noktasız): claude.ai custom connector, Duet
const verifyToken = async (_req: Request, bearerToken?: string) => {
  if (!bearerToken) return undefined;

  if (bearerToken.includes(".")) {
    const device = await authenticateToken(bearerToken);
    if (!device) return undefined;
    return {
      token: bearerToken,
      clientId: device.id,
      scopes: [],
      extra: { userId: device.userId, timezone: device.timezone },
    };
  }

  const oauth = await verifyAccessToken(bearerToken);
  if (!oauth) return undefined; // 401 + WWW-Authenticate → istemci refresh ya da yeniden yetkilendirme yapar
  return {
    token: bearerToken,
    clientId: oauth.clientId,
    scopes: [MCP_SCOPE],
    extra: { userId: oauth.userId, timezone: oauth.timezone },
  };
};

const authHandler = withMcpAuth(handler, verifyToken, { required: true });
export { authHandler as GET, authHandler as POST };
