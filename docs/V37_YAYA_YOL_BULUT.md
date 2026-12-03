# 3.7.0 — Yeni yayalar (Tripo), yol yapım efekti, hacimli bulutlar

Tarih: 02.11.2026 · build 21 · kayıt biçimi değişmedi (v12). Oyun mantığı değişmedi; hepsi görsel.

## Basitçe ne değişti

- **Yayalar:** Kenney oyuncak karakterlerinin yerine senin Tripo'da ürettiğin 5 insan modeli yürüyor: erkek, kadın,
  çocuk, yaşlı erkek, yaşlı kadın. Çocuk diğerlerinden kısa. Yürürken kollar bacaklarla ters sallanıyor; dururken
  hafif nefes alma ve kafa hareketi var.
- **Yol yapma efekti:**
  - Çizerken: düz yeşil kutular yerine kenarı parlayan, içinde çizgiler akan yuvarlak plakalar. Başlangıç ve bitiş
    noktası nabız gibi atan halka. Renkler aynı (yeni yeşil, yükseltme mavi, kaldırma turuncu, geçersiz kırmızı);
    geçersiz hücrede çarpı, kaldırmada kesik kenar var, yani yalnız renge bağlı değil.
  - Onaylayınca: yol başlangıçtan bitişe doğru önce toprak/çakıl olarak açılıyor, sarı bir "silindir çizgisi"
    geçerken sıcak, parlak yeni asfalta dönüyor, parlaklık sönüyor ve gerçek yol kalıyor. Arkasından toz kalkıyor.
    Yol kaldırırken tersi: asfalt çatlayıp toprağa dönüyor.
- **Bulutlar:** Kenney çizim bulutları kaldırıldı. Yerine CS2'deki gibi alçak, yumuşak, hacimli sis bulutları geldi.
  - Tek yönde (kuzeybatıdan güneydoğuya), yavaşça (1× hızda saniyede ≈0,3 birim) kayıyorlar.
  - Güneşe bakan taraf aydınlık, alt ve iç taraf gölgeli; gece koyulaşıyorlar.
  - Yalnız en uzak görünüme yaklaşınca belirip şehri sarıyorlar. Normal oyun yakınlığında şehrin üstü açık; yerde yalnız
    hafif bulut gölgeleri kayıyor.

## Teknik

### Yayalar — `src/render/walkers.ts`, `src/assets/people.json`, `tools/prepare-people.mjs`
| Konu | Karar |
|---|---|
| Kaynak | Kullanıcının Tripo GLB'leri (5). Hafifletme gltf-transform + meshoptimizer ile kenarlar kilitli (parça ve açık kenar sayısı korunarak): erkek 3.670, kadın 2.657, çocuk 3.909, yaşlı erkek 3.759, yaşlı kadın 3.586 üçgen. Doku 512 px JPEG (toplam ≈230 KB) |
| İskelet | Erkek ve çocuk kendi Tripo iskeletiyle (78 kemik). Kadın, yaşlı erkek, yaşlı kadın: erkeğin iskeleti aktarıldı. Eklem konumları sınır kutusuna göre ölçeklenir; köşe bölgesi (sol/sağ bacak, sol/sağ kol, gövde) kemik parçalarına yüzey uzaklığıyla ve ağ üzerinde yüzey yoluyla belirlenir; el gibi küçük ayrı parçalar en yakın el eklemine bağlanır; el/dirsek eklemleri gerçek kol ağzına taşınır; ağırlıklar kaynakta aynı bölgedeki en yakın 6 köşeden. Böylece yürürken pantolon ele, kazak kola yapışmaz |
| Hareket | Prosedürel: uyluk ±0,36 rad, diz bükülmesi, ayak düzeltmesi, kol sallanması (bacaklarla ters), A-pozundan doğal duruşa kol kapanması (modelin kol açısına göre), kalça/omurga dönüşü, hafif zıplama. 12 yürüme + 6 bekleme karesi |
| Çizim | Karakter başına 1 InstancedMesh (5 çizim çağrısı; düşük kalitede 4), GPU kare dokusu. Kare dokusu 2048 genişlikte satırlara sarılır (bazı telefonlarda en büyük doku 4096). Normaller kaynaşık köşelerden (UV dikişinde ışık kırılmaz). Yayalar gölge geçişine girmez (yeni modeller ~4 kat köşe; figür ekranda ~30 px) |
| Boyut | `people.json` 1,35 MB (eski `walkers.json` 0,26 MB). Tek dosyalık HTML 4,6 → 5,6 MB |
| Kaldırılan | `src/assets/walkers.json` (Kenney karakterleri; `tools/prepare-walkers.mjs` tarih için kaldı) |

### Yol efekti — `src/render/roadFx.ts`
- `RoadPlanView`: tek InstancedMesh, gölgelendirici içinde yuvarlatılmış kare, kenar, akan çizgi (yön: güzergâh), uç halkası.
  Eski `setMarks` (bina yerleştirme, dekor) değişmedi; yalnız yol/kaldırma/yükseltme aracı yeni görünümü kullanır.
- `RoadBuildFx`: onaylanan güzergâhın değişen hücreleri (yeni/yükseltme/kaldırma) sırayla; hücre başına ≤0,11 sn, uzun
  yolda toplam ≈1,6 sn; dalga + nokta toz (hücre başına 5). Gece ışığı ile çarpılır. "Hareketi azalt": tek kısa solma,
  toz yok. Düşük efekt: toz yok. En çok 6 eşzamanlı dalga.

### Bulutlar — `src/render/weather.ts`
- 256 px döşenebilir fbm gürültü dokusu (bir kez CPU'da). Bulut katmanı: kaliteye göre 4/6/8 yatay dilim (1 örnekli
  çizim) + 1 gölge düzlemi = 2 çizim çağrısı. Gürültü dünya koordinatında; alan kamera hedefini izler, kenarda solar.
- Erken çıkış: bulutsuz pikselde tek doku okuması. Görünürlük: ekranın kısa kenar yarı boyu 14,5 → 19 (kamera yakınlığı
  5…20, varsayılan 13). Gölgeler her yakınlıkta (%8–24).
- Kaldırılan: `src/assets/clouds/*` (Kenney Background Elements; lisans dosyası `docs/lisanslar/kenney` altında kalır).

## Ölçüm (yalnız emülasyon; gerçek telefonda FPS ölçülmedi)
Chromium + SwiftShader yazılım GPU'su bu ortamda çok yavaş (yüksek grafikte tüm sahne 0,4–1 kare/sn); sayılar yalnız
3.6 ile kıyas içindir:
| Durum | 3.6.0 | 3.7.0 |
|---|---|---|
| Yüksek grafik, bulutlu, yakınlık 8 / 13 / 20 | 0,63 / 0,63 / 0,75 | 0,63 / 0,50 / 1,0 |
| Yüksek grafik, kıyı yakın (1,6), yayalar açık, dpr 2 — ekran görüntüsü süresi | 34 sn | 41 sn → yaya gölgesi kapatılınca 36 sn |

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 02.11.2026 · 3.7.0 (build 21) · kayıt v12 (değişmedi) |
| İstek | Tripo yaya modellerini oyuna ekle; yol yapma efektini yenile; bulutları CS2 sisi gibi gerçekçi ve tek yönde yavaş hareketli yap |
| Uygulanan roller | orchestrator → technical-artist → engineer → test-engineer → performance → reality-checker; **tek oturumda sırayla, ayrı ajan çalıştırılmadı** |
| Yeni dosyalar | `src/render/roadFx.ts`, `src/assets/people.json`, `tools/prepare-people.mjs`, bu belge |
| Değişen dosyalar | `src/render/walkers.ts` (yeni veri biçimi, dokulu malzeme, karakter boyu) · `src/render/weather.ts` (bulut katmanı yeniden yazıldı) · `src/render/renderer.ts` (yol önizleme/dalga bağlantısı, bulut dilim sayısı, gece) · `src/game/game.ts` (yol aracı yeni önizlemeyi ve dalgayı çağırır) · `tests/walkers.test.ts`, `tests/weatherClouds.test.ts` (yeni davranışa göre) · `tests/e2e/world_v34.py` (5 karakter, zoom üst sınırı 20) · `scripts/e2e.mjs` · sürüm dosyaları |
| Kaldırılan | `src/assets/walkers.json`, `src/assets/clouds/*` |
| Gerçekten çalıştırılan testler | `npx vitest run` → **341/341** (40 dosya) · `tsc --noEmit` hatasız · `npm run build`, `build:single` başarılı · `version-sync --check` 3.7.0 (21) · e2e: phase1_city 26/26, v20_actions 46/46, ui_blocking 25/25, paket1_v18 25/25, boot_resilience 12/12, economy_v36 38/38 (1. turda sipariş testinin para ölçümü aynı anda gelen hedef ödülüne takıldı; test defterdeki 'orders' kalemiyle ölçecek biçimde düzeltildi, 2. tur 38/38), living_city 22/23 (3.6'dan bilinen ve 3.5.0'ın kendi dosyasında da kalan yükleme zamanlaması maddesi), **world_v34 18/18 yalnız uzun zaman aşımıyla** (aşağıda) |
| world_v34 | Normal çalıştırmada ilk yakın ekran görüntüsü 30 sn zaman aşımına takıldı. Aynı adım 3.6.0 dosyasında da 34 sn sürüyor (ortamın yazılım GPU'su); geçici kopyada Playwright zaman aşımı 150 sn yapılarak çalıştırıldı (KISAYOL, depoya yazılmadı): 18/18 — bulut gölgesi, rüzgârla kayma, duraklatmada durma, uzakta bulut katmanı, 5 yaya modeli, yürüme karesi, düşük grafikte 4 model dahil |
| Çalıştırılmayanlar | water_motion (yüksek grafikte bu ortamda 15 dk'yı aştı, durduruldu; değişiklik suya dokunmuyor), diğer 15 paket (dokunulmayan alanlar) · gerçek cihaz |
| Test kısayolları | Ekran görüntülerinde yayalar ambient güncellemesi durdurularak elle dizildi; döşeme dalgası zamanı elle verildi (SwiftShader kare süresi çok uzun); bulut havası `weather.forced` ile sabitlendi |
| Durum | kodda var · emülasyonda test edildi · cihazda doğrulanmadı · mağazaya gönderilmedi |
| Açık riskler | Telefonda bulut katmanı dolgu maliyeti ve yeni yayaların köşe sayısı (5×≈5 bin) ölçülmedi · iskelet aktarılan 3 modelde yakın bakışta kalça/kazak kenarında küçük kırışma · tek dosya HTML 1 MB büyüdü |
| Sonraki iş | 1) Telefonda FPS (özellikle en uzak görünüm) 2) Gerekirse bulut dilimlerini telefonda 4'e indir 3) Tripo'dan iskeletli dışa aktarma çalışırsa kadın/yaşlı modelleri kendi iskeletleriyle yeniden hazırla (`tools/prepare-people.mjs`) |
