# PixelSquire ⚔️

[English](README.md) · **Türkçe**

Hem senin hem de yapay zekâ asistanının kullanabildiği bir hedef takip uygulaması. Hedeflerini yazar, yaptıkça işaretlersin. Hafta bitince uygulama neyin iyi gittiğini, neyin aksadığını hesaplar; yapay zekâ da bunu sade bir dille yorumlar. **Hesabı kod yapar, model sadece yorumlar.**

**[Canlı dene](https://pixelsquire-gamma.vercel.app)** (üyelik gerekmez) · **[Koç ajanı](https://github.com/alioss8/pixelsquire-coach)** (Python, LangGraph)

![Komut çubuklu ana ekran, hedefler sayfası ve haftalık rapor](docs/images/ekranlar.png)

<sub>Telefonda ana ekran, hedefler ve haftalık rapor. Görüntülerde örnek veri var.</sub>

## Neden bakmaya değer?

- **Yapay zekânın çıktısına güvenmek yerine onu kontrol eder.** Model bir keresinde 7 günün 4'ünü "istikrarlı" saydı, oysa kurala göre %70'in altı aksamış demek. Artık oranı ve durumu sunucu hesaplıyor, bu hata da testle korunuyor.
- **Tek kural seti, dört giriş.** Web uygulaması, komut çubuğu, Claude (MCP) ve Python ajanı aynı testli fonksiyonları kullanır.
- **Kendi OAuth 2.1 sunucusu olan uzak MCP sunucusu.** 7 araç, PKCE, yenilenen token'lar ve SSRF koruması. Claude'a bağlı, her gün kullanılıyor.

## Ne yapar?

- **Hedefler:** günlük ("günde 3 başvuru"), haftalık ("haftada 4 antrenman") ya da tek seferlik. Seri, XP ve her hedefe isteğe bağlı hatırlatma saati.
- **Haftalık rapor:** her hedefin günleri, oranı ve durumu, kısa bir yapay zekâ yorumu ve pazar akşamı bildirim.
- **Komut çubuğu:** "antrenmanı yaptım" yazarsın; Gemini bunu yapılandırılmış JSON'a çevirir, uygulama her yerdeki aynı işaretleme kodunu çalıştırır.
- **Claude bağlantısı:** claude.ai'dan ya da telefondan hedefleri listeleme, ekleme, değiştirme, silme, notla işaretleme, geri alma ve haftanın geçmişini okuma.
- **Kişisel günlük:** günde bir yazı. Yapay zekâya gönderilmez, MCP'den de okunamaz.
- **Chrome uzantısı ve masaüstü şövalyesi:** yapım aşamasında, henüz yayında değil.

## Nasıl çalışır?

```
 Claude (web, telefon)          Koç ajanı (Python, LangGraph)
        │ OAuth 2.1 + PKCE              │ cihaz token'ı
        └──────────────┬────────────────┘
                       ▼
 Web uygulaması ──▶ Next.js API (/api/v1, /api/mcp)
                       │  ortak iş kuralları (lib/goals, testli)
                       ▼
        PostgreSQL · Gemini · web bildirimleri
```

## Öne çıkan kararlar

- **Kurallar veritabanından ayrı.** "Bu işaret XP kazandırır mı, hafta ne zaman başlar?" gibi sorular saf fonksiyonlarda, veritabanı olmadan test edilir.
- **Yapay zekâ yorumu yalnızca gerekince yeniden yazılır.** Yorum, rakamların ve kuralların özetiyle (hash) saklanır. Biri değişirse yeniden üretilir, değişmezse kayıtlı olan gösterilir.
- **Günlük kodda da kapalı.** Yalnızca tarayıcı oturumunu kabul eder; MCP anahtarı, OAuth, uzantı ve koç ajanı 401 alır.
- **Migration'lar yalnızca canlı dağıtımda çalışır.** Önizlemeler canlı veritabanına dokunmaz.

Teknik ayrıntılar, klasör yapısı ve Claude'a bağlama adımları [İngilizce README](README.md)'de.

## Kullanılan teknolojiler

Next.js, React, TypeScript, PostgreSQL (Neon), Prisma, Gemini API, MCP, OAuth 2.1, Vitest, GitHub Actions, Vercel, pnpm + Turborepo.

## Yerelde çalıştırma

Node.js 22+ ve pnpm 11+ gerekir.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env   # DATABASE_URL geliştirme veritabanını göstermeli
cd apps/web && npx prisma migrate dev && cd ../..
pnpm turbo dev
```

## Nasıl geliştiriyorum?

Claude Code ile çalışıyorum. Ne yapılacağına ve parçaların nasıl birleşeceğine ben karar veriyorum, her değişikliği inceleyip pull request ile birleştiriyorum. Her PR'da lint, tip kontrolü ve testler çalışıyor. Yapay zekânın uyması gereken kurallar [CLAUDE.md](CLAUDE.md) dosyasında.

---

[Ali Osman Ilık](https://github.com/alioss8) · [aliosmanilik.dev](https://www.aliosmanilik.dev/)
