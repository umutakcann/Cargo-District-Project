# Teknik yön: Capacitor ile native paketleme

## Mevcut projenin durumu (mobil dönüşüm öncesi)

| Alan | Bulgu |
|---|---|
| Teknoloji | TypeScript, Three.js 0.186, React 19, Vite 8 (~4.500 satır) |
| Oyun döngüsü | 0,1 sn sabit adımlı simülasyon; çizim interpolasyonla; ekonomi kare hızından bağımsız |
| Çizim | Ortografik çapraz kuşbakışı kamera; tekrarlanan dekor `InstancedMesh`; kodla üretilen low-poly modeller |
| Kayıt | Tek localStorage anahtarı, sürüm numaralı; yedek ve otomatik kayıt yoktu |
| Mobil sorunlar | Masaüstü yerleşimi, hover önizlemeli inşa, doğrudan dokunarak yerleştirme, güvenli alan/geri tuşu/yaşam döngüsü yok, metinler bileşenlere gömülü |
| Performans riskleri | Sabit 2048 px gölge haritası, piksel oranı 2'ye kadar, her karede tüm etiketlerin DOM konumlanması, kalite profili ve kare hızı sınırı yok |

## Karar

**Capacitor 8** (WebView). Unity/Godot'a geçiş önerilmedi.

Gerekçe:
- Sahne hafif: instancing ile çizilen low-poly şehir, post-processing yok; tipik çağrı sayısı düşük.
- Simülasyon zaten kare hızından bağımsız; 30 FPS hedefi oyun hızını etkilemez.
- Reklam ve satın alma için Capacitor 8 uyumlu, bakımı süren eklentiler mevcut
  (`@capacitor-community/admob` 8.x, `@revenuecat/purchases-capacitor` 13.x; peer `@capacitor/core >= 8`).
- Yaşam döngüsü (`pause`/`resume`/`backButton`), kalıcı depolama (Preferences), titreşim ve açılış ekranı resmi eklentilerle.
- Mevcut kod ve görsel kimlik olduğu gibi korunur; yeniden yazım riski yok.

WebView koşullarından hangileri **doğrulandı**, hangileri **doğrulanmadı**:

| Koşul | Durum |
|---|---|
| Kararlı dokunmatik kontroller | Tarayıcıda dokunma olaylarıyla otomatik test edildi (sürükleme, sıkıştırma, dokunma ayrımı). Gerçek cihazda doğrulanmadı. |
| Native reklam/satın alma | Entegrasyon kodu yazıldı ve tip denetimi geçti; SDK'lar gerçek cihazda çalıştırılmadı. |
| Yaşam döngüsü | Tarayıcıda görünürlük olaylarıyla test edildi; native `pause/resume` ve OS sonlandırması cihazda doğrulanmadı. |
| Temsilî cihazlarda performans | **Ölçülmedi.** Ölçüm yapılmadan WebView yaklaşımının yeterli olduğu kesinleşmiş sayılmamalı. |

Geri dönüş planı: Gerçek cihaz ölçümleri orta sınıf Android'de kararlı 30 FPS'i düşük profilde bile sağlayamazsa,
`src/sim` (motor bağımsız) ve `src/config` olduğu gibi taşınabilir; yalnızca `src/render` ve `src/ui` yeniden yazılır.

## Performans tasarımı

- **Kalite profilleri** (`src/render/quality.ts`): gölge (kapalı / 1024 / 2048), piksel oranı üst sınırı (1 / 1,5 / 2) ve
  çizim ölçeği, ağaç yoğunluğu (%35 / %70 / %100, seed'e bağlı sabit seçim), görüş mesafesi (sis + en uzak zoom),
  teslimat parçacık sayısı (0 / 10 / 18), kenar yumuşatma (yalnızca yüksek), etiket güncelleme sıklığı.
  Varsayılan cihaz sınıfı tahmini: `hardwareConcurrency`/`deviceMemory` düşükse **düşük**, dokunmatik cihazda **orta**.
- **Kare hızı hedefi:** 30 (varsayılan mobil) veya 60. Sınırlama yalnızca çizimi etkiler; simülasyon gerçek zamana göre ilerler.
- **Arka plan:** `requestAnimationFrame` döngüsü durdurulur, ses bağlamı askıya alınır, oyun duraklatılır ve kaydedilir.
  Dönüşte biriken süre atılır (sıçrama yok). Kare başına en fazla 60 simülasyon adımı; aşılırsa birikim bırakılır.
- **Havuzlama:** para animasyonu DOM öğeleri ve teslimat parçacık `InstancedMesh`'leri havuzdan kullanılır.
- **Kaynak temizliği:** bina/araç yeniden kurulurken geometriler, renderer kapatılırken tüm doku/malzemeler serbest bırakılır;
  kalite değişiminde WebGL bağlamı `forceContextLoss` ile bırakılıp yeniden kurulur.
- **React:** arayüz ~5 Hz `useSyncExternalStore` ile; araç konumları ve etiketler doğrudan DOM/Three.js üzerinden.
- **Fontlar ve sesler pakete gömülü:** ağ isteği yok (çevrimdışı çalışır, üçüncü tarafa IP gönderilmez).

## Ölçülmemiş ve ölçülmesi gerekenler

Bellek tepe değeri, ısınma ve pil tüketimi (30 dk oturum), uzun oturum sızıntısı (1 saat+), ilk açılış süresi,
JS paketi (~1,07 MB, gzip ~300 KB; Three.js dahil) yükleme süresi, düşük profilde orta sınıf Android kare hızı.
Önerilen araçlar: Android Studio Profiler + `chrome://inspect` WebView performans kaydı; Xcode Instruments
(Time Profiler, Allocations, Energy Log) + Safari Web Inspector.
