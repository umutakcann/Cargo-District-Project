# Cargo District 3.4.0 — Canlı Şehir doğrulaması ve dünya yenilemesi

27.10.2026 · build 17 · kayıt biçimi v11 (değişmedi)

Bu sürüm, kullanıcının gönderdiği Cargo-District-v3.3.0.zip içindeki Kaynak klasöründen devam eder. 3.3'te yazılan
Canlı Şehir ekranı, sevkiyat takibi ve hareketli trafik ilk kez gerçek tarayıcıda (Chromium + SwiftShader, WebGL açık)
çalıştırıldı; bulunan hatalar düzeltildi. Ardından kıyı/deniz, bulutlar, yayalar ve binalar üzerinde çalışıldı.

Bütün tarayıcı testleri **emülasyondur** (Chromium + SwiftShader yazılım GPU'su, 896×414 @2x telefon yatay görünümü).
Gerçek telefonda, gerçek GPU'da test edilmedi; kare hızı (FPS) gerçek cihaz değeri değildir.

## 1. 3.3 doğrulaması ve düzeltilen hatalar

Yeni paket `tests/e2e/living_city.py` arayüzü gerçekten tıklayarak çalıştırır:
Sözleşmeler → Kabul et → Aktif → Ata; Şirket → Canlı Şehir; sevkiyat kartındaki Kaynak / Araç / Hedef düğmeleri;
araç bilgi kartı; teslimat sırasında kaydet → sayfayı yenile → Devam et → teslimatın bitmesi.

Bulunan ve düzeltilen hatalar:

| Hata | Kanıt | Düzeltme |
|---|---|---|
| Trafik araçları asfaltın içine gömülüydü (tekerler y=0, asfalt üst yüzü y=0,04) | yakın ekran görüntüsü, e2e ölçümü | `ROAD_TOP = 0.04` |
| Trafik araçları park alanındaki aynı modellerden %19 küçüktü (0,34 / 0,42) | e2e ölçeği karşılaştırması | `TRAFFIC_CAR_LENGTH = 0.42` (park alanıyla aynı); takip mesafesi yeni boya göre |
| Telefonda (düşük grafik + az kalabalık) haritada yalnız 3 sivil araç vardı; ekranda araç neredeyse hiç görünmüyordu | `__cd` ölçümü | Bütçe 6/12/20 → 10/18/28; görüş alanından çok uzaklaşan araç ekranın hemen dışındaki bir yoldan yeniden girer (aynı sayıyla ekranda trafik) |
| Canlı Şehir'deki "0 Sakin" yanıltıcıydı (yalnız oyuncunun mahallesini sayıyor) | ekran görüntüsü | Etiket "Mahallendeki sakin" |

Doğrulananlar (hata çıkmadı): yolculuk düğmeleri doğru nesneyi seçiyor, paneli kapatıyor, bilgi kartını açıyor;
düğmeler ≥ 44 px; ekran yatayda taşmıyor; araç bilgi kartında aynı yolculuk kartı var; teslimat ortasında kaydedilen
şehirde sözleşme, araç durumu, yük (10 birim ham gıda) ve konum yüklemeden sonra aynı, oyun sürünce teslimat
tamamlanıyor. Kayıt biçimi değişmedi; eski kayıtlar ve geçiş testleri (`save_slots`) olduğu gibi.

## 2. Yeni görüntüler (hepsi oyunun içinde çalışan gerçek modeller ve animasyonlar)

**Doğal kıyı ve hareketli deniz** (`src/render/coast.ts`, `seaShader.ts`, `worldRenderer.ts`)
- Eski deniz, çimle çevrili 26 birimlik bir dikdörtgendi; uzaktan bakınca kenarları ve zeminin bittiği beyaz köşe
  görünüyordu. Şimdi deniz zeminin doğu kenarına kadar uzanıyor; zemin 420 birime büyütüldü.
- Limanın beton rıhtımı düz kalıyor; iki ucundan sonra kıyı koy ve burunlar çiziyor (aynı eğri JS'de ve
  gölgelendiricide). Kumsal şeridi kuru kum → ıslak kum → su altı eğimiyle yapıldı.
- Deniz yüzeyi zamanla kabarıp çekiliyor; su kumla buluştuğu çizgide kumsal boyunca ileri geri gidiyor ve ön cephesinde
  köpük oluşuyor. Duraklatınca durur, "Hareketi azalt"ta donar.
- Burunlarda kaya kümeleri (çevresinde köpük halkası), kumsal sırtında palmiye grupları, kuzey burnunda deniz feneri
  (gece dönen ışık), açıkta konteyner gemisi, kargo gemisi, römorkör, yelkenli ve balıkçı teknesi (dümen suyu izi,
  dalgayla iner kalkar).
- Modeller: palmiye (3), fener, konteyner gemisi kullanıcının Tripo modelleri; tekneler Kenney Watercraft Pack (CC0).
- Açık denizdeki beyaz köpük beneklerinin yoğunluğu azaltıldı (uzaktan beyaz leke gibi görünüyordu).
- Yol ve kanal uzantıları haritanın görünen kenarına kadar uzatıldı; denize giden yol uzantısı kıyıda kesilir.

**Bulutlar** (`src/render/weather.ts`)
- Eskiden bulutlar zoom 9'un altında görünmüyordu; oyunda neredeyse hiç fark edilmiyordu.
- Şimdi her bulutun yere düşen yumuşak gölgesi her yakınlıkta şehrin üstünden rüzgârla kayıyor. Bulutun kendisi
  uzaklaştıkça beliriyor. Bulutlar kameranın baktığı yerin çevresine sarılıyor; kenara gelen bulut küçülerek kayboluyor.
- Bulutlu havada gölge koyu, açık havada hafif; hava efektleri kapalıyken hiç yok; duraklatınca duruyor.
- Çizim: 3 örnekli çizim (alt katman, üst katman, gölge); eskiden her bulut parçası ayrı çiziliyordu.

**Yayalar** (`src/render/walkers.ts`, `tools/prepare-walkers.mjs`)
- Prosedürel kapsül figürlerin yerine Kenney "Mini Characters" (CC0) iskeletli modelleri ve onların kendi "walk" /
  "idle" animasyonları. 8 karakter (4 erkek, 4 kadın), düşük grafikte 4.
- Animasyon GPU'da: kareler (12 yürüme, 6 bekleme) iskeletten bir kez hesaplanıp veri dokusuna yazılır, köşe
  gölgelendiricisi örnek başına kareyi okur. Karakter başına tek çizim çağrısı.
- Oran düzeltmesi: baş küçültüldü, bacak/gövde uzatıldı (oyuncak görünümünü azaltmak için); animasyon dönüşleri aynı.
- Boy 0,2 birim (kat 0,42 ≈ 3 m, araba 0,42 ≈ 4,5 m); eski figür 0,26 idi (arabayla neredeyse aynı boydaydı).
- İnşaat işçileri (kask, çekiç) eski figürlerle kalıyor.

**Binalar** (`worldRenderer.ts`, `importedProps.ts`)
- Yüksek grafikte şehir dekorundaki kutu apartmanların bir kısmı (39 bina) kullanıcının dokulu Tripo Akdeniz apartmanı
  modeliyle değiştirildi; örnek başına sıcak cephe tonu. Balkonlu iki cephe varsayılan kamera yönüne bakar.
- Orta ve düşük grafikte eski kutu apartmanlar kalır: modeli ~1.700 üçgene indirince cephe eriyor (ekran görüntüsüyle
  denendi), ~3.800 üçgende ise telefon bütçesine ağır.
- `_3` modeli denendi; sadeleştirmede pencereleri kayboldu, boş kutu gibi göründü. Kullanılmadı.

## 3. Test edilenler (bu sürümde gerçekten çalıştırılan)

- `npm run typecheck` → hata yok.
- `npm test` → 38 dosya, 324/324 (3.3: 311). Yeni: `coast.test.ts` (5), `weatherClouds.test.ts` (3),
  `walkers.test.ts` (3), `ambientCars.test.ts` +2.
- `npm run build:single` → dist-single/index.html (≈4,3 MB; 3.3: 3,82 MB).
- `node scripts/version-sync.mjs --check` → 3.4.0 (17).
- E2E (emülasyon, sırayla çalıştırıldı):
  - Yeni paketler: `living_city` 23/23, `world_v34` 18/18.
  - Tam kümenin ilk turu (`npm run e2e -- --all`): ui_blocking 25/25, boot_resilience 12/12, truck_forklift 13/13,
    v20_actions 46/46, ui_v20 132/132 geçti; water_motion 32/36 ve v20_life 21/22 kaldı. Kullanıcının teslim isteği
    üzerine tur bolum1_success'ta durduruldu.
  - water_motion: hata oyunda değil testteydi — deniz ölçüm noktası eski dikdörtgen denize göre seçiliyordu ve yeni
    kıyıda karaya düşüyordu; nokta rıhtım önüne alındı. v20_life: tek görünen mahalle yayası o anda duruyordu.
  - İkinci tur: water_motion 36/36, v20_life 22/22, save_slots 20/20, audio_scape 6/6, parking_lots 8/8.
  - Bu sürümde çalıştırılmayan paketler (12): bolum1_success, bolum2_success, paket1_v18, paket1_acceptance,
    phase1_city, touch_regression, rotation_scenarios, collections_v19, mobile_stability, mobile_v19,
    camera_gestures, depot_district. Bunlar sim/arayüz akışını sınar; bu sürümde dokunulmayan kodu kapsar, ama
    "geçti" denemez.

## 4. Kalan eksikler ve riskler

- Gerçek cihaz testi yok: iPhone/Android'de kare hızı, ısınma, bellek ölçülmedi. Yeni yükler: kıyı (yüksek grafikte ≈70 bin üçgen —
  çoğu 64 palmiye; düşük grafikte uzak LOD ≈22 bin), yayalar (karakter başına ~750 üçgen), Tripo apartmanlar (yalnız yüksek grafik, ~150 bin
  üçgen). SwiftShader ölçümleri karşılaştırma içindir, cihaz değeri değildir.
- Tripo apartmanların arka iki cephesi sade; kamera 180° döndürülünce görünür. Gece pencere ışıkları yok (kutu
  apartmanlarda var).
- Yayalar hâlâ Kenney'in blok stilinde; oran düzeltmesine rağmen "oyuncak" hissi tamamen gitmedi. Daha gerçekçi yaya
  için uygun, iskeletli, düşük üçgenli bir model kaynağı gerekir.
- Yaya halkaları blok kenarının içinden geçtiği için bazı yayalar binaların arkasında kalabilir (3.3'ten beri; değişmedi).
- Bulut gölgesi yükseklikte (y=7,5) çizilen yumuşak lekedir; gerçek gölge haritası değildir. Çok yüksek kulelerin
  tepesi gölgenin üstüne çıkabilir.
- Sivil trafik yalnız görseldir; kavşakta sinyale uymaz (3.3'teki gibi).
- Mağaza/yayın, reklam, satın alma, native derleme bu sürümde çalıştırılmadı.

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 27.10.2026 · 3.4.0 (build 17) · kayıt biçimi v11 |
| İstek | 3.3'ü tarayıcıda doğrula ve düzelt; doğal kıyı/hareketli deniz, görünür bulut hareketi, daha kaliteli binalar ve yayalar |
| Uygulanan roller | orchestrator → engineer → technical-artist → test-engineer → performance → mobile-a11y → reality-checker; sırayla uygulandı, ayrı ajan çalıştırılmadı |
| Değişen dosyalar | render/ambient.ts (trafik yüksekliği/ölçeği/kamera çevresi, yeni yayalar); render/quality.ts (trafik bütçesi); render/coast.ts (yeni: kıyı, tekneler, fener); render/seaShader.ts (kıyı eğrisi, kabarma, su çizgisi köpüğü); render/worldRenderer.ts (deniz, zemin, uzantılar, Tripo apartman); render/weather.ts (bulut gölgeleri, örnekli bulutlar); render/walkers.ts (yeni: yayalar); render/importedProps.ts (yeni modeller); render/renderer.ts (bağlantılar); i18n (etiket); assets/props/*, assets/walkers.json; tools/prepare-walkers.mjs (yeni), tools/prepare-prop.mjs (--sloppy); tests (4 yeni birim dosyası, 2 yeni e2e, water_motion düzeltmesi); sürüm dosyaları |
| Gerçekten çalıştırılan testler | typecheck → hata yok; npm test → 324/324; build:single → geçti; version-sync → 3.4.0 (17); e2e yukarıdaki listede |
| Çalıştırılmayanlar | 12 e2e paketi (yukarıda, zaman/teslim isteği); gerçek cihaz, native derleme, mağaza |
| Test kısayolları | living_city: kayıt __cd.saveNow ile alınır, 4× hız; yakın görüntülerde kamera sınırı/projeksiyon elle; world_v34: weather.forced, previewHour (gece), kamera sınırı açılır |
| Durum | kodda var · emülasyonda test edildi · cihazda doğrulanmadı · mağazaya gönderilmedi |
| Açık riskler | Telefon performansı (palmiye/apartman üçgenleri, kare dokusu yayalar) ölçülmedi; Tripo apartman arka cepheleri ve gece pencereleri; yaya stili |
| Sonraki iş | Gerçek cihazda FPS/bellek; kalan 12 e2e paketi; apartman gece pencereleri; yaya halkalarının kaldırıma alınması |

---

# 3.4.1 (build 18) — bulut düzeltmesi

Kullanıcının iPhone ekran görüntüsünde bulutlar renkli karıncalı lekeler, gölgeleri ise çok koyu büyük
kütleler olarak görünüyordu ve dikey ekranda şehrin üstünü kapatıyordu.

- **Hazır paket:** Bulutlar artık Kenney "Background Elements Remastered" paketinin (CC0, kenney.nl) çizgi film
  bulutları (cloud1–4). Paket bu çalışma alanında zaten indirilmiş durumdaydı; lisansı `docs/lisanslar/kenney`.
  İnternette bulunan diğer adaylar: OpenGameArt "Clouds with transparency" (CC0, fotogerçekçi; oyun stiline
  uymuyor ve bu ortamdan indirilemedi), CGTrader/Fab paketleri (hesap/ücret gerekiyor). Kullanılmadılar.
- **Doku:** 3.4'teki kodla çizilen tuval dokusu kaldırıldı; bulutlar PNG atlastan (veri adresi, normal resim
  yükleme yolu) okunuyor. iPhone'daki karıncalanmanın tuval dokusu yüklemesinden geldiği tahmin ediliyor; gerçek
  iPhone'da yeniden denenmedi.
- **Gölgeler:** aynı bulut siluetinin bulanık hali; en koyu hâli %8–22 (önce %36).
- **Görünürlük:** bulutlar ekranın uzun kenarı yerde 18 birimden geniş görünce belirir, 30'da tamdır (dikey
  telefonda da uzaklaşınca görünür; yakında şehrin üstünü kapatmaz). Rüzgârla kayar, duraklatınca durur.
- **Çizim:** biçim başına 1 bulut + 1 gölge örnekli çizim (en çok 8 çizim çağrısı).
- Testler: `weatherClouds.test.ts` 4/4 (dikey telefon testi eklendi); `world_v34` yeniden çalıştırıldı.
