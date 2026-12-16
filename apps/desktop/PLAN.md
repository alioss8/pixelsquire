# PixelSquire Desktop — masaüstü pet planı

Masaüstünde yaşayan pixel şövalye. Ekranın altında ve pencerelerin üstünde dolaşır, görevlerini gösterir, check-in yapınca sevinir, aksayan görevleri canavar olarak kovalar, nöbet tutar, gece kamp ateşinin başında uyur, pazar akşamı haftalık değerlendirmeyi parşömenle getirir. 8-bit sesleri var.

Bu dosya Claude Code için yazıldı. **Tek ajan, sırayla:** her kilometre taşı ayrı bir oturum + ayrı branch + ayrı PR. Taş bitince dur, özet ve PR metnini ver. Kurallar: kökteki `CLAUDE.md`.

---

## Kararlar (değiştirme, sorun çıkarsa not düş)

| Konu | Karar |
| --- | --- |
| Kabuk | **Tauri v2** (Rust kabuk + Vite/React/TS arayüz). Electron değil: sürekli açık duracak, hafif olmalı |
| Konum | `apps/desktop`, monorepo'da; `packages/shared` kullanılabilir |
| Platform | Önce Windows (geliştirici Windows'ta). macOS/Linux kırılmasın ama test edilmesi şart değil |
| Pencere | Şeffaf, çerçevesiz, her zaman üstte, görev çubuğunda görünmeyen, **birincil ekranın tüm çalışma alanını kaplayan katman** (görev çubuğu hariç). Zemin = alt kenar. Şövalyenin, panelin, balonların ve canavarların üstü hariç tıklamalar arkaya geçer (`set_ignore_cursor_events`, imleç konumuna göre aç/kapat). Tam ekran katman M7'deki pencere tırmanışı için baştan böyle; şerit yapıp sonra yeniden yazmayalım |
| Çizim | Mevcut sprite'lar: `apps/web/public/sprites/{idle,walking,happy,sad,talking}.png`, kare 96×96, kare sayısı idle 9, walking 8, happy 9, sad 9, talking 9. Ekranda 2× ölçek, `image-rendering: pixelated`. Örnek çizim kodu: `apps/extension/src/content/index.ts` |
| Eksik animasyonlar | Uyku, oturma, düşme, nöbet için yeni çizim yok: mevcut sprite'larla taklit et (uyku = idle yavaş + pixel "Zz"; düşme = idle + döndürme; nöbet = idle + küçük pixel kalkan SVG'si; zırh = CSS filtresi). Hepsi `src/character/visuals.ts`'te tek yerde, ileride gerçek sprite ile değiştirilebilsin. Telif hakkı olan karakter/çizim kullanma; çizimler özgün olsun |
| Giriş | **OAuth 2.1 + PKCE, loopback yönlendirme** (RFC 8252): uygulama sistem tarayıcısını açar, `http://127.0.0.1:<rastgele port>/callback` dinler, kodu `/api/oauth/token`'da değiştirir. Masaüstü istemcinin CIMD belgesi bizim sitede durur |
| Veri | Web'in REST API'si (`/api/v1/*`), OAuth access token'ıyla. 401 → refresh → yine 401 → yeniden giriş |
| Token saklama | Önce işletim sistemi anahtar zinciri (Rust `keyring` crate); olmazsa `tauri-plugin-store` + not düş |
| Ses | **8-bit, dosyasız:** Web Audio ile kodda sentezlenir (jsfxr tarzı, kendi küçük sentezleyicimiz `src/audio/sfx.ts`). Sesler: adım yok (rahatsız eder); zıplama/düşme, yere çarpma, kesme, check-in melodisi, hedef doldu, seviye atlama fanfarı, balon bip, üzgün iniş, parşömen açılma. Varsayılan ses kısık; sessiz modda ve uyku saatlerinde çalmaz |
| Sahneler | Mevcut arka planlar: `apps/web/public/sprites/scene-camp.png` (gece kamp ateşi + çadır, 1254²), `scene-forest.png` (gündüz orman, 2508×1254), `scene-castle.png`, `public/scenes/layer-*.png` (kale katmanları). Şeffaf değiller: **çerçeveli sahne kartı** olarak kullan (pixel çerçeveli, köşeleri yuvarlatılmamış kart). Görev panosu arka planı gündüz orman / gece kamp; uyku kartı = kamp sahnesinden kırpılmış ateş + çadır bölümü; parşömen = kale |
| Durum makinesi ve fizik | Saf TS, Vitest ile testli (`src/character/machine.ts`, `src/character/physics.ts`). React sadece çizer |
| Tıklama geçirgenliği (M1) | Ön yüz tıklanabilir dikdörtgenleri bildirir, Rust imleci 30 ms'de bir yoklayıp geçirgenliği açar/kapatır ve konumu `cursor` olayıyla geri yollar |
| Sprite kopyası (M1) | Vite eklentisi build/dev sırasında `apps/web/public/sprites`'tan `public/sprites`'a kopyalar (git dışı). CI'daki `pnpm turbo build` yalnızca Vite derler, Rust derlemez |
| Uygulama ikonu (M1) | Kendi `idle.png` sprite'ımızın ilk karesinden üretildi |
| Ayar saklama (M2) | `localStorage` (ayar penceresi aynı origin'de). Token'lar buraya yazılmaz; anahtar zincirinde durur |
| Saklambaç durumu (M2) | Plandaki durum listesine `peek` eklendi |
| Token saklama (M3) | `keyring` 3 (Windows Credential Manager); `tauri-plugin-store` yedeğine gerek olmadı |
| İzinli API adresleri (M3) | Token'lar yalnızca `pixelsquire*.vercel.app` ve `localhost`/`127.0.0.1` adreslerine gider (ayar + http izin kapsamı). Başka alan adına taşınırsa `flow.ts` ve `capabilities/default.json` güncellenmeli |
| Geliştirmede API (M3) | `VITE_API_BASE=http://localhost:3000 pnpm --filter desktop tauri dev` veya ayarlar penceresi |
| Panel kapanışı (M4) | Dışarı tıklama arkadaki pencereye geçtiği için panel, pencere odağı kaybedince (`blur`), Esc ile ya da ✕ ile kapanır |
| Dünkü kaçırılanlar (M4) | Günde bir kez, uyku saati dışında; yalnızca dünden önce/dün eklenmiş günlük görevler sayılır |
| Seviye atlama (M4) | Son görülen seviye yerelde saklanır; web/Claude'dan kazanılan seviye de kutlanır |
| Nöbette mesaj (M5) | Nöbet ve uyku sırasında kendiliğinden mesaj gelmez; ilk mesaj açılıştan ~3 dk sonra |
| Tek kopya (M5) | `tauri-plugin-single-instance` eklendi: otomatik başlatma + elle açma iki şövalye çıkarmasın |
| Ayar penceresi (M5) | Ayrı normal pencere; değişiklik anında kaydedilir ve `settings-changed` olayıyla bildirilir |
| Parşömen günü (M6) | Yalnızca pazar 20:00–24:00 (uyku saatinden önce); pazartesi sunucu yeni haftayı anlatır. Geliştirmede `VITE_FORCE_SCROLL=1` |
| Oturma tetiği (M7) | Klavye dinlenmez (gizlilik); aktif pencere 30+ sn değişmediyse bazen tırmanıp oturur |
| Tırmanma (M7) | Pencerenin altına yürüyüp tek dikey sıçrayışla çıkar. Başlıksız, araç, tıklanamaz, küçültülmüş ve kabuk pencereleri platform sayılmaz |
| Canavarlar (M7) | Kesilen canavar o gün geri gelmez (durum hâlâ 'aksıyor' olsa da); uyku kartı açıkken gizlenir |
| Boyut | Ayarlarda Küçük (varsayılan, ×0,6) / Orta (×0,8) / Büyük (×1 = eski 2× ölçek). Yalnızca tam sayı ölçek üç boyuta yetmiyor (%100 ekranda 2× ile 1× arasında değer yok), bu yüzden sprite pikseli **fiziksel ekran pikselinin en yakın yarım katına** oturtulur: %100 → 1 / 1,5 / 2; %125 → 1,5 / 2 / 2,5; %150 → 2 / 2,5 / 3. Küçük, ekran ölçeklemesine göre eski boyutun %50–67'sidir. Yarım katlarda bulanıklık olmaz (`pixelated`) ama piksel genişlikleri dönüşümlü 1–2 px değişir |
| Boyutla küçülenler | Gövde/tıklama kutusu, platformlar, saklanma mesafesi, canavarlar (boy, aralık, vuruş mesafesi) ve şövalyenin efektleri (`metricsFor`, `src/character/sprites.ts`). Balon, panel, uyku kartı, yürüme hızları ve imleç yakınlık yarıçapı değişmez |

Tauri eklenti adlarını ve API'lerini yazmadan önce güncel Tauri v2 belgelerinden doğrula (opener, store, http, global-shortcut, autostart, positioner; tepsi ikonu çekirdekte).

---

## Ali'ye kalanlar

- [ ] `feat/desktop-server` için PR aç ve merge et (prod'da masaüstü girişi M0 yayına çıkmadan çalışmaz). Sonra prod'da `/clients/desktop.json`'ı tarayıcıda aç.
- [ ] Elle dene (M2): tut-fırlat, imleci hızlı yaklaştırınca kalkan, gece uyku kartı, 10 dk bekleyince saklambaç, tam ekran video/oyunda saklanma, sesler.
- [ ] Gerçek giriş (M3): M0 merge olduktan sonra prod'a giriş yap, uygulamayı kapatıp aç (giriş hatırlanmalı).
- [ ] Refresh denemesi (M3): lokalde `apps/web/lib/oauth.ts` içindeki `ACCESS_TTL_MS`'i geçici 30 sn yapıp bekle; panel hâlâ açılmalı. Sonra geri al.
- [ ] Prod'da dene (M4): check-in, sağ tıkla geri al, kutlama ve zırh rengi.
- [ ] Prod'da dene (M5): Ctrl+Alt+K ile 'antrenman yaptım', nöbet/uyku saatlerini değiştir, kapatıp aç (korunmalı), 'Windows ile başlat' (kurulu sürümde).
- [ ] Kurulum dosyası (M6): diğer programları kapatıp `pnpm --filter desktop tauri build` çalıştır, kur, giriş + görevler + parşömeni dene.
- [ ] Elle dene (M7): pencerelerin üstüne bırak, pencereyi taşı/küçült (düşmeli), aksayan göreve check-in yap (canavar kesilmeli), ayarlardan çılgın modu kapat.
- [ ] Haftalık değerlendirme gerçek Gemini ile hiç denenmedi (M0): parşömeni lokalde ya da prod'da bir kez açıp metni kontrol et.
<!-- ali -->

---

## [x] M0 — Sunucu hazırlığı (`apps/web`)

> **Not:** `feat/desktop-server` branch'inde tamamlandı ve push edildi; `gh` kurulu olmadığı için PR açılmadı.

**Branch:** `feat/desktop-server`

1. **Masaüstü istemcisinin CIMD belgesi:** `apps/web/app/clients/desktop.json/route.ts` (veya `public/clients/desktop.json`) şu JSON'u sunsun:
   `{ "client_id": "<origin>/clients/desktop.json", "client_name": "PixelSquire Desktop", "redirect_uris": ["http://127.0.0.1/callback"], "grant_types": ["authorization_code","refresh_token"], "response_types": ["code"], "token_endpoint_auth_method": "none" }`
   `client_id` alanı istekteki origin'den üretilsin (prod: `https://pixelsquire-gamma.vercel.app/clients/desktop.json`).
   **Kendi istemcimiz için ağ isteği yok:** `client_id` bizim origin'imizin `/clients/desktop.json`'ı ise (`lib/oauth-client.ts` → `loadClient`) belgeyi fetch etmeden aynı kaynaktan (tek bir fonksiyon) üret. Böylece lokalde `http://localhost:3000` ile de çalışır ve SSRF kuralı gevşetilmez. Başka her `client_id` için mevcut kurallar aynen geçerli.
2. **Loopback port kuralı** (`lib/oauth.ts` → `validateClientMetadata`): kayıtlı redirect `http://127.0.0.1/...` veya `http://[::1]/...` ise ve portsuzsa, istekteki redirect'in **sadece portu** farklı olabilir (şema, host, yol, sorgu birebir aynı). Başka hiçbir gevşeme yok. `https`'li ve normal adreslerde birebir eşleşme aynen kalır. Testler: port farklı → kabul; yol farklı → red; `localhost` adı → red; `http://evil.com` → red.
3. **REST, OAuth token'ı kabul etsin:** `lib/auth.ts`'e `authenticateRequest(request)` ekle: cihaz token'ı (noktalı) **veya** OAuth access token'ı (`lib/oauth-token.ts` → `verifyAccessToken`) kabul eder, `{ userId, timezone, user, deviceId: string | null }` döner. Masaüstünün kullanacağı route'ları buna geçir: `GET /goals`, `GET /goals/history`, `POST/DELETE /goals/[id]/checkin`, `GET /messages/next`, `POST /intent`, `GET /me/summary`. `deviceId` gerektiren yerlerde (push vb.) OAuth ile gelince düzgün 400 dön. Mevcut davranış bozulmasın.
4. **Haftalık değerlendirme uç noktası:** `GET /api/v1/coach/weekly-review` → `weeklyHistory` + `WEEKLY_REVIEW_PROMPT` ile Gemini'den (`gemini-flash-lite-latest`, 30 sn zaman aşımı) metin üretir, `{ weekStart, text }` döner. Aynı kullanıcı için aynı hafta tekrar istenirse yeniden üretme: basit önbellek (yeni tablo `WeeklyReview { userId, weekStart, text, createdAt }`, unique `userId+weekStart`; migration geriye uyumlu).

**Kabul:** testler yeşil (loopback kuralı, `authenticateRequest` için saf kısımlar), mevcut ajan ve Claude bağlayıcısı çalışmaya devam ediyor.

---

## [x] M1 — Tauri iskeleti ve yürüyen şövalye

> **Not:** Tauri 2.13 kabuk, çalışma alanı katmanı, tıklama geçirgenliği, tepsi ve yürüyen şövalye hazır; derlenip açıldı. Görsel/tıklama davranışı elle denenmeli.

**Branch:** `feat/desktop-shell`

- `apps/desktop`: Tauri v2 + Vite + React + TS. `package.json`'da `dev`, `build`, `lint`, `typecheck`, `test` script'leri; turbo görevlerine katılsın. **CI'da Rust derlemesi yok** (yavaş): CI sadece lint/typecheck/test çalıştırır; `tauri build` lokalde.
- Pencere: şeffaf, çerçevesiz, her zaman üstte, `skipTaskbar`, birincil ekranın tüm çalışma alanını (görev çubuğu hariç) kaplayan katman; zemin alt kenar.
- Tıklama geçirgenliği: varsayılan geçirgen; imleç şövalyenin kutusuna girince tıklanabilir yap (Rust tarafında imleç konumunu ~30 ms'de bir yokla veya ön yüzden bildir).
- Sprite çizici: `Sprite` bileşeni (sprite adı, kare sayısı, fps, yön/aynalama, ölçek). Sprite'ları build sırasında `apps/web/public/sprites`'tan kopyala (tek kaynak).
- Şövalye zeminde ekranın bir ucundan diğerine yürüsün, uçta dönsün.
- Tepsi ikonu: Göster/Gizle, Çıkış.

**Kabul:** `pnpm --filter desktop tauri dev` ile şövalye ekranın altında yürüyor, ekranın geri kalanı normal kullanılabiliyor (şeffaf alana tıklayınca arkadaki pencere tıklanıyor), tepsiden kapanıyor. Boşta CPU kullanımı düşük (çizim `requestAnimationFrame`, sprite kareleri ~10 fps).

---

## [x] M2 — Karakter motoru: davranış, fizik, nezaket

> **Not:** Saf makine/fizik (30'dan fazla test), tut-fırlat, uyku kartı, saklambaç, tohumlu devriye, tam ekranda saklanma ve 8-bit sentezleyici hazır. Uyku sahnesi headless tarayıcıda doğrulandı.

**Branch:** `feat/desktop-character`

- `machine.ts` (saf, testli): durumlar `patrol | idle | sharpen | sleep | lookAtCursor | guard | celebrate | sad | talk | dragged | falling`. Girdiler: saat (yerel), son etkileşimden geçen süre, imleç uzaklığı/hızı, olaylar (checkIn, streakBroken, message, dragStart, dragEnd, guardStart/End). Örnek kurallar: 23:00–07:00 → `sleep` (tıklanınca uyanır, 10 sn sonra yine uyur); 2 dk etkileşim yok → `sharpen`; imleç yakın → `lookAtCursor`, hızlı yaklaşırsa kalkan kaldırır; aksi halde `patrol`/`idle` arası rastgele (tohumlu rastgele, test edilebilsin).
- `physics.ts` (saf, testli): sürükle-bırak; bırakınca yerçekimiyle düşer, zemine çarpınca 1–2 kez seker, `idle`'a döner; ekranın dışına fırlatılamaz (kenarlardan seker).
- Sürükleme sırasında pencere tıklanabilir kalsın.
- **Tam ekranda saklan:** Windows'ta `SHQueryUserNotificationState` (tam ekran/D3D/sunum) ~5 sn'de bir; tam ekranda gizle, çıkınca göster. Diğer platformlarda no-op.
- `visuals.ts`: eksik animasyonların taklitleri (yukarıdaki tablo).
- **Uyku kartı:** uyku saatinde şövalye sağ alt köşede açılan küçük kamp sahnesi kartına (≈ 260×180, kamp sahnesinin ateş+çadır kırpımı, ateşe CSS titreme) yürür, ateşin başında uyur, Zz'ler uçar. Tıklayınca uyanır, karttan çıkar.
- **Saklambaç:** 10 dk etkileşim yoksa ara sıra ekranın sol/sağ kenarına gidip kafasını uzatır (yarısı ekran dışında), imleç yaklaşınca saklanır.
- **Sesler:** `src/audio/sfx.ts` sentezleyici + olaylara bağla (düşme, çarpma). Ses aç/kapa tepsi menüsünde.

**Kabul:** durum makinesi ve fizik için en az 15 test; elle denemede tut-fırlat, uyku, imlece bakma, tam ekranda saklanma çalışıyor.

---

## [x] M3 — Giriş (OAuth loopback)

> **Not:** PKCE + loopback girişi, anahtar zinciri, 401→refresh istemcisi ve giriş balonları hazır; akış birim testlerle doğrulandı, gerçek tarayıcı girişi henüz denenmedi.

**Branch:** `feat/desktop-auth`

- Tepsi menüsü: "Giriş yap" / "Çıkış yap".
- Akış: PKCE (S256) verifier/challenge üret → 127.0.0.1'de rastgele portta tek kullanımlık HTTP dinleyici → sistem tarayıcısında `<API>/oauth/authorize?...client_id=<API>/clients/desktop.json&redirect_uri=http://127.0.0.1:<port>/callback&state=...` → `state` kontrolü → `/api/oauth/token` → token'ları sakla → tarayıcıya "Giriş tamam, bu sekmeyi kapatabilirsin" sayfası.
- API istemcisi: her istekte Bearer; 401 → refresh (rotation: yeni refresh token'ı kaydet) → yine 401 → çıkış + "Tekrar giriş yap" balonu.
- API adresi ayarlanabilir (varsayılan prod), geliştirmede `http://localhost:3000`.
- Giriş yokken şövalye yine yürür, tıklanınca "Önce giriş yapalım, kral!" balonu.

**Kabul:** prod'a giriş yapılıyor, uygulama yeniden açılınca giriş hatırlanıyor, refresh çalışıyor (access token süresini testte kısaltarak dene).

---

## [x] M4 — Görev panosu, kutlama, zırh

> **Not:** Görev panosu (check-in, not, sağ tık/basılı tut ile geri al), konfeti, zırh kademesi, seri ateşi, XP çubuğu ve dünkü kaçırılanlar için teselli hazır; sahte API ile tarayıcıda doğrulandı, prod'da henüz denenmedi.

**Branch:** `feat/desktop-quests`

- Şövalyeye tıklayınca üstünde pixel çerçeveli panel (arka plan gündüz orman, 21:00 sonrası kamp sahnesi; okunabilirlik için yarı saydam koyu katman): bugünün görevleri, dönem ilerlemesi ("bu hafta 2/4", "1/3 bugün"), seri. Satıra tıklayınca check-in (opsiyonel not alanı), sağ tık/uzun basınca geri al. Panel dışına tıklayınca kapanır.
- Check-in → `celebrate` + küçük pixel konfeti; hedef dolduysa daha büyük kutlama.
- Seri bozulduysa (sabah ilk açılışta, dünkü günlük görevlerden yapılmayan varsa) → `sad` + teselli balonu.
- **Zırh kademesi** (saf, testli): seviye 1–4 temel, 5–9 bronz, 10–19 gümüş, 20+ altın (CSS filtre/renk kaydırma). Seviye atlayınca kutlama + balon.
- **Seri ateşi:** herhangi bir görevde seri ≥ 7 → şövalyede parıltı.
- Küçük XP çubuğu (panelde).
- Sesler: check-in melodisi, hedef doldu, seviye atlama fanfarı, üzgün iniş.

**Kabul:** panelden check-in/geri al prod'da çalışıyor, kutlama ve zırh kademesi görünüyor; zırh/seri kuralları testli.

---

## [x] M5 — Konuşma, nöbet, hızlı yazma, ayarlar

> **Not:** Balonlar, nöbet blokları, Ctrl+Alt+K hızlı yazma ve ayarlar penceresi (autostart dahil) hazır; kurallar testli, arayüz tarayıcıda sahte API ile doğrulandı.

**Branch:** `feat/desktop-talk`

- **Konuşma balonları:** `GET /api/v1/messages/next` ile saatte en fazla 1–2 kez (ayarlanabilir); `talk` animasyonu; balon 8 sn sonra kaybolur. Sessiz modda yok.
- **Nöbet modu:** ayarlanan bloklar (varsayılan hafta içi 09:30–13:00) boyunca `guard`; blok bitince "Mola, kral!" balonu. Blok başında "Nöbet başladı" balonu.
- **Hızlı yazma:** genel kısayol (varsayılan Ctrl+Alt+K) → şövalyenin üstünde küçük giriş kutusu → `POST /api/v1/intent` (ör. "antrenman yaptım, 30 şınav") → sonuca göre `celebrate` veya "anlayamadım" balonu.
- **Ayarlar penceresi** (tepsiden): API adresi, nöbet blokları, uyku saatleri, mesaj sıklığı, kısayol, Windows ile başlat (autostart), sessiz mod.

**Kabul:** kısayolla check-in prod'da çalışıyor, nöbet ve uyku saatleri ayarlardan değişiyor ve uygulama yeniden açılınca korunuyor.

---

## [ ] M6 — Pazar parşömeni ve paketleme

> **Not:** Kod, testler ve README hazır. Kurulum dosyası **henüz üretilmedi**: `tauri build`, bellek azaldığı için yarıda durduruldu. Parşömen akışı sahte API ile doğrulandı.

**Branch:** `feat/desktop-scroll`

- Pazar 20:00 (yerel) sonrası ilk açılışta/o anda: şövalye elinde pixel parşömenle yürüyerek gelir, balon "Haftanın raporu hazır". Tıklayınca kale sahnesi arka planlı kartta parşömen açılır (açılma animasyonu + ses), içinde `GET /api/v1/coach/weekly-review` metni. Aynı hafta tekrar gösterme (yerelde hafta anahtarı).
- `pnpm --filter desktop tauri build` ile Windows kurulum dosyası (NSIS/MSI). İmzasız olabilir; README'de SmartScreen uyarısını not et.
- Kök `README.md`'ye kısa "Desktop pet" bölümü + `apps/desktop/README.md` (kurulum, geliştirme, mimari: makine/fizik saf TS, Tauri ince katman).

**Kabul:** kurulum dosyası oluşuyor, kurulup açılınca giriş + görevler + parşömen çalışıyor.

---

## [x] M7 — Çılgın mod: pencere tırmanışı, görev canavarları

> **Not:** Pencere üstünde yürüme/düşme, tırmanma, oturma ve görev canavarları hazır; `platforms.ts` testli, platform ve canavar kesme tarayıcıda sahte veriyle doğrulandı. Gerçek pencereler üzerinde elle denenmedi.

**Branch:** `feat/desktop-chaos`

Ayarlarda "Çılgın mod" anahtarı (varsayılan açık). Kapalıyken şövalye sadece zeminde kalır.

- **Pencere tırmanışı (Windows):** Rust tarafında görünür üst düzey pencerelerin dış sınırları (`EnumWindows` + `DwmGetWindowAttribute(DWMWA_EXTENDED_FRAME_BOUNDS)`, küçültülmüş/gizli/araç pencereleri ve kendimiz hariç, z-sırasıyla) ~200 ms'de bir ön yüze bildirilir. Fizik motoru bunları **platform** olarak kullanır: şövalye pencere üst kenarlarında yürür, kenardan düşer, alttaki pencere taşınır/küçültülürse düşer. Bir pencerenin üst kenarı başka pencerenin altında kalıyorsa o kısım platform sayılmaz. Saf kısım (`platforms.ts`: pencere listesi → yürünebilir kenar parçaları) testli.
- **Pencerede oturma:** kullanıcı 30+ sn boyunca aynı pencerede yazıyorsa (aktif pencere değişmiyorsa) bazen o pencerenin üst kenarına tırmanıp oturur ve izler.
- **Görev canavarları:** `GET /api/v1/goals/history`'deki `status === "aksıyor"` olan her görev için ekranın sağ kenarında küçük **pixel balçık canavarı** (kodla çizilmiş özgün 16×16 SVG/canvas, 3× ölçek, zıplama animasyonu; üstüne gelince görev adı). En fazla 3 canavar. O görev için check-in yapılınca şövalye canavara koşar, kılıç savurur (happy sprite + kesme yayı efekti + ses), canavar "puf" diye pixel parçacıklarına dağılır. Canavarları saatte bir yenile.
- Tam ekranda yine her şey saklanır; çılgın mod nezaket kurallarını delmez.

**Kabul:** Windows'ta pencerelerin üstünde yürüyüp düşüyor; aksayan bir göreve panelden check-in yapınca canavar kesiliyor; `platforms.ts` testli.

---

## Claude Code'a verilecek komutlar (sırayla, her biri ayrı oturum)

Her taştan önce `/clear`. Önce `main`'i güncelle (`git checkout main && git pull`).

1. `apps/desktop/PLAN.md` dosyasındaki M0'ı uygula. CLAUDE.md kurallarına uy. Bitince testleri çalıştır, dur, özet + PR başlığı + PR açıklamasını ayrı bloklar halinde ver.
2. Aynı komut, M1 için. (M0 merge edildikten sonra)
3. … M2, M3, M4, M5, M6, M7.

Bir taş çok büyük gelirse ajan önce alt adımlara bölüp ilk alt adımda durabilir.

## Geliştiricinin elle yapacakları

- Rust kurulumu: `rustup` (rustup.rs) + "Visual Studio C++ Build Tools" (Desktop development with C++). WebView2 Windows 11'de hazır.
- Her taştan sonra uygulamayı açıp elle dene, PR'ı merge et.
- M0 merge olunca prod'da `/clients/desktop.json`'ı tarayıcıda aç, JSON görünüyor mu bak.
