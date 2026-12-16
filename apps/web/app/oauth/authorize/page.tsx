// İzin ekranı: "Claude, PixelSquire görevlerine erişmek istiyor."
import { cookies, headers } from "next/headers";
import { getPublicOrigin } from "mcp-handler";
import { redirect } from "next/navigation";
import { resolveAuthorize } from "@/lib/oauth-session";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const dynamic = "force-dynamic";

export default async function AuthorizePage({ searchParams }: Props) {
  const raw = await searchParams;
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) if (typeof v === "string") query.set(k, v);

  const token = (await cookies()).get("token")?.value ?? null;
  // Sunucunun dışarıdan görünen adresi (Vercel'de x-forwarded-host/proto, lokalde host)
  const h = await headers();
  const origin = getPublicOrigin(new Request(`http://${h.get("host") ?? "localhost"}/`, { headers: h }));
  const ctx = await resolveAuthorize((k) => query.get(k), token, origin);

  if (ctx.kind === "login") {
    // Hiçbir şey sormadan Google'a; girişten sonra bu sayfaya geri dönülür
    redirect(`/api/oauth/login?return_to=${encodeURIComponent(`/oauth/authorize?${query}`)}`);
  }

  if (ctx.kind === "error") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-3 p-6">
        <h1 className="text-xl font-bold">Bağlantı kurulamadı</h1>
        <p className="text-sm opacity-80">{ctx.error}</p>
      </main>
    );
  }

  const { params, client, userName } = ctx;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 p-6">
      <div className="rounded-2xl border border-white/15 p-6 shadow-lg">
        <h1 className="mb-2 text-xl font-bold">{client.clientName}, PixelSquire hesabına erişmek istiyor</h1>
        {userName && <p className="mb-4 text-sm opacity-70">Hesap: {userName}</p>}
        <p className="mb-2 text-sm">İzin verirsen {client.clientName} şunları yapabilir:</p>
        <ul className="mb-4 list-disc space-y-1 pl-5 text-sm">
          <li>Görevlerini ve haftalık geçmişini okumak</li>
          <li>Görev eklemek, düzenlemek, silmek</li>
          <li>Görevleri tamamlandı işaretlemek ve geri almak</li>
        </ul>
        <p className="mb-5 break-all text-xs opacity-60">İstemci: {params.clientId}</p>

        <form method="POST" action="/api/oauth/authorize" className="flex gap-3">
          {Object.entries({
            response_type: "code",
            client_id: params.clientId,
            redirect_uri: params.redirectUri,
            code_challenge: params.codeChallenge,
            code_challenge_method: "S256",
            scope: params.scope,
            state: params.state ?? "",
          }).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <button name="decision" value="deny" className="flex-1 rounded-xl border border-white/20 px-4 py-2">
            Reddet
          </button>
          <button name="decision" value="allow" className="flex-1 rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white">
            İzin ver
          </button>
        </form>
      </div>
      <p className="text-center text-xs opacity-50">İzni istediğin zaman geri alabilirsin.</p>
    </main>
  );
}
