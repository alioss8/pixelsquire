// CIMD belgesini çeker: zaman aşımı, boyut sınırı, yönlendirme yok (SSRF'ye karşı).
import { isAllowedClientIdUrl, validateClientMetadata } from "./oauth";

const MAX_BYTES = 64 * 1024;

export async function loadClient(clientId: string, redirectUri: string) {
  if (!isAllowedClientIdUrl(clientId)) return { ok: false as const, error: "geçersiz client_id" };
  try {
    const res = await fetch(clientId, {
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return { ok: false as const, error: `istemci belgesi alınamadı (${res.status})` };
    const text = await res.text();
    if (text.length > MAX_BYTES) return { ok: false as const, error: "istemci belgesi çok büyük" };
    return validateClientMetadata(clientId, JSON.parse(text), redirectUri);
  } catch {
    return { ok: false as const, error: "istemci belgesi okunamadı" };
  }
}
