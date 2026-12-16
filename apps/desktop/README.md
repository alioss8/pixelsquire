# PixelSquire Desktop

Masaüstünde yaşayan pixel şövalye (Tauri v2 + Vite + React + TypeScript). Plan ve kararlar: [`PLAN.md`](PLAN.md).

## Kurulum (geliştirme)

Gerekenler: Node 22, pnpm, [Rust](https://rustup.rs), "Visual Studio C++ Build Tools" (Desktop development with C++). WebView2 Windows 11'de hazır.

```bash
pnpm install
pnpm --filter desktop tauri dev
```

İlk derleme birkaç dakika sürer.

| Değişken (yalnızca geliştirme) | Ne yapar |
| --- | --- |
| `VITE_API_BASE=http://localhost:3000` | Lokal web sunucusuna bağlan (ayarlar penceresinden de değişir) |
| `VITE_FORCE_SCROLL=1` | Pazar akşamını beklemeden parşömeni getir |

PowerShell'de: `$env:VITE_API_BASE='http://localhost:3000'; pnpm --filter desktop tauri dev`

## Kurulum dosyası

```bash
pnpm --filter desktop tauri build
```

Çıktı: `src-tauri/target/release/bundle/nsis/PixelSquire_<sürüm>_x64-setup.exe`

Kurulum dosyası **imzasız**: Windows SmartScreen "Windows bilgisayarınızı korudu" uyarısı gösterir. "Ek bilgi" → "Yine de çalıştır".

## Kullanım

- **Tıkla:** görev panosu (satır: check-in, sağ tık / basılı tut: geri al)
- **Tut, fırlat:** düşer ve seker
- **Ctrl+Alt+K:** hızlı yazma ("antrenman yaptım, 30 şınav")
- **Tepsi ikonu:** göster/gizle, giriş/çıkış, ses, ayarlar, çıkış
- **Çılgın mod** (ayarlardan kapanır): pencerelerin üstünde dolaşır; aksayan görevler canavar olur, check-in yapınca keser
- Tam ekran uygulama, oyun ve sunumda kendiliğinden gizlenir

## Mimari

Davranış saf TypeScript'te ve Vitest ile testli; Tauri/Rust ince bir katman.

| Yer | İçerik |
| --- | --- |
| `src/character/` | Durum makinesi, fizik, hareket, görsel taklitler, pencere platformları |
| `src/quests/`, `src/talk/`, `src/scroll/` | Zırh, seri, nöbet, mesaj sıklığı, parşömen kuralları |
| `src/auth/`, `src/api/` | OAuth 2.1 + PKCE akışı; 401 → refresh yapan istemci |
| `src/game/` | Kuralları React'e bağlayan hook'lar |
| `src-tauri/src/` | Katman penceresi ve tıklama geçirgenliği, tepsi, loopback + anahtar zinciri, tam ekran ve pencere algılama |

Token'lar Windows Credential Manager'da durur ve yalnızca `pixelsquire*.vercel.app` ile `localhost` adreslerine gönderilir.
Sprite ve sahneler build sırasında `apps/web/public/sprites`'tan kopyalanır (tek kaynak).

CI yalnızca lint, typecheck, test ve Vite build çalıştırır; Rust derlemesi ve `cargo test` lokaldedir:

```bash
cd apps/desktop/src-tauri && cargo test
```
