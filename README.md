# Cargo District

> **Hızlı başlangıç:** `HIZLI-DUZENLEME.md` — Windows: `BASLAT-GELISTIRME.bat`, macOS/Linux: `./baslat-gelistirme.sh`.

Çapraz kuşbakışı 3D lojistik şirketi yönetim oyunu. Android ve iOS için Capacitor ile paketlenir;
aynı kod tarayıcıda da çalışır (tarayıcıda reklam ve mağaza sahte/test servisleridir).

- **Teknoloji:** TypeScript, Three.js, React 19, Vite, Capacitor 8, Vitest
- **Native eklentiler:** `@capacitor-community/admob` (AdMob + UMP rıza), `@revenuecat/purchases-capacitor`
  (Google Play Billing / StoreKit), `@capacitor/preferences`, `@capacitor/app`, `@capacitor/haptics`, `@capacitor/splash-screen`
- **Backend:** yok. Satın alma doğrulaması yönetilen servis (RevenueCat) ile yapılır.

## Oyunu oyna ve görseller

- **Oynanabilir son sürüm (3.40.1, tek dosya):** [`docs/oyun/index.html`](docs/oyun/index.html). İndirip Chrome/Edge ile aç;
  internet ve kurulum gerekmez. Adımlar: [`docs/oyun/NASIL_DENENIR.md`](docs/oyun/NASIL_DENENIR.md).
  GitHub Pages açılırsa (Settings → Pages → Branch `main`, klasör `/docs`) adres: `https://umutakcann.github.io/Cargo-District-Project/oyun/`.
- **Aynı sürümü kaynaktan üret:** `npm install` → `npm run build:single` → `dist-single/index.html`.
- **Oyun içi görseller (2560×1440):** [`docs/gorseller/`](docs/gorseller/). Sahne test kısayollarıyla kuruldu
  (nakit/seviye yükseltildi, inşaat malzemesi anında tamamlandı); bina, araç ve nüfus değerleri oyundan.
- **İkon ve sembol vitrini:** [`docs/ikon/vitrin.png`](docs/ikon/vitrin.png) · envanter [`docs/IKON_ENVANTERI.md`](docs/IKON_ENVANTERI.md).
- **Unity sürümü:** [`unity/UNITY_KURULUM.md`](unity/UNITY_KURULUM.md) ve [`unity/PORT_STATUS.md`](unity/PORT_STATUS.md).
  Durum: kodda var, Unity editöründe henüz derlenmedi, cihazda doğrulanmadı.

![Mahalle](docs/gorseller/01_mahalle_yakin.png)
![Fotoğraf modu](docs/gorseller/09_foto_modu_gunduz.png)

## Komutlar

```bash
npm install
npm run dev            # tarayıcıda geliştirme (http://localhost:5173, ?debug=1 test kancası)
npm test               # 70+ birim/bütünleşik test (simülasyon, kayıt, reklam politikası, satın alma, i18n)
npm run typecheck
npm run build          # tip denetimi + üretim web derlemesi (dist/)
npm run cap:sync       # derle + Android/iOS projelerine kopyala
npm run android:open   # Android Studio
npm run ios:open       # Xcode (macOS)
npm run assets         # assets/ altındaki kaynak görsellerden simge ve açılış ekranları
npm run build:single   # tek dosyalık HTML demo (dist-single/index.html)
npm run desktop        # PC sürümünü (Electron) pencerede aç
npm run desktop:win    # Windows paketi: release/ (Setup.exe + .zip); desktop:mac / desktop:linux
```

**PC'de düzenleme ve PC sürümü için adım adım rehber: [docs/PC_GUIDE.md](docs/PC_GUIDE.md).**
PC sürümü reklamsız ve mağazasızdır; tüm kozmetik paketler açıktır.

Android/iOS derleme, imzalama ve test dağıtımı: [docs/MOBILE_BUILD.md](docs/MOBILE_BUILD.md).
Yayın kontrol listesi ve dış hesaplar: [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md).
Teknik yön kararı ve performans notları: [docs/TECH_DECISION.md](docs/TECH_DECISION.md).

## Mimari

```
src/config/        balance.ts (tüm denge), app.config.ts (marka, kimlikler, env), products.json + catalog.ts (ürün kataloğu, fiyatsız),
                   cosmetics.ts (kaplama/cephe/logo verisi)
src/sim/           Görselleştirmeden bağımsız simülasyon: dünya, A*, ekonomi, sözleşmeler, filo, inşa, hedefler, kayıt biçimi
src/render/        Three.js: kamera, dünya (instancing), modeller, kalite profilleri, mağaza önizlemeleri
src/game/game.ts   Oyun orkestrası: sabit adım döngüsü, yaşam döngüsü, otomatik kayıt, reklam/satın alma akışları, öğretici
src/services/      AdService, PurchaseService, EntitlementService, SaveService, ConsentService, AnalyticsService, SettingsService
src/platform/      Capacitor sınırı: platform tespiti, depolama (Preferences/localStorage), yaşam döngüsü, titreşim
src/audio/         Web Audio ile kodla üretilen müzik/efekt/çevre sesleri
src/i18n/          tr.ts (kaynak), en.ts — tüm oyuncu metinleri; simülasyon dil bilmez, anahtar + parametre üretir
src/ui/            React arayüzü (≈5 Hz güncellenir; araç konumları React'ten geçmez)
tests/             Vitest
android/, ios/     Capacitor native projeleri
```

### Sahte (mock) ve gerçek entegrasyonlar

| Servis | Tarayıcı | Android / iOS |
|---|---|---|
| Reklam | `MockAdService` — “TEST REKLAMI (simülasyon)” etiketli tam ekran, senaryolar: normal / reklam yok / gösterilemedi / yinelenen olay | `AdMobAdService` — Google Mobile Ads; varsayılan olarak **yalnızca Google test birimleri** |
| Rıza | Gerekmez (gerçek reklam ağı yok) | Google UMP; iOS ATT varsayılan **kapalı** (`requestTrackingAuthorization: false`) |
| Satın alma | `MockPurchaseService` — “sahte mağaza, test fiyatı” etiketli; başarılı / iptal / bekleyen / ağ hatası / iade senaryoları | `RevenueCatPurchaseService` — anahtar verilmezse `UnavailablePurchaseService` (“mağaza yapılandırılmadı”) |
| Hak | Sahte mağaza defteri (`source: mock`) | RevenueCat doğrulanmış CustomerInfo; yerel kopya yalnızca çevrimdışı açılış için |
| Kayıt | localStorage | Preferences (SharedPreferences / UserDefaults) |
| Analitik | Cihaz içi tampon (geliştirici ekranında) | Aynı; uzak sağlayıcı bağlı değil |

Sahte servisler native derlemede hiçbir zaman seçilmez (`src/services/index.ts`).

## Oyun özeti

Depo kur, araç al (panelvan → orta kamyon → tır), sözleşme kabul et, araç ata, teslimatı izle, gelir/gideri yönet.
İlerleme: şirket seviyesi (XP), itibar kademeleri, seviyeyle açılan araçlar/depo/ekspres ve toplu sözleşmeler, seviye 4'te premium
müşteri (otel), 12 hedef (erken teslim, filo kullanımı, kârlılık serisi, bölgedeki tüm müşteriler, şirket değeri).
Oyun kapalıyken zaman durur (çevrimdışı ilerleme yoktur; saat değiştirerek gelir üretilemez).

## 2.0.1 geliştirme düzeltmesi

`npm run test:planner`: bağımlılık ve Git tabanı testleri.
`npm run build:single` ardından `python3 tests/e2e/ui_blocking.py`: olay kartı/menü dokunma regresyonu.
Python ortamında Playwright ve Chromium gerekir. ZIP'te Git geçmişi yoktur; `--changed` yerine paket adları ya da `--all` kullanın. Yeni bir ilk commit geçmiş sürüm farklarını doğrulamaz.

## 2.8.0 (build 11)

- Açılış: görünür aşamalar; grafik başlatılamazsa nedenli hata kartı, **Yeniden dene** ve **Düşük grafikle dene**;
  WebGL bağlamı geri getirilemezse **Yeniden yükle** uyarısı (kayıt önceden alınır). Test: `tests/e2e/boot_resilience.py`.
- Tır: kullanıcının Tripo "semi truck" modeli (`tools/prepare-truck.mjs <glb>` → `src/assets/semiTruck.json`).
  Dokular köşe rengine pişirilir; iki ayrıntı düzeyi (depo içi / şehir); kabin ve kasa filo kaplamasıyla boyanır;
  5 aks gerçek yer değiştirmeyle döner. Orijinal GLB pakette yoktur. Geliştirici önizlemesi: `npm run dev` → `/truck-preview.html`.
- Forklift: tek parça modelden çatal+taşıyıcı ve teker çiftleri ayrıldı; çatal gerçekten kalkar, tekerler döner.
- Depo rampaları: sarmal kapılar rampada çalışan araç varken açılır. Test: `tests/e2e/truck_forklift.py`.
- Su hareketi çok kareli ölçüm: `tests/e2e/water_motion.py`.
- `tools/prepare-truck.mjs` için geliştirme bağımlılığı: `jpeg-js` (yalnız araç; oyun paketine girmez).

## 2.9.0 (build 12)

- Kamera: iki parmak çevirme = döndürme (sıkıştırma yakınlaştırma ve iki parmak kaydırma ile birlikte, 5° ölü bölge);
  iki parmak hareketi seçim/inşa yapmaz. Masaüstü: sağ tuşla sürükleme döndürür, sürüklemesiz sağ tık eskisi gibi iptal.
  Pusula düğmesi başlangıç yönüne döndürür. Test: `tests/e2e/camera_gestures.py`.
- Depo: forklift ve çalışanlar zemin plakasının üst yüzüne (gerçek geometriden), kamyonlar apron üstüne oturur;
  teker parçası yalnız yuvarlak lastik (dönerken zeminin altına inmez). Test: `tests/warehouse25.test.ts`.
- Binek araçlar: kullanıcının sedan, SUV ve hatchback modelleri (`tools/prepare-car.mjs` → `src/assets/cars/*.json`,
  yakın ≈3,6 bin / uzak ≈0,5 bin üçgen). Otoparkta model başına tek InstancedMesh. Önizleme: `/car-preview.html`.
- Otoparklar: şehirdeki anlamsız renkli kareler (yalnız dekordu, hiçbir sisteme bağlı değildi) yerine 3 farklı düzende
  otopark (asfalt, çizgi, giriş/çıkış + yaya geçidi, yön okları, kaldırım, ağaç adaları, aydınlatma, yeşil alan).
  Hücreler inşa edilebilir kalır; üzerine yol/bina yapılınca o hücredeki parçalar gizlenir. Test: `tests/parking.test.ts`,
  `tests/e2e/parking_lots.py`.
- Deniz: analitik dalga yüzeyi (`src/render/seaShader.ts`): 4 ana dalga + 2 dalgacık, sığ turkuaz → derin lacivert,
  kıyı/rıhtım ve kaya köpüğü, seyrek güneş pırıltısı. Göl/havuz/kanal eski sakin gölgelendiricide.

E2E: `npm run build:single` sonra `npm run e2e -- --all` (paket başına 1–9 dk, yazılım GPU'su). Eski akış paketleri
2.0.1'den beri açılan olay kartlarını `tests/e2e/_dismiss_cards.js` ile sistem kapatmasıyla kapatır (açıkça işaretli kısayol);
kart davranışının kendisi `ui_blocking.py`'de bu betik olmadan test edilir.
