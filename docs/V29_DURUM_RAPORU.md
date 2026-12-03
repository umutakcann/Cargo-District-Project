# Cargo District 2.9.0 — otoparklar, kullanıcı araç modelleri, canlı deniz, iki parmak döndürme, forklift zemini
20.10.2026 · build 12 · kayıt biçimi v11 (değişmedi; eski kayıtlar aynen açılır)

Durum sözcükleri: **yapıldı** (kod değişti) · **kodda var** (çalışması bu turda ölçülmedi) · **emülasyonda test edildi**
(Chromium + SwiftShader yazılım GPU'su, 844×390 @2x telefon görüntü alanı emülasyonu) · **cihazda doğrulandı** (bu turda hiçbir şey).

## 1. İstek maddeleri ve gerçek durum

| # | Madde | Durum |
|---|---|---|
| 1 | Harita ve grafik kalitesi (10 referans) | **Kısmen.** Otopark blokları, deniz, kıyı/kaya köpüğü, market otoparkları değişti. Zemin dokuları, bitki örtüsü, bina çevresi kaldırımları, genel ışık/gölge ve bölgelerin referanslardaki gibi birbirine bağlanması **yapılmadı**. |
| 2 | Forklift depo zeminine gömülüyor | **Yapıldı, birim testiyle doğrulandı;** emülasyonda görüntülendi. |
| 3 | Daha canlı deniz | **Yapıldı, emülasyonda test edildi** (sabit kamera videosu + hareket ölçümü). |
| 4 | Statik arabalar → kullanıcının sedan/SUV modelleri | **Yapıldı** (otoparklar, bina otoparkları, market/süpermarket). Şehirde **hareket eden** ortam arabaları hâlâ eski kutu model. |
| 5 | Renkli karelerin kaldırılması, otoparka dönüşüm | **Yapıldı, birim + e2e testiyle doğrulandı.** |
| 6 | İki parmakla döndürme | **Yapıldı, emülasyonda test edildi** (CDP dokunma olayları). Gerçek telefonda denenmedi. |
| 7 | Teslim kanıtları | Bkz. bölüm 4. Gerçek cihaz kaydı ve cihaz performans ölçümü **yok**. |

## 2. Yapılanlar

### Forklift gömülmesi (kök neden)
- `box()` yardımcısı kutunun **altını** verilen y'ye koyar. Depo zemini 0,06 kalınlığında (üst yüzü y=0,06) ama forklift ve
  çalışanlar y=0'a konuyordu: **6 cm zeminin içinde**. Rastgele yükseklik eklenmedi; zemin ve apron üst yüzü artık gerçek
  geometriden okunur (`Box3.setFromObject(floor).max.y`), forklift/çalışanlar zemin üstüne, tırlar apron üstüne oturur.
- İkinci kusur: modelden teker ayrılırken çamurluk parçaları da tekere sayılıyordu; teker döndükçe bu parçalar zeminin
  altına iniyordu. Teker artık yalnız merkeze 1,03×yarıçap içindeki üçgenler; yer yüksekliği gerçek yarıçapla hesaplanır.
- Test (`tests/warehouse25.test.ts`, `tests/importedForklift.test.ts`): düşük/orta/yüksek kalite × depo kapasite seviyesi
  0–2 × 40 iş adımı (hareket, dönüş, yük taşıma) boyunca lastik alt noktası zemin üstünün [−1 mm, +2 cm] aralığında;
  çalışanlar zeminde; yeni kurulan sahne de aynı. Tam bir teker turunda model y<0'a inmez.
- Sınır: kayıt yüklemenin depo sahnesini yeniden kurması ayrıca e2e ile denenmedi; sahne her açılışta depo seviyesinden
  baştan kurulduğu için "yeni sahne" testi bu yolu kapsar.

### Deniz (`src/render/seaShader.ts`)
- Doku indirmeyen analitik yüzey: farklı yön/dalga boyu/hızda 4 ana dalga + 2 küçük dalgacık; piksel normali bu
  fonksiyonun türevinden → ışık ve pırıltı dalgayla kayar. Periyotlar birbirinin katı değil (belirgin tekrar yok).
- Renk: rıhtıma uzaklıkla sığ turkuaz → orta mavi → derin lacivert; geniş, yavaş ton değişimi.
- Kıyı köpüğü: kıyıya ilerleyen cepheler oluşur/dağılır; rıhtım dibinde ince sürekli köpük; her kayanın çevresinde halka köpük.
- Güneş pırıltısı: dar yansıma lobu + seyrek maske (ilk denemede bir kamera yönünde geniş beyaz şeritler oluşuyordu; düzeltildi).
- Göl, havuz ve kanal eski sakin gölgelendiricide kaldı. Duraklatmada ve azaltılmış harekette deniz durur (e2e ile ölçüldü).
- 2.8'deki "dalga çukuru zeminin altına inmez" düzeltmesi korunuyor.

### Araç modelleri
- `tools/prepare-car.mjs`: düğüm dönüşümleri, JPEG/PNG doku → köşe rengine pişirme, ön yön ve uzunluk normalizasyonu,
  isteğe bağlı parça seçimi, iki ayrıntı düzeyi. Kaynak GLB'ler pakette yok; türevler yeniden üretilebilir.

| Model | Kaynak üçgen | Yakın | Uzak | Not |
|---|---|---|---|---|
| sedan (`blue_sedan_3d_model.glb`) | 1.926.860 | 3.569 | 513 | kaynaktaki şarj ünitesi ve kaide çıkarıldı |
| SUV (`green_compact_suv_3d_model.glb`) | 1.942.827 | 3.582 | 494 | |
| hatchback (`hatchback-game.glb`) | 11.036 | 3.594 | 520 | |

- Renk ve kaplama aracın kendi dokusundan pişirilir (yeniden boyanmaz). Uzunluk oranları: sedan 1, SUV 0,92, hatchback 0,86.
  Tekerler y=0, ön +X; otoparkta model başına **tek InstancedMesh** (3 çizim çağrısı), ortak geometri ve malzeme.
  Kalabalık otoparkta gölge haritası yerine ucuz temas gölgesi.

### Renkli kareler → otoparklar
- İnceleme: sarı/beyaz/siyah/pembe kareler yalnız rastgele çizim süsüydü; hiçbir oyun sistemine (görev, lojistik, kayıt,
  parsel) bağlı değildi. Hücreler `lot` olarak kalır, inşa edilebilirlik değişmedi.
- `src/render/parkingLots.ts`: 3 farklı düzen (tam / yarım + park / ikiz), her blokta: asfalt, park çizgileri, iki uçta
  giriş/çıkış + yaya geçidi, yön okları, çevre kaldırımı, ağaç adaları, aydınlatma, yeşil şerit ve yürüme yolu, bank.
  Araçlar çizgilerin içinde, birbirine/ağaca/direğe değmez (birim testi, SAT çakışma). Her giriş bir yola açılır.
- Üzerine yol/bina yapılan hücredeki parçalar gizlenir, kaldırılınca geri gelir (e2e).

### Kamera
- İki parmak: çevirme = döndürme (5° ölü bölge), sıkıştırma = yakınlaştırma, birlikte kaydırma; parmağın altındaki nokta
  aynı yöne döner. İki parmak hareketi seçim/inşa yapmaz; arayüz üstündeki dokunuşlar kamerayı oynatmaz (mevcut kural).
- Masaüstü: sağ tuşla sürükleme döndürür; sürüklemesiz sağ tık eskisi gibi iptal. Pusula düğmesi başlangıç yönüne döner.
  Kamera eğimi sabit (55°), zeminin altına inemez.

## 3. Eksik model dosyaları (açıkça)
- Panelvan ve orta kamyon için kullanıcı modeli yok (prosedürel kaldı).
- Şehirde hareket eden ortam arabaları için ayrı bir karar verilmedi; mevcut sedan/SUV/hatchback buraya da
  bağlanabilir (yakın/uzak LOD hazır) ama bu turda yapılmadı.
- Bina, ağaç, yaya, otobüs, liman vinci, zemin/kaldırım dokuları için model/doku dosyası yok. Gönderilen 10 görsel
  **kavram referansı**dır, oyuna konabilecek varlık değildir.

## 4. Kanıtlar (Gorseller klasörü)
- `oncesonra_otopark_a/b/c.png`, `oncesonra_deniz.png`, `oncesonra_genel.png`: aynı kamera, 2.8.0 HTML ↔ 2.9.0.
- `oncesonra_forklift_0.png` ve `forklift_*.png`: depo, durağan. 2.8.0'da çatal uçları zeminin içinde, 2.9.0'da üstünde.
- Hareket halindeki forklift: `truck_forklift` e2e çıktısı (`depot_dock.png`) ve birim testindeki 40 adımlık ölçüm.
- `deniz_sabit_kamera_6sn.mp4`: kamera sabit (yaw ve zoom kayıt başı/sonu aynı). **Test kısayolu:** yazılım GPU'su gerçek
  zamanlı kare veremediği için oyun duraklatıldı ve deniz saati her karede 1/24 sn ilerletildi; video 24 fps oynatılınca
  gerçek hızı gösterir. Deniz bölgesinde kareler arası ortalama piksel farkı: 1 kare 0,29 · 0,5 sn 2,6 · 6 sn 4,5.
- `camera_gestures` e2e ekran görüntüleri (`gest/`): önce / döndürülmüş+yakınlaşmış / üç açı.
- Otopark görüntüleri: `parking_e2e/otopark_*.png`.

## 5. Test edilen ortam ve ölçümler
- Linux bulut konteyneri, Chromium (Playwright headless shell) + SwiftShader yazılım GPU'su, 844×390 @2x mobil emülasyon,
  masaüstü 1280×720. **Gerçek telefon/tablet yok; FPS/ısınma/pil ölçümü yok.**
- Bilgi amaçlı: SwiftShader'da iki parmak döndürme sırasında ≈4,5 kare/sn (yazılım GPU'su; telefon performansını göstermez).
- Otopark yükü: 215 park aracı × ≈510 üçgen ≈ 110 bin üçgen, 3 çizim çağrısı + 1 gölge lekesi çizimi.
- Tek dosya HTML: 3,53 MB (2.8.0: 3,33 MB); artış araç türevleri (3 × ≈60 KB JSON) ve otopark/deniz kodu.

## 6. Gerçekten çalıştırılan testler (2.9.0 build 12)
- `npm run typecheck` → hata yok
- `npx vitest run` → 30 dosya, 278/278
- `npm run test:planner` → 8/8
- `node scripts/version-sync.mjs --check` → tutarlı 2.9.0 (12)
- `npm run e2e -- --all` → 19 paket, **619/619** (`docs/e2e-summary-2.9.0.json`; yeni: camera_gestures 12/12, parking_lots 8/8, water_motion 36/36, truck_forklift 13/13)

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 20.10.2026 · 2.9.0 (build 12) · kayıt biçimi v11 |
| İstek | Referanslara yakın harita, forklift zemini, canlı deniz, kullanıcı araç modelleri, renkli kareler yerine otopark, iki parmak döndürme, kanıtlar |
| Uygulanan roller | cd-orchestrator → cd-technical-artist → cd-engineer → cd-mobile-a11y → cd-performance → cd-test-engineer → cd-release → cd-reality-checker, **sırayla tek oturumda; ayrı ajan çalıştırılmadı** |
| Değişen dosyalar | `src/render/OperationsScene.ts`, `importedForklift.ts` (zemin); `camera.ts`, `renderer.ts`, `ui/Hud.tsx`, `game/game.ts`, i18n, styles (döndürme); `tools/prepare-car.mjs`, `src/assets/cars/*.json`, `importedCars.ts`, `vehicleDetail.ts`, `models.ts` (araçlar); `parkingLots.ts`, `worldRenderer.ts` (otopark, deniz bağlama); `seaShader.ts`, `water.ts` (deniz); testler; `scripts/e2e.mjs` (camera_gestures, parking_lots paketleri) |
| Gerçekten çalıştırılan testler | bölüm 6 |
| Çalıştırılmayanlar | gerçek cihaz testi (cihaz yok); mağaza derlemesi |
| Test kısayolları | deniz videosunda duraklatma + elle ilerletilen deniz saati; parking_lots e2e'de yol, `map.tiles` doğrudan değiştirilerek taklit edildi; eski akış paketlerinde `_dismiss_cards.js` (2.8'den beri) |
| Durum | emülasyonda test edildi (cihazda doğrulanmadı) |
| Açık riskler | gerçek telefon GPU'sunda deniz gölgelendiricisinin maliyeti ölçülmedi; döndürme hissi gerçek dokunmatikte denenmedi; harita genel görsel yenilemesi yapılmadı |
| Sonraki iş | gerçek cihazda döndürme + deniz FPS ölçümü; ortam trafiğine araç modelleri; zemin/bitki/kaldırım görsel geçişi |
