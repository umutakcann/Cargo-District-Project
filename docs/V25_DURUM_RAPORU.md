# Cargo District 2.5.0 — depo örnek sahnesi
16.10.2026 · build 8 · kayıt v11 (değişmedi)

## Uygulananlar
- ImageGen ile önizleme amaçlı depo sanat yönü konsepti üretildi ve kullanıcıya gösterildi. Konsept oynanabilir ekran görüntüsü veya içe aktarılmış 3B model değildir. Görsel referans olarak kalır; haritaya arka plan olarak yapıştırılmadı.
- Depo kabuğu: dikey cephe kaplamaları, çelik kolon/kirişler, asılı lineer ışık modelleri, paketleme masası ve tartı/terminal. Beton zeminde küçük deterministik veri dokusu; zemin derzleri, yaya şeritleri, rampa kılavuzları ve tamponlar. Statik parçalar mergeStatic ile birleştirildi.
- Işık: sıcak yönlü ışık, daha düşük ortam aydınlığı ve soğuk dolgu ışığı. Gölge boyutu kalite profilinden gelir; düşük kalitede dinamik gölge yoktur. Gece/gündüz depo içi ayrı aydınlatma kontrolü bu pakette eklenmedi.
- Yeni forklift: yuvarlatılmış karşı ağırlık, ayrı lastik/jant, güvenlik kafesi, oturan operatör, direksiyon, mast/taşıyıcı ve hareketli çatallar. Statik ayrıntılar birleştirildi; forklift testinde 30 ağdan az sınırı geçti.
- Forklift sahne yolu: raf kenarı → boş çalışma koridoru → ön çapraz koridor → aktif rampa → geri dönüş. Yükleme/boşaltma yönü ters çevrilir. Alma/bırakma beklemesi, taşıyıcı yüksekliği ve palet görünürlüğü mevcut araç actionTimer/actionTotal bilgisinden türetilir. 1–3 temsili tur; görünen koli sayısı gerçek stok sayacının bire bir temsili değildir. Animasyon stok veya geliri değiştirmez.
- İşçiler rafların içinden yürümek yerine korunan kenar yollarını kullanır; yüksek kalitede üçüncü işçi paketleme istasyonundadır. Kıyafette yelek/reflektör ayrıntısı bulunur. Serbest dolaşan genel amaçlı işçi yapay zekâsı eklenmedi.
- Depoda görünen aracın modeli simülasyondaki panelvan/kamyon/tır sınıfına uyar. Aktif rampa slotu ve araç arka uzunluğu kullanılır; aynı araç için yaklaşma konumu yumuşatılır. Bekleyen/boştaki araç dışarıda durur. Ayrı tır manevra/çarpışma simülasyonu değildir.
- Hafif motor/taşıma sesleri kodla sentezlenir; yalnız açık depo içinde gerçek yükleme/boşaltma ve çalışan simülasyonda tetiklenir. Ses kapatma ve AudioContext askısı korunur. Profesyonel kaydedilmiş ses paketi eklenmedi.

## Doğrulama
- npm run typecheck: başarılı.
- npm test: 27 dosya, 247/247 test başarılı; 9 yeni test.
- Yeni testler: taşıma/boş dönüş/kaldırma evreleri; her rampa ve iki yönde koridor örnekleme; renderın ekonomiyi değiştirmemesi; duraklatma/azaltılmış hareket; gerçek araç sınıfı; iş sonu palet gizleme; kuyruktaki araç; geometri sonluluğu/ağ bütçesi; boş depo ve kalite profil sınırları; ses tetikleme/ses kapalı/askı/sıklık sınırı.
- npm run build:single: başarılı; 2,378.65 KB, gzip 984.21 KB.
- version-sync --check: 2.5.0 (8). git diff --check: temiz.
- Test kısayolları: görsel test fikstürlerinde mevcut araç depoda yükleme durumuna elle kondu ve ilerleme sayacı değiştirildi. Bu testler gerçek yolculuğun fiziksel görünümünü ölçmez. Ses testi AudioContext zamanını ve ses üretim metodlarını taklit eder; dinleme testi değildir.

## Eksikler ve teslim sınırı
Sites ortamında control-browser yok; tarayıcı QA, gerçek GPU gölge/doku görüntüsü, telefon FPS/ısınma, kamera açısından görsel karşılaştırma ve gerçek cihaz ses kontrolü yapılamadı. Alternatif tarayıcı kurulmadı. 'Konsept ile aynı görünüyor', 'mağaza kalitesi doğrulandı' veya 'Blender modeli içe aktarıldı' denemez.

Bu paket iyileştirilmiş prosedürel 3B sahnedir. Profesyonel hazırlanmış GLB varlıkları için WAREHOUSE_ASSET_HANDOFF.md dosyası hazırlandı. Blender/Unreal/Unity editörü bu ortamda kontrol edilmedi. Kayıt/ekonomi ve ücretli haklar değişmedi. Mağazaya gönderilmedi.

## Devir kaydı
Roller sırayla uygulandı; ayrı ajan çalıştırılmadı. Teknik sanat, mühendislik, test, performans bütçesi kod incelemesi, yayın ve gerçeklik incelemesi. Değişenler: OperationsScene, yeni warehouseAssets/warehouseMotion, AudioEngine, game/game, tests/warehouse25 ve warehouseAudio, sürüm dosyaları. Kod/birim doğrulaması geçti; görsel/cihaz kapısı eksik. Sonraki iş: kullanıcının cihaz görüntüsünü bu konseptle karşılaştırmak; özgün GLB modellerini çalışma pivolarını ve gerçek oyun verisini koruyarak sahneye bağlamak.
