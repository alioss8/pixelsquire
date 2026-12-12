import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { prisma } from "@/lib/db";
import { authenticateToken } from "@/lib/auth";

const handler = createMcpHandler(
  (server) => {
    server.tool(
      "list_goals",
      "PixelSquire'daki aktif görevleri listeler.",
      {},
      async (_args, extra) => {
        const userId = extra.authInfo?.extra?.userId as string;
        const goals = await prisma.goal.findMany({
          where: { archivedAt: null, userId: userId  },                   // ← 4
          select: { title: true },
        });
        return {
          content: [{ type: "text", text: goals.map((g) => g.title).join("\n") }],
        };
      },
    );
  },
  {},
  { basePath: "/api", maxDuration: 60, verboseLogs: true },
);

const verifyToken = async (req: Request, bearerToken?: string) => {
  console.log("[mcp-auth] token geldi mi:", !!bearerToken, "| noktalı mı:", bearerToken?.includes("."));
  const device = await authenticateToken(bearerToken ?? null);
  console.log("[mcp-auth] cihaz bulundu mu:", !!device);          // ← 1
  if (!device) return undefined;          // ← 2
  return {
    token: bearerToken!,
    clientId: device.id,
    scopes: [],
    extra: { userId: device.userId },           // ← 3
  };
};

const authHandler = withMcpAuth(handler, verifyToken, { required: true });
export { authHandler as GET, authHandler as POST };