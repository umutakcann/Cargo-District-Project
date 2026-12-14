# SP-P · 3.39.0 · IKON-1 İkon ve sembol sistemi

Kaynak: `docs/arastirma/RAKIP_ANALIZI_VE_GELISTIRME_PAKETI.md` §4.5 (F060–F064).
Vitrin: `docs/ikon/vitrin.png` (kaynak `docs/ikon/vitrin.html`) · Envanter: `docs/IKON_ENVANTERI.md`.

## Yapılanlar
1. **İkon envanteri (F060)** — `tools/ikon-vitrin.mjs` tüm arayüz ikonlarını (100) ve kullanıldıkları dosyaları listeler; setin dışında kalan
   5 elle yazılmış SVG (sakin yüzleri, forklift, fotoğraf makinesi, marka silueti, rehber oku) kararıyla birlikte yazılı. Kullanılmayan ikon: 0.
2. **Tek çizgi** — yeni semboller ana setle aynı ızgara (24×24), çizgi 1.9 ve aynı rough.js ayarlarıyla üretilir (`tools/symbol-icons.mjs`).
   Mevcut ikonlara dokunulmadı (ayrı tohum).
3. **Ürün ve mahsul siluetleri (F062)** — ham gıda (sepet), işlenmiş gıda (kavanoz), ticari ürün (çanta), yapı malzemesi (tuğla yığını);
   buğday, mısır, ayçiçeği, zeytin. `src/ui/ProductIcon.tsx`. Arayüzdeki 9 renkli nokta ürün sembolüyle değişti
   (sözleşme kartı ve süzgeç çipi, bina stoku, şantiye malzemesi, hat listesi, sakin kartı, inşa çubuğu); tarla çubuğunda mahsul sembolleri.
4. **Rozet kuralı (F063)** — yazıya döküldü: rozet yalnız eylem gerekiyorsa (toplanacak sipariş, araç bekleyen iş, boşta araç). Mevcut alt çubuk buna uyuyor.
5. **Alt çubukta etiket (F061)** — mevcut (`dock-label`); vitrinde gösterildi.
6. **Uygulama ikonu 3 aday (F064)** — 1024 px SVG + PNG: A kamyon önden, B Artie (kır saçlı, kulaklıklı; oyundaki anlatıcıya uyumlu sade çizim), C depo + minibüs.
   Özgün çizim, oyun paleti (#102C40, #48E0CE, #FFF5DC). Mağazaya gönderilmedi; seçim kullanıcıda.

## Unity'ye aktarılacaklar
- `SYMBOL_ICONS` yolları (`src/ui/symbolIcons.generated.ts`) → Unity'de sprite'a çevrilmeli (SVG içe aktarma ya da PNG atlası); ürün çiplerinde renkli nokta yerine sembol.
- Seçilen uygulama ikonu PNG'si Unity Player Settings → Icon.

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 14.12.2026 · 3.39.0 (build 50) · kayıt biçimi v15 (değişmedi) |
| İstek | "Hadi devam, bana ikon ve sembol örnekleri ver" → IKON-1 |
| Uygulanan roller | orkestratör → geliştirici → test → gerçeklik denetimi sırayla tek ajanda; ayrı ajan çalıştırılmadı |
| Değişen dosyalar | `tools/symbol-icons.mjs` (yeni), `src/ui/symbolIcons.generated.ts` (yeni, üretilmiş), `src/ui/ProductIcon.tsx` (yeni), `src/ui/{ContractsPanel,FleetPanel,InfoPanel,BuildUI,Residents}.tsx` (nokta → sembol), `src/ui/styles.css`, `tools/ikon-vitrin.mjs` (yeni), `tools/kanit/ikon_png.cjs`, `tools/kanit/ikon1.cjs` (yeni), `docs/IKON_ENVANTERI.md` (üretilmiş), `docs/ikon/*` (vitrin + 3 aday SVG/PNG), `tests/ikon1.test.ts` (yeni, 3 test), `package.json`/`release.json` (3.39.0 / 50) |
| Gerçekten çalıştırılan testler | `npm run typecheck` → 0 hata · `npx vitest run` → 505 geçti / 4 atlandı (74 dosya) · `npm run build:single` → tamam · `node tools/kanit/ikon1.cjs` → sözleşme panelinde 4 ürün sembolü, tarla çubuğunda 4 mahsul sembolü, konsol hatası 0 · `node tools/kanit/ikon_png.cjs` → 3 aday PNG + vitrin |
| Çalıştırılmayanlar | Unity; cihazda ikon görünümü; mağaza A/B testi (yayın sonrası) |
| Test kısayolları | Kanıt betiği Günün Rotası şehrini kullanır, seviye 3 verilir, 400 adım ilerletilir |
| Durum | kodda var · tarayıcıda gözlendi (masaüstü Chromium); cihazda doğrulanmadı |
| Açık riskler | "Ticari ürün" çanta sembolü arayüzdeki ShoppingBag ikonuna benzer (renkle ayrılıyor). `tools/hand-icons.mjs` yeniden çalıştırılırsa ikon kümesi değiştiği için bazı mevcut ikonların el çizimi biraz değişir (tohum kayması) — bu turda çalıştırılmadı |
| Sonraki iş | Uygulama ikonu seçimi (kullanıcı) → `assets/icon.png` + `npm run assets` · AYAR-1 ayarlar yeniden düzeni |
