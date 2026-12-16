import { createHash } from "crypto";
import { describe, expect, it } from "vitest";
import {
  buildRedirect,
  isAllowedClientIdUrl,
  isSafeReturnTo,
  parseAuthorizeParams,
  validateClientMetadata,
  verifyPkce,
} from "./oauth";

const CLIENT = "https://claude.ai/oauth/mcp-client-metadata.json";
const CALLBACK = "https://claude.ai/api/mcp/auth_callback";
const verifier = "a".repeat(43);
const challenge = createHash("sha256").update(verifier).digest("base64url");

describe("verifyPkce", () => {
  it("doğru verifier'ı kabul eder, yanlışı reddeder", () => {
    expect(verifyPkce(verifier, challenge)).toBe(true);
    expect(verifyPkce("b".repeat(43), challenge)).toBe(false);
  });
  it("çok kısa verifier'ı reddeder", () => {
    expect(verifyPkce("abc", challenge)).toBe(false);
  });
});

describe("isAllowedClientIdUrl (SSRF koruması)", () => {
  it("https ve yollu adresi kabul eder", () => {
    expect(isAllowedClientIdUrl(CLIENT)).toBe(true);
  });
  it.each([
    "http://claude.ai/x.json",
    "https://localhost/x.json",
    "https://127.0.0.1/x.json",
    "https://10.0.0.5/x.json",
    "https://[::1]/x.json",
    "https://claude.ai",
    "https://claude.ai:8443/x.json",
    "https://user:pass@claude.ai/x.json",
    "bozuk",
  ])("reddeder: %s", (url) => {
    expect(isAllowedClientIdUrl(url)).toBe(false);
  });
});

describe("parseAuthorizeParams", () => {
  const base = {
    response_type: "code",
    client_id: CLIENT,
    redirect_uri: CALLBACK,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state: "xyz",
  };
  const get = (o: Record<string, string>) => (k: string) => o[k] ?? null;

  it("geçerli isteği ayrıştırır, scope yoksa varsayılanı koyar", () => {
    const r = parseAuthorizeParams(get(base));
    expect(r.ok && r.params.scope).toBe("goals");
  });
  it("plain PKCE'yi reddeder", () => {
    expect(parseAuthorizeParams(get({ ...base, code_challenge_method: "plain" })).ok).toBe(false);
  });
  it("PKCE'siz isteği reddeder", () => {
    const { code_challenge: _, ...rest } = base;
    expect(parseAuthorizeParams(get(rest)).ok).toBe(false);
  });
});

describe("validateClientMetadata", () => {
  const doc = { client_id: CLIENT, client_name: "Claude", redirect_uris: [CALLBACK] };

  it("geçerli belgeyi kabul eder", () => {
    const r = validateClientMetadata(CLIENT, doc, CALLBACK);
    expect(r.ok && r.client.clientName).toBe("Claude");
  });
  it("listede olmayan redirect_uri'yi reddeder (kod evil.com'a gitmesin)", () => {
    expect(validateClientMetadata(CLIENT, doc, "https://evil.com/cb").ok).toBe(false);
  });
  it("benzer ama birebir olmayan redirect_uri'yi de reddeder", () => {
    expect(validateClientMetadata(CLIENT, doc, CALLBACK + "/").ok).toBe(false);
  });
  it("başka adresten kopyalanmış belgeyi reddeder", () => {
    expect(validateClientMetadata("https://evil.com/claude.json", doc, CALLBACK).ok).toBe(false);
  });
});

describe("isSafeReturnTo (open redirect koruması)", () => {
  it("sadece kendi izin sayfamıza dönüşe izin verir", () => {
    expect(isSafeReturnTo("/oauth/authorize?client_id=x")).toBe(true);
    expect(isSafeReturnTo("https://evil.com")).toBe(false);
    expect(isSafeReturnTo("//evil.com/oauth/authorize?x")).toBe(false);
    expect(isSafeReturnTo("/quests")).toBe(false);
    expect(isSafeReturnTo(null)).toBe(false);
  });
});

describe("buildRedirect", () => {
  it("var olan parametreleri korur, null olanı eklemez", () => {
    const url = buildRedirect(CALLBACK + "?a=1", { code: "c", state: null });
    expect(url).toBe(CALLBACK + "?a=1&code=c");
  });
});
