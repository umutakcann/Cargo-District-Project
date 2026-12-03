# Cargo District 2.8.0 — gerçek durum doğrulaması, açılış dayanıklılığı, Tripo tır, ayrılmış forklift
19.10.2026 · build 11 · kayıt biçimi v11 (değişmedi)

Durum sözcükleri: **yapıldı** (kod değişti) · **kodda var** (çalışması bu turda ölçülmedi) · **emülasyonda test edildi**
(Chromium + SwiftShader yazılım GPU'su, telefon/tablet görüntü alanı emülasyonu) · **cihazda doğrulandı** (bu turda hiçbir şey).

## 1. Başlangıç doğrulaması (2.7.0 build 10, değişiklik yapılmadan)

- Sürüm dosyadan: package.json 2.7.0, release.json build 10, `version-sync --check` tutarlı. Kayıt biçimi v11.
- `npm ci`, `npm run typecheck`, `npm test` (28 dosya, 250/250), `npm run test:planner` (8/8), `npm run build:single`: geçti.
- Kaynaktan alınan derlemenin SHA256'sı (3044a3c6…) SURUM.json'daki HTML SHA256'sıyla (5da3515a…) **aynı değil**:
  teslim edilen HTML bu kaynakla birebir aynı derleme değildir.
- 2.1–2.7 raporlarında tarayıcı testi hiç yapılmamıştı. Bu ortamda 14 e2e paketi 2.7.0 derlemesinde çalıştırıldı
  (`docs/e2e-baseline-2.7.0.json`). Geçenler: ui_blocking 25/25, v20_life 22/22, paket1_acceptance 32/32,
  rotation_scenarios 21/21, mobile_stability 16/16. ui_v20 128/132. Diğer 8 paket tamamlanamadı.
- Kök neden (oyun hatası değil, test eskimesi): 2.0.1'de hedef/seviye kartı açıkken HUD ve harita girişi bilinçli olarak
  kilitlendi; eski akış testleri bu kartı beklemiyordu. Ayrıca 2.4 Şirket ekranı varsayılan sekmesi, 2.5 depo
  yükseltmesinin malzeme+süre işine dönüşmesi testlere yansıtılmamıştı.
- WebGL kapalı tarayıcıda oyun tek satırlık İngilizce hata gösteriyordu: neden, yeniden deneme ve kurtarma yoktu.

## 2. Uygulanan oyun değişiklikleri (yapıldı)

### B. Açılış ve grafik dayanıklılığı
- Açılış katmanında görünür aşamalar: Başlatılıyor → Ayarlar okunuyor → Kayıtlar denetleniyor → 3B şehir hazırlanıyor.
- Grafik başlatılamazsa nedenli hata kartı (`src/platform/webglProbe.ts`): tarayıcıda WebGL yok / bağlam açılamadı /
  sahne kurulumu hatası. "Yeniden dene", "Düşük grafikle dene" (ayar kalıcı yazılır, sayfa yeniden açılır),
  kaydın silinmediği bilgisi ve teknik ayrıntı. Düğmeler 48 px.
- Oyun içinde WebGL bağlamı kaybolursa: mevcut "yeniden kuruluyor" durumu + ön plana dönüşte yeniden deneme.
  Yeniden kurulum başarısız olursa sessiz siyah ekran yerine "Yeniden yükle" uyarısı (kayıt bağlam kaybında alınır).

### C. Depo + gerçek sevkiyat
- **Tripo tır** (kullanıcının `semi_truck_3d_model.glb`, SHA256 9295be5e…, 58 MB, 101 parça, 1.933.237 üçgen):
  - `tools/prepare-truck.mjs`: her parçanın JPEG dokusu köşe rengine pişirilir (3×3 örnekleme), UV dikişleri birleştirilir,
    renk korunarak sadeleştirilir (meshopt). Türev `src/assets/semiTruck.json` (≈484 KB):
    depo içi 24.580 üçgen, şehir 6.362 üçgen. Oyunda doku/indirme yok; tek ortak malzeme.
  - Oyunda **tır** sınıfı bu modeli kullanır (şehir + depo rampası). Kabin ve kasa filo kaplamasının rengiyle,
    dokunun aydınlık/gölge ayrıntısı korunarak boyanır; kaplama deseni (şerit/bant/çift çizgi/şevron) kasa yanlarında.
    Satın alınmış "Modern Lojistik" gövdesi satıldığı biçimde (eski prosedürel model) kalır.
  - 5 aks ayrı ağ: gösterilen yer değiştirmeyle döner; duraklatma ve azaltılmış harekette dönmez.
  - Paylaşılan geometri/malzeme araç silinince yok edilmez (diğer tırlar etkilenmez).
  - Orijinal GLB pakette yoktur; türev yeniden üretilebilir. Panelvan ve orta kamyon prosedürel modelde kaldı.
- **Forklift**: tek parça Tripo modeli kaynak koordinatında çatal+taşıyıcı, ön ve arka teker çiftine ayrıldı (gerçek
  geometri ayrımı; rig değildir). Çatal gerçek iş evresiyle kalkar (direk yerinde kalır, palet çatalla birlikte), tekerler
  gerçek yer değiştirmeyle döner. Bilinen sınır: kaynak lastiğin zemine değen yüzü hafif basık; dönüşte en alt nokta
  yarıçapın %15'inden az oynar.
- Kısa rampa işlerinde (≈5,5 sn) forklift 3 tur koşturuyordu; artık her tura en az 6 sn düşer (5,5 sn → 1 tur).
- Rampa kapıları: sarmal kapı yalnız o rampada çalışan araç varken açılır; duraklatmada durur, azaltılmış harekette anında.
- Rampa odağı yeniden çerçevelendi: telefonda yanaşan aracın kabini artık ekranda.

### Su (bulunan ve düzeltilen hata)
- **Hata (2.7.0):** açık deniz dalga yüksekliği ±0,205 birimdi; deniz düzlemi y −0,004, şehir zemini y −0,01'de.
  Dalga çukurlarında deniz yüzeyi zeminin altına iniyor, kıyıya yakın denizde **yeşil zemin dönemsel olarak suyun üstünde**
  görünüyordu ("kara ile kesişmeyen yüzey" ölçütü). Tek ekran görüntüsünde fark edilmeyebilir; `water_motion` paketinin
  kare kırpımlarında yakalandı: 2.7.0'da deniz kırpımının %0–99'u çim yeşili, 2.8.0'da 6 karede %0.
- **Düzeltme:** dalga aralığı kıyı katsayısıyla [0,005; 0,195]; çukur hiçbir yerde zeminin altına inmez, dalga daha ölçülü.
  Birim testi GLSL yükseklik ifadesini sayısal olarak tarar (eski ifadede −0,209 bulur ve kalır).
- Kanal, gölet ve havuzda ışık deseni hareketi iki kamera yönünde ölçüldü (kamera sabitken). Havuz karoları sabit.

## 3. Gerçekten çalıştırılan testler (2.8.0 build 11)

Birim/bütünleşik: `npm run typecheck` geçti · `npm test` 29 dosya **262/262** · `npm run test:planner` 8/8 ·
`npm run agents:check` 9 rol · `version-sync --check` 2.8.0 (11).

Uçtan uca (Chromium + SwiftShader; emülasyon, gerçek cihaz değil): son derlemede (HTML SHA256 4c0827df…, commit fbfd6b9)
`npm run e2e -- --all`, 17 paket, **599/599**, hepsi geçti (`docs/e2e-summary-2.8.0.json`):
ui_blocking 25/25 · boot_resilience 12/12 · truck_forklift 13/13 · water_motion 36/36 · v20_actions 46/46 · v20_life 22/22 ·
ui_v20 132/132 · bolum1_success 63/63 · bolum2_success 66/66 · paket1_v18 25/25 · paket1_acceptance 32/32 ·
phase1_city 26/26 · touch_regression 26/26 · rotation_scenarios 21/21 · collections_v19 24/24 · mobile_stability 16/16 ·
mobile_v19 14/14. Özetteki "dirty" işareti: koşu sırasında yalnız bu rapor düzenlendi; oyun kaynağı ve derleme değişmedi.
Aynı karşılaştırma 2.7.0 derlemesinde: `docs/e2e-baseline-2.7.0.json` (test bakımı öncesi, §1).

Yeni paketler:
- `boot_resilience` (12 kontrol): aşama metni, WebGL kapalı tarayıcıda hata kartı/düğmeler/düşük grafik ayarı,
  bağlam kaybı → yeniden kurulum, kareler ve simülasyon sürer, kurulum başarısızlığında uyarı.
- `truck_forklift` (13 kontrol): gerçek şantiye malzeme sevkiyatı; rampada Tripo tır, çatal kalkışı ve teker dönüşü
  kareler boyunca, kapı açılıp kapanır, palet iş sonunda gizlenir, gerçek stok 40→24, şehirde konum ve teker açısı
  kareler arasında değişir, duraklatınca ikisi de sabit.
- `water_motion` (36 kontrol): deniz, kanal, gölet, havuz için iki kamera yönünde; kamera ölçüm boyunca sabit ve su noktası
  ekranda; kareler arası piksel farkı (hareket var), duraklatınca fark 0, azaltılmış harekette fark 0; denizde 6 karede
  zemin suyu delmiyor. Hareketin varlığını kanıtlar; estetik/telefon GPU maliyetini ölçmez.

Test bakımı (oyun davranışı değişmedi, açıkça işaretli):
- `tests/e2e/_dismiss_cards.js`: eski akış paketlerinde olay kartları sistem kapatmasıyla (byPlayer=false) kapatılır.
  Kart davranışı `ui_blocking` paketinde bu betik olmadan test edilir.
- `bolum1_success` / `bolum2_success`: depo yükseltmesi artık malzeme+süre işi; eksik malzeme oyuncunun depo iş kartındaki
  "Malzeme taşı" düğmesiyle gerçek araçla getirilir ve simülasyon saati ilerletilir.
- `ui_v20`: bölüm listesi Şirket → Hedefler sekmesinde. `paket1_v18`: konut kartından önce paneller kapatılır.
- `v20_life`: yaya hareketi duvar saati yerine kare sayısıyla beklenir. `v20_actions`: bina dikdörtgeni hazır olana dek beklenir.
- `e2e_planner.test.mjs`: paket listesi `scripts/e2e.mjs`'den okunur (yeni paket eklenince eskimez).

Test kısayolları: compare_shots.py SETUP (para, seviye 6, Bölüm 1 tamam sayılır, iki parsel), tırın satın alınması,
olay kartlarının otomatik kapatılması, `boot_resilience`'ta renderer kurulumunun bilinçli bozulması.
Yolculuk, yükleme, stok hareketi, malzeme sevkiyatı gerçek simülasyondur.

## 4. Sistem durumu (bu turun kanıtına göre)

| Sistem | Durum | Kanıt |
|---|---|---|
| İlk açılış ve yükleme | Emülasyonda test edildi | boot_resilience |
| Grafik başlatma hatası / bağlam kaybı | Emülasyonda test edildi | boot_resilience (WebGL kapalı Chromium, WEBGL_lose_context) |
| Telefon yatay/dikey geçişi | Emülasyonda test edildi | rotation_scenarios, mobile_stability; dikeyde "Dikeyde devam et" önerisi |
| Küçük ekran menüleri | Emülasyonda test edildi | ui_v20 (4 görüntü alanı + büyük metin), touch_regression |
| Yol yapma/silme/yükseltme | Emülasyonda test edildi | phase1_city, bolum2_success |
| Bina yerleştirme/taşıma/döndürme/kaldırma | Emülasyonda test edildi | v20_actions |
| İnşaat ve yükseltme malzeme teslimatı | Emülasyonda test edildi | bolum1/2_success, truck_forklift |
| Kamyonların gerçek sevkiyat akışı | Emülasyonda test edildi | paket1_acceptance, truck_forklift |
| Depo içi görünüm ve animasyon | Emülasyonda test edildi | truck_forklift (çok kare) |
| Hava lojistiği | Kodda var; yalnız birim testi | airRoutes.test.ts, ventures; tarayıcıda bu turda denenmedi |
| Nüfus, hizmetler, ekonomi | Emülasyonda kısmen | v20_life, bolum2; uzun oyun dengesi ölçülmedi |
| Kaydetme, yükleme, eski kayıt | Emülasyonda test edildi | mobile_v19, mobile_stability, save birim testleri |
| Duraklatma, hız, arka plan | Emülasyonda test edildi | mobile_stability, truck_forklift, water_motion |
| Su | Hata düzeltildi; emülasyonda hareket ve kesişme ölçüldü | water_motion; telefon GPU'sunda görünüm/maliyet ölçülmedi |
| Hava durumu, gece-gündüz | Kodda var | bu turda ayrı ölçülmedi |
| Ücretli içerik hakları | Sahte mağazayla emülasyonda | collections_v19, purchases birim testleri; gerçek mağaza yapılandırılmadı |
| Gerçek reklam / satın alma | Yok (yapılandırma yok) | AdMob/RevenueCat hesap verisi yok; prod release-check hatalı |
| Deniz ve demiryolu lojistiği | Yok | 2.4 raporundan beri sonraki iş |

## 5. Eski kayıtlar
Kayıt biçimi v11 değişmedi; simülasyon/ekonomi kodu değişmedi. Görsel değişiklikler kayda yazılmaz. Tır görünümü kaplama
seçiminden türetilir; kayıt veya hak durumu değişmez.

## 6. Doğrulanmayanlar ve sınırlar
- Fiziksel telefon/tablet, gerçek GPU, FPS, pil/ısınma: ölçülmedi. Tır ekleme HTML'i ≈0,5 MB büyüttü (2,83 → 3,33 MB;
  gzip 1,14 → 1,44 MB). Telefonda yükleme süresine etkisi ölçülmedi.
- Şehirde çok sayıda tır: her tır ≈6,4 bin üçgen (paylaşılan geometri). Büyük filolarda telefon GPU maliyeti ölçülmedi.
- Kapı tır yanaştıktan sonra açılmaya başlar (≈1,2 sn): araç kapı kapalıyken rampaya varır.
- Windows, Android/iOS derlemesi, mağaza: yapılmadı. "Yayına hazır" değildir.

## 7. Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 19.10.2026 · 2.8.0 (build 11) · kayıt biçimi v11 |
| İstek | Mevcut durumu doğrula, kritik hataları gider, mobil açılışı sağlamlaştır, depo+sevkiyatı güçlendir; kullanıcının kamyonunu ekle |
| Uygulanan roller | orchestrator → technical-artist → engineer → test-engineer → mobile-a11y → performance → release → reality-checker; sırayla uygulandı, ayrı ajan çalıştırılmadı |
| Değişen dosyalar | platform/webglProbe (yeni), ui/App, ui/Overlays, game/game (açılış aşaması, gfxFailed), index.html, styles.css, i18n; render/importedTruck (yeni), assets/semiTruck.json (yeni), tools/prepare-truck.mjs (yeni), render/water (deniz dalgası), render/models, renderer, worldRenderer (paylaşılan geometri), OperationsScene (kapılar, tır, teker), importedForklift, warehouseAssets, warehouseMotion; testler |
| Gerçekten çalıştırılan testler | §3 ve teslim notu |
| Çalıştırılmayanlar | fiziksel cihaz, gerçek GPU, Windows, native derleme, gerçek mağaza/reklam |
| Test kısayolları | §3 |
| Durum | kodda var · emülasyonda test edildi · cihazda doğrulanmadı · mağazaya gönderilmedi |
| Açık riskler | HTML boyutu artışı; büyük filolarda tır üçgen maliyeti; hava lojistiği tarayıcıda denenmedi; prod servis yapılandırması yok |
| Sonraki iş | (1) telefonda açılış süresi ve FPS ölçümü (tır ve su dahil); (2) depo kuyruk/yaklaşma koreografisi (kapı önce açılsın, sırada bekleyen araç mesafesi); (3) panelvan/orta kamyon için aynı içe aktarma hattı (model gelirse); (4) deniz veya demiryolu için uçtan uca tek hat |
