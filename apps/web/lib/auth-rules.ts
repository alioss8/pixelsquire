// Kimlik doğrulama kuralları (saf, testli). Veritabanı yok.

export type Credential =
  | { kind: "device"; token: string } // "deviceId.secret" (Bearer veya çerez)
  | { kind: "opaque"; token: string }; // noktasız Bearer: MCP API anahtarı veya OAuth access token'ı

// İstekteki kimlik bilgisini sınıflandırır. Bearer başlığı varsa çereze bakılmaz.
export function parseCredential(authHeader: string | null, cookieToken: string | null): Credential | null {
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    // Cihaz token'ları "deviceId.secret" formatında; nokta yoksa API anahtarı veya OAuth token'ı
    return token.includes(".") ? { kind: "device", token } : { kind: "opaque", token };
  }
  return cookieToken ? { kind: "device", token: cookieToken } : null;
}

// Cihaza bağlı işler (push aboneliği vb.) OAuth ile gelen isteklerde yapılamaz
export const DEVICE_REQUIRED_ERROR = {
  error: "device_required",
  message: "Bu işlem bir cihaz token'ı gerektirir; OAuth ile kullanılamaz.",
} as const;
