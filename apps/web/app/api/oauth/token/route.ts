// Token uç noktası (RFC 6749): authorization_code ve refresh_token.
// Public client: gizli anahtar yok, güvenlik PKCE ve refresh rotation'dan geliyor.
import { metadataCorsOptionsRequestHandler } from "mcp-handler";
import { MCP_SCOPE } from "@/lib/oauth-metadata";
import { exchangeCode, refreshGrant } from "@/lib/oauth-token";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store", // token içeren cevaplar asla önbelleğe alınmaz
  Pragma: "no-cache",
};

const error = (code: string, status = 400) => Response.json({ error: code }, { status, headers });

export async function POST(req: Request) {
  // RFC'ye göre form-encoded; bazı istemciler JSON gönderiyor, ikisini de kabul et
  let get: (k: string) => string | null;
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const json = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    get = (k) => (typeof json[k] === "string" ? (json[k] as string) : null);
  } else {
    const form = await req.formData().catch(() => null);
    if (!form) return error("invalid_request");
    get = (k) => {
      const v = form.get(k);
      return typeof v === "string" ? v : null;
    };
  }

  const clientId = get("client_id");
  if (!clientId) return error("invalid_client", 401);
  const scope = get("scope") || MCP_SCOPE;

  const grantType = get("grant_type");
  if (grantType === "authorization_code") {
    const code = get("code");
    const codeVerifier = get("code_verifier");
    const redirectUri = get("redirect_uri");
    if (!code || !codeVerifier || !redirectUri) return error("invalid_request");
    const r = await exchangeCode({ code, codeVerifier, clientId, redirectUri, scope });
    return r.ok ? Response.json(r.body, { headers }) : error(r.error);
  }

  if (grantType === "refresh_token") {
    const refreshToken = get("refresh_token");
    if (!refreshToken) return error("invalid_request");
    const r = await refreshGrant({ refreshToken, clientId, scope });
    return r.ok ? Response.json(r.body, { headers }) : error(r.error);
  }

  return error("unsupported_grant_type");
}

export const OPTIONS = metadataCorsOptionsRequestHandler();
