# PixelSquire — Claude Code çalışma kuralları

Monorepo: `apps/web` (Next.js PWA + REST + remote MCP + OAuth), `apps/desktop` (Tauri masaüstü pet, yapım aşamasında), `apps/extension` (Chrome MV3), `apps/mcp` (eski stdio MCP, emekliye ayrılacak), `packages/shared` (zod şemaları).

## Git
- `main`'e asla doğrudan commit atma. Her iş kendi branch'inde: `feat/...`, `fix/...`, `docs/...`.
- Bir kilometre taşı = bir branch = bir PR. Taş bitince dur.
- Bitince PR başlığını ve PR açıklamasını **iki ayrı kod bloğu** olarak ver (Türkçe).

## Her değişiklikten sonra
```bash
pnpm turbo lint typecheck test
```
Hepsi yeşil olmadan işi bitmiş sayma.

## Kod
- Yorumlar ve kullanıcıya görünen metinler Türkçe; kod isimleri İngilizce.
- İş kuralları saf fonksiyon olarak ayrı dosyada ve Vitest ile testli (örnek: `apps/web/lib/goals-rules.ts`). I/O (veritabanı, ağ, Tauri API) ince bir katmanda kalır.
- Hesaplamayı LLM'e bırakma; oran/eşik/takvim kodda hesaplanır.
- Yeni bağımlılık eklerken neden gerektiğini PR açıklamasına yaz.

## Veritabanı ve gizli bilgiler
- `.env` dosyalarını okuma, yazdırma, değiştirme. Gizli değer isteme.
- Prod veritabanına asla bağlanma. Migration: `apps/web` içinde `npx prisma migrate dev` (lokal `.env` dev branch'ine bağlı). Prod migration'ı Vercel build'i kendisi yapar.
- Migration'lar geriye uyumlu olmalı: kolon/tablo ekle; silme ve yeniden adlandırma yok.
- Şema değiştikten sonra `npx prisma generate`.

## OAuth / güvenlik
- `apps/web/lib/oauth.ts` kuralları testli; değiştirirsen testleri de güncelle, gevşetme (redirect_uri birebir eşleşme, PKCE S256, SSRF koruması).
