# Yayın kontrol listesi

## Tamamlanan (bu depoda)

- [x] Mobil yatay arayüz, güvenli alanlar, dokunmatik kontroller (sürükle / sıkıştır / dokun ayrımı), kamera düğmeleri
- [x] Merkez nişangâhlı inşa modu, ayrı onay ve iptal; Android geri tuşu zinciri; arka plan/ön plan yönetimi
- [x] Kalite profilleri (düşük/orta/yüksek), 30/60 FPS hedefi, kaynak temizliği, havuzlama
- [x] Şirket seviyesi, kilitli müşteri (otel), ekspres/toplu sözleşmeler, 12 hedef, gün özeti, 8 adımlı öğretici
- [x] Yedekli, sağlama özetli, sürümlü kayıt; v1 → v2 geçişi; yüklemede tutarlılık onarımı; olay tabanlı + periyodik + arka plan kaydı
- [x] Servis sınırları: Ad / Purchase / Entitlement / Save / Consent / Analytics (+ Settings)
- [x] AdMob (test birimleri), UMP rıza, ATT varsayılan kapalı; ödüllü reklam (sponsor bonusu, teklif yenileme) ve sıklık politikalı geçiş reklamı
- [x] RevenueCat satın alma katmanı; tarayıcıda açıkça etiketli sahte mağaza; ürün kataloğu koddan ayrı, fiyatsız
- [x] Hazır içerikli ürünler: Reklamları kaldır, Kurucu paketi (2 kaplama, cephe, 3 logo, rozet), Endüstriyel filo paketi (2 kaplama)
- [x] Türkçe/İngilizce yerelleştirme altyapısı ve tüm metinler
- [x] Kodla üretilen ses (müzik/efekt/çevre), ayrı ses düzeyleri, isteğe bağlı titreşim, azaltılmış hareket, metin boyutu
- [x] Capacitor 8 Android ve iOS projeleri; yatay yönlendirme; AdMob kimlikleri; iOS gizlilik bildirimi; imzalama iskeleti
- [x] Uygulama simgesi ve açılış ekranları (tüm boyutlar üretildi)
- [x] Gerçek oyun ekranlarından mağaza görüntüleri (TR/EN; Play telefon, iPhone 6.9", iPad 13") ve Play öne çıkan görseli
- [x] TR/EN mağaza metinleri, gizlilik politikası şablonu, Data safety / App Privacy taslakları
- [x] CI iş akışı taslağı (`.github/workflows/mobile.yml`) — **çalıştırılmadı**

## Kalan — dış hesap ve kimlik bilgisi gerektirenler

| # | İş | Nerede yapılandırılır |
|---|---|---|
| 1 | Google Play Console geliştirici hesabı | — |
| 2 | Apple Developer Program üyeliği, Team ID | Xcode Signing |
| 3 | Kalıcı uygulama kimliği (paket adı / bundle id) | `capacitor.config.ts`, `app.config.ts`, `android/app/build.gradle`, Xcode |
| 4 | AdMob hesabı: Android + iOS uygulama kimlikleri, ödüllü ve geçiş reklam birimleri | `-PADMOB_APP_ID`, Xcode `ADMOB_APP_ID`, `VITE_ADMOB_*` |
| 5 | AdMob → Gizlilik ve mesajlaşma: GDPR (UMP) mesajı yayımlama | AdMob konsolu |
| 6 | Mağaza ürünleri (3 tek seferlik ürün) | Play Console, App Store Connect (`products.json` kimlikleriyle) |
| 7 | RevenueCat projesi: Play hizmet hesabı ve App Store bağlantısı, entitlement'lar (`no_ads`, `founder`, `fleet_industrial`), public SDK anahtarları | RevenueCat paneli, `VITE_RC_*` |
| 8 | Android upload anahtarı (keystore) | `android/keystore.properties` |
| 9 | Gerçek destek e-postası, gizlilik politikası URL'si, şirket adı | `VITE_SUPPORT_EMAIL`, `VITE_PRIVACY_URL`, `VITE_COMPANY_NAME` |
| 10 | Gizlilik politikasının yayımlanması (şablon doldurulmalı) | Web sitesi |

**Maliyet notları:** Play Console tek seferlik kayıt ücreti, Apple Developer yıllık üyelik ücreti; RevenueCat belirli bir
aylık gelir eşiğine kadar ücretsiz, sonrası gelir yüzdesi alır — güncel tutarlar resmi fiyat sayfalarından kontrol edilmeli.
AdMob ücretsizdir. Hiçbir ücretli servis satın alınmadı.

## Kalan — teknik

- [ ] İlk Gradle eşitlemesi ve `bundleRelease` (bu ortamda Google Maven erişimi yoktu); Billing Library sürümünün Play gerekliliğini karşıladığının kontrolü
- [ ] Xcode 26 ile ilk derleme ve arşiv (macOS gerekli); SPM bağımlılık çözümü; In-App Purchase yeteneği
- [ ] SKAdNetwork listesinin Google'ın güncel listesiyle tamamlanması
- [ ] Gerçek cihaz testleri: performans/ısınma/pil/bellek, uzun oturum, kilit ekranı, OS sonlandırması, çentikli ekranlar, tabletler
- [ ] Test reklamları ve UMP formu (AB debug coğrafyası) cihazda
- [ ] Play lisans testi ve StoreKit sandbox ile tüm satın alma durumları (başarı, iptal, bekleyen, ağ hatası, geri yükleme, iade)
- [ ] (İsteğe bağlı) AdMob sunucu tarafı ödül doğrulaması (SSV) — bir doğrulama uç noktası gerektirir; şu an istemci tarafı tek seferlik ödül kimliği kullanılıyor
- [ ] Yaş derecelendirme anketleri, Data safety formu, App Privacy etiketi, reklam kimliği beyanı
- [ ] Play iç test kanalı ve TestFlight dağıtımı; ardından kapalı test (Play'in yeni kişisel hesaplar için kapalı test koşulları kontrol edilmeli)
- [ ] Herkese açık yayın (ayrıca yetkilendirilmeden yapılmayacak)

## Sonraki içerik (satışa açılmadı)

`products.json`'da `available: false`: Modern ve Retro filo paketleri, Liman bölgesi genişlemesi. İçerik hazır olmadan
mağazada gösterilmez.

## PC sürümü (Electron)

- [ ] Windows paketini Windows'ta `npm run desktop:win` ile üret, kurulumu ve .zip sürümünü dene
- [ ] Kod imzalama sertifikası (Windows: OV/EV; macOS: Apple Developer ID + notarization) — yoksa SmartScreen/Gatekeeper uyarısı çıkar
- [ ] `electron-builder.yml` içindeki `appId` ve `copyright` alanlarını kendi bilgilerinle değiştir
- [ ] Steam/itch.io gibi bir mağazada satılacaksa o mağazanın hesabı ve şartları ayrıca gerekir (yapılmadı)
- [ ] PC sürümünde reklam ve uygulama içi satın alma yoktur; tüm kozmetikler açıktır (tasarım kararı)
