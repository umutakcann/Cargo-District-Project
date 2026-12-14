# SP-Q · 3.40.0 · TASARIM-1 — Design Pack V1 entegrasyonu

## Amaç
Dışarıda (GPT) üretilen **Cargo District Design Pack V1**'i oyuna bağlamak: ürün/mahsul görselleri, arayüz ikonları ve uygulama ikonu adayları.
Kapsam dar tutuldu: oynanış, kayıt biçimi ve denge değişmedi.

## Yapılanlar
- **Paket olduğu gibi saklandı:** `art/design-pack-v1/` (originals, assets, previews, docs, manifest). Paketin entegrasyon notu `CLAUDE.md` adıyla geliyordu; ajan talimatı gibi yüklenmesin diye `INTEGRATION_BRIEF.md` olarak yeniden adlandırıldı. İçerik değişmedi.
- **Ürün ve mahsul görselleri:** paketin 512 px PNG'lerinden 128 px WebP (`src/assets/items/`, toplam ~64 KB) — `tools/design-pack.py`. `ProductIcon`/`CropIcon` artık bu görselleri `<img alt="" aria-hidden>` olarak gösteriyor (ad her yerde yazıyla da var). 3.39.0'daki elle çizilmiş semboller kaldırıldı.
- **Arayüz ikonları:** yeni üretici `tools/ui-icons.mjs` → `src/ui/uiIcons.generated.ts` + `src/ui/icons.tsx`. Paketin 19 ikonu ilgili adlara bağlı (İnşa, Sözleşmeler, Filo, Şirket, Depo, Tarla, Para, İtibar, Saat, Ayarlar, Gelen kutusu, Duraklat, Oynat, Paylaş, Kapat, Geri, Bilgi, Yol, Fotoğraf modu). Geri kalan 82 ikon aynı sade çizgi stilinde (Lucide, ISC) — el çizimi titreme kaldırıldı, set tek tip. `speed_2x` bağlanmadı: hız düğmeleri metin (1×/2×/4×).
- **Eski üreticiler kaldırıldı:** `tools/hand-icons.mjs`, `tools/symbol-icons.mjs` ve üretilmiş dosyaları (git geçmişinde duruyor). 3.39.0'daki kendi uygulama ikonu taslaklarım (`docs/ikon/app_*`) silindi.
- **Uygulama ikonu:** paketin 3 adayı (A Kamyon, B Sevkiyatçı, C Depo) vitrinde (`docs/ikon/vitrin.png`). Kullanıcı **C · Depo**'yu seçti ("bence 3").
- **Ek (aynı sürüm):** `assets/icon-only.png` (C), `assets/icon-background.png` (#061243, C'nin kenar rengi), `assets/icon-foreground.png` (C %62 — Android daire maskesinde kenarlar kesilmesin diye; %72 denendi, çimen köşeleri kesildi), `assets/splash.png` / `splash-dark.png` (2732 px). `npm run assets` ile Android (74 dosya) ve iOS (7 dosya) ikon + açılış ekranı üretildi; arka plan rengi `package.json` `assets` betiğinde `#112228` → `#061243`. Önizleme: `docs/ikon/uygulama_ikonu_C.png`. Not: `sharp` yerel modülü eksikti, `npm rebuild sharp` ile kuruldu (kilit dosyası değişmedi).
- **Unity:** paket varlıkları `unity/CargoDistrict/Assets/CargoDistrict/Art/{Items,AppIcons,UI/Icons}` altına kopyalandı. Bağlama (sprite atama, SVG içe aktarma) yapılmadı; Unity burada derlenmedi.

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 14.12.2026 · 3.40.0 (build 51) · kayıt biçimi v15 (değişmedi) |
| İstek | Kullanıcı `Cargo_District_Design_Pack_V1.zip` yükledi → oyuna entegrasyon |
| Uygulanan roller | orkestratör → geliştirici → test → gerçeklik denetimi sırayla tek ajanda; ayrı ajan çalıştırılmadı |
| Değişen dosyalar | `art/design-pack-v1/**` (yeni, paket), `src/assets/items/*.webp` (yeni, 8), `src/ui/ProductIcon.tsx`, `src/ui/PhotoMode.tsx` (CameraIcon → paket Camera), `src/ui/icons.tsx` + `src/ui/uiIcons.generated.ts` (üretilmiş), `src/ui/styles.css`, `src/ui/toy.css`, `tools/ui-icons.mjs` (yeni), `tools/design-pack.py` (yeni), `tools/ikon-vitrin.mjs`, `tools/kanit/ikon_png.cjs`, `tools/kanit/tasarim1.cjs` (yeni), `tests/ikon1.test.ts` (yeniden yazıldı, 5 test), `docs/IKON_ENVANTERI.md`, `docs/ikon/vitrin.{html,png}`, `unity/.../Art/**` (yeni), silinen: `tools/hand-icons.mjs`, `tools/symbol-icons.mjs`, `src/ui/handIcons.generated.ts`, `src/ui/symbolIcons.generated.ts`, `docs/ikon/app_*`; `package.json`/`release.json` (3.40.0 / 51) |
| Gerçekten çalıştırılan testler | `npm run typecheck` → 0 hata · `npx vitest run` → 507 geçti / 4 atlandı (74 dosya) · `npm run build:single` → tamam (7,0 MB) · `node tools/kanit/tasarim1.cjs` → sözleşme panelinde 4 ürün görseli (4'ü yüklendi), tarla çubuğunda 4 mahsul görseli, alt çubukta paket ikonları, konsol hatası 0 · `node tools/kanit/ikon_png.cjs` → vitrin |
| Çalıştırılmayanlar | Unity (varlıklar kopyalandı, bağlanmadı); cihazda görünüm; açık tema ekran görüntüsü |
| Test kısayolları | Kanıt betiği Günün Rotası şehrini kullanır, seviye 3 verilir, 400 adım ilerletilir |
| Durum | kodda var · tarayıcıda gözlendi (masaüstü Chromium); cihazda doğrulanmadı |
| Açık riskler | Ayçiçeği görselinde hafif açık renk hale var (paketteki kaynakta da var; koyu zeminde 18 px'te zor seçiliyor). Öğe görselleri 18 px'te detay kaybediyor; şekil yine ayırt ediliyor. Paket ~21 MB (originals) depoyu büyütür |
| Uygulama ikonu eki | Seçim: C · Depo · `npm run assets` → android 74 / ios 7 dosya · önizleme daire maske ve küçük boyutlarda gözlendi (görsel, cihaz değil) · Unity PlayerSettings ikonu atanmadı (evde, Unity açıkken) |
| Sonraki iş | Unity'de PlayerSettings ikonu + sprite bağlama · AYAR-1 |

Kanıt: `docs/kanit/3.40.0/tasarim_{sozlesme,tarla,filo}.png`, `docs/ikon/vitrin.png`.

## Ek · 3.40.1 (build 52) — telefona kurulum
| Alan | Kayıt |
|---|---|
| İstek | "Bana oynanabilir güncel app'i ver, iOS cihazıma ekleyeceğim, logo ve her şey çalışır olsun" |
| Yapılan | `public/` altında `apple-touch-icon.png` (180), `icon-192/512.png`, `icon-maskable-512.png` (C · Depo) ve `manifest.webmanifest`; `index.html`'e iOS ana ekran etiketleri (`apple-mobile-web-app-capable`, başlık, durum çubuğu), açılış ekranında C ikonu, tema rengi #061243. Ana menüde "Yeni Şehir" ikonunun dolu siyah görünmesi düzeltildi (`toy.css`: dolgu yalnız Oynat ikonunda). `docs/oyun/` artık ikon ve manifest dosyalarını da içeriyor; kurulum adımları `docs/oyun/NASIL_DENENIR.md` |
| Gerçekten çalıştırılan testler | `npm run typecheck` 0 hata · `npx vitest run` → 507 geçti / 4 atlandı · `npm run build:single` · yerel sunucu + Chromium iPhone 13 yatay/dikey öykünmesi: ikon/manifest 200, sayfa hatası 0, ana menü ve yeni şehir rehberi açıldı (`docs/kanit/3.40.1/`) |
| Çalıştırılmayanlar | Gerçek iPhone/Safari (WebKit burada yok); GitHub Pages açılışı (API erişimi yok, kullanıcı açacak); App Store/TestFlight |
| Durum | kodda var · emülasyonda test edildi (Chromium cihaz öykünmesi); cihazda doğrulanmadı |
| Açık riskler | iOS ana ekran uygulamasının kaydı Safari kaydından ayrı. Çevrimdışı önbellek (service worker) yok. 7 MB ilk yükleme mobil veride yavaş olabilir |

## Ek · 3.40.2 (build 53) — giriş ekranı başlık yazı tipi
| Alan | Kayıt |
|---|---|
| İstek | "Giriş ekranındaki yazının fontunu değiştir, sanki tarih oyunu fontu gibi" |
| Yapılan | `coast.css`: ana menü başlığı Georgia (serif) → oyunun kendi yazı tipi Baloo 2 ExtraBold (zaten pakette, OFL), büyük harf, katmanlı lacivert gölge; "DISTRICT" eylem rengi #48E0CE; alt yazı Nunito. Kısa ekranda (yükseklik ≤500 px, telefon yatay) başlık tek satır ve 30–40 px — iki satıra taşıp Ayarlar'ı aşağı itmesin diye |
| Gerçekten çalıştırılan testler | `npx vitest run` → 507 geçti / 4 atlandı · `npm run typecheck` 0 hata · `npm run build:single` · Chromium: iPhone 13 yatay, iPhone 13 dikey, masaüstü 1280×720 ana menü görüntüleri (`docs/kanit/3.40.1/ios_menu.png`, `menu_dikey.png`, `menu_masaustu.png`), hata 0 |
| Durum | kodda var · emülasyonda test edildi; cihazda doğrulanmadı |
| Açık riskler | Oyun içi panel başlıklarında (`coast.css` satır 17) Georgia hâlâ tanımlı ama oyun ekranında toy teması Baloo 2 ile eziyor; istenirse ayrıca temizlenir |
