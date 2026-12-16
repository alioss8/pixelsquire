// OAuth metadata belgeleri (saf fonksiyonlar). MCP istemcisi (Claude) yetkilendirmeyi bunlardan keşfeder:
// 1) /api/mcp 401 döner → WWW-Authenticate içinde protected resource metadata adresi
// 2) protected resource metadata → yetkilendirme sunucusunun (bizim) adresi
// 3) authorization server metadata → /authorize ve /token uçları, desteklenen yöntemler

export const OAUTH_PATHS = {
  authorize: "/oauth/authorize", // kullanıcının gördüğü sayfa (giriş + izin)
  token: "/api/oauth/token", // makineden makineye
} as const;

export const MCP_SCOPE = "goals";

// RFC 9728: korunan kaynak (MCP sunucumuz) hangi yetkilendirme sunucusuna güveniyor?
export function protectedResourceMetadata(origin: string) {
  return {
    resource: `${origin}/api/mcp`,
    authorization_servers: [origin],
    scopes_supported: [MCP_SCOPE],
    bearer_methods_supported: ["header"],
    resource_name: "PixelSquire",
  };
}

// RFC 8414: yetkilendirme sunucusunun yetenekleri
export function authorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}${OAUTH_PATHS.authorize}`,
    token_endpoint: `${origin}${OAUTH_PATHS.token}`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"], // PKCE zorunlu, "plain" yok
    token_endpoint_auth_methods_supported: ["none"], // public client: gizli anahtar yok, PKCE var
    scopes_supported: [MCP_SCOPE],
    // MCP 2026-07-28: istemci kaydı Client ID Metadata Document ile (DCR yok)
    client_id_metadata_document_supported: true,
  };
}

// Masaüstü pet'in CIMD belgesi (/clients/desktop.json). Belgeyi sunan route da, /authorize'daki
// doğrulama da bu TEK fonksiyonu kullanır: kendi istemcimiz için ağ isteği atılmaz.
export const DESKTOP_CLIENT_PATH = "/clients/desktop.json";

export const desktopClientId = (origin: string) => `${origin}${DESKTOP_CLIENT_PATH}`;

export function desktopClientMetadata(origin: string) {
  return {
    client_id: desktopClientId(origin),
    client_name: "PixelSquire Desktop",
    // Portsuz loopback: uygulama rastgele portta dinler, sadece port farkına izin verilir
    redirect_uris: ["http://127.0.0.1/callback"],
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none",
  };
}

export const isOwnDesktopClientId = (clientId: string, origin: string) => clientId === desktopClientId(origin);
