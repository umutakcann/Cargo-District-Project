# Cargo District v1.9 — Yayın adayı durum raporu

Tarih: 11 Ekim 2026 · Sürüm 1.9.0 (build 1) · Kaynak: `git log` (v1.8 → v1.9 commitleri)

Üç durum birbirinden ayrıdır:

| Aşama | Durum |
|---|---|
| **Yayın adayı hazır** (kod, içerik, araçlar, testler) | **Kısmen** — kod tarafı tamam; yayın için aşağıdaki dış erişim maddeleri gerekli |
| **Cihazda doğrulandı** | **Hayır** — fiziksel cihaz testi yapılmadı; tüm sonuçlar tarayıcı emülasyonu (Chromium + SwiftShader) |
| **Mağazaya gönderildi** | **Hayır** — hesap, kimlik, imza, native derleme yok |

Durum etiketleri: **UD** = Uygulandı ve doğrulandı (kod + otomatik test/ekran kanıtı) · **UB** = Uygulandı, doğrulanmayı
bekliyor (native/cihaz/mağaza gerektirir) · **E** = Eksik · **D** = Dış erişim veya kullanıcı bilgisi gerekiyor.

## 1. Özellik durumu

### Oyun akışı (telefon arayüzü, 844×390 dokunma emülasyonu)
| Özellik | Durum | Kanıt |
|---|---|---|
| Yeni oyun → yol → bina → malzeme teslimatı → nüfus/ihtiyaç → hat → yükseltme → mahalle gelişimi → bölüm 2 | UD | `tests/e2e/bolum1_success.py` 61/61, `bolum2_success.py` 62/62, `paket1_v18.py` 25/25 |
| Engellerde neden + çözüm bağlantısı (yol yok → Yol aracı, araç yok → Filo, kaynak yok, para yok…) | UD | InfoPanel `Issue` bileşenleri; `paket1_acceptance.py` 32/32 |
| İlk teslimat ve ilk şehir gelişimi öğreticide görünür | UD | Bölüm 1 görev 3 "malzeme taşı", görev 4 "konut tamamlandı"; görev çipi + "Göster" |
| Serbest oyun hedefleri (5 hedef, kademeli, tek seferlik, kayıtla korunur) | UD | `tests/freeplay.test.ts` 6 test |
| Hava/deniz/demiryolu genişlemeleri | Bilinçli olarak YOK | vaat kaldırıldı (liman etiketi) |

### Görsel
| Özellik | Durum | Kanıt |
|---|---|---|
| Gri görünüm kök nedeni + düzeltme | UD | `CHANGES_v1.9.md`; önce/sonra ölçüm (kroma 0,24→0,25 gündüz; 06:00'da 0,21→0,24, parlaklık 0,25→0,36) |
| Konut/depo görünür yükseltmeleri (kademe modelleri, depo seviyesi) | UD | önceki sürümler + v1.9 iskele |
| Malzemeye bağlı şantiye aşamaları, iskele, işçiler, ekipman, katlar | UD | `buildSite`, `upgradeScaffold`; ekran: `13-tema-santiye.png`, mağaza sahnesi 2 |
| Mesafe ve ses ayarına uyan inşaat sesi | UB | kod: `AudioEngine.construction`; kulakla cihazda dinlenmedi |
| Doğal kıyı, hareketli su | UD | ekran görüntüsü (shore-clear) |
| Oyun saatine bağlı gece–gündüz; pencere/tabela/sokak ışığı | UD | ekran: `10-akdeniz-gece.png`, sahne 6 |
| Bulutlu/yağmurlu hava, yakınlaşınca saydam bulut, gösterge | UD | ekran (clouds-far/near, rain), `collections.test.ts` hava testi |
| Gerçek duruma bağlı baloncuklar | UD | şantiye, gelişiyor, eksik hizmet (adıyla), stok yok, yol yok |
| Düşük kalite / azaltılmış hareket | UD (emülasyon) | düşük kalitede yağmur çizgisi yok; azaltılmış harekette su/bulut/tente sabit |

### Mobil ve kayıt
| Özellik | Durum | Kanıt |
|---|---|---|
| Yatay açılış, dikey uyarısı, döndürme, arka plandan dönüş, grafik bağlamı kaybı | UD (emülasyon) / UB (cihaz) | `mobile_stability.py`, `rotation_scenarios.py` 21/21, `touch_regression.py` 26/26 |
| Çentik güvenli alanları | UB | CSS `--sa-*` değişkenleri; çentikli cihazda denenmedi |
| Tablet düzeni | UD (emülasyon) | iPad 13" mağaza görüntüleri |
| Kamera hareketi / inşa çakışmaması; onay-iptal küçük ekranda | UD (emülasyon) | touch_regression; hat onay düğmesi ≥44 px ve üstte (paket1) |
| Renk dışı işaretler (hat numarası rozeti, metinli durumlar) | UD | renderer `lineBadgeTexture`; paket1 |
| Sürüm geçişi, bozuk kayıt kurtarma, ayrı güvenli yedek | UD | `saves_v19.test.ts` 8 test, `save.test.ts` |
| Teslimat/yükseltme sırasında kaydet-yükle, çift ödül/harcama/kaybolan yük koruması | UD | `saves_v19.test.ts`, `save.test.ts` |
| Dışa/içe aktarma (doğrulama + önceden yedek + geri al) | UD (servis) / UB (native pano/dosya seçici) | `saves_v19.test.ts` |
| "Buluta kaydedildi" yok; satın alma hakkı kayıtta yok | UD | kayıt metninde hak yok (e2e + birim) |

### Native ve yayın
| Özellik | Durum | Kanıt |
|---|---|---|
| Android oyun kategorisi, targetSdk/compileSdk 36 (kaynak) | UD (kaynak) / UB (son AAB) | `release:check` |
| Son AAB'de API, Billing ≥8, 16 KB | UB | `native:check` sentetik paketlerle test edildi; gerçek AAB üretilemedi (aşağıda hata) |
| iOS deployment 15, PrivacyInfo hedefte, SKAdNetwork | UD (kaynak) / D (Google listesi) | `release:check` (1 SKAdNetwork → prod HATA) |
| Sürüm/build tutarlılığı, debug/test/prod ayrımı, prod'da test araçları yok | UD | `version:sync --check`, `buildProfile.ts` |
| Kalıcı uygulama kimliği | D | `npm run app-id` hazır (kopyada denendi); kimlik yayıncının kararı |
| Üretim kontrolü (örnek kimlik, test reklam, mock mağaza, eksik anahtar → hata) | UD | `release:check --profile=prod` 13 hata verir (beklenen; çıktı: `docs/RELEASE_CHECK_prod_result.txt`) |

### Reklam ve satın alma
| Özellik | Durum | Kanıt |
|---|---|---|
| 5 ürün ↔ kimlik ↔ hak ↔ içerik eşlemesi | UD | `STORE_CONTENT_v1.9.md`, `purchases.test.ts`, `collections.test.ts` |
| Mağaza fiyatı yoksa sahte fiyat yok; test fiyatı etiketli | UD | e2e (test mağazası "Test satın alımı") |
| Başarı / iptal / bekleyen / bağlantı / geri yükleme / iade | UD (test mağazası) / UB (gerçek mağaza) | `purchases.test.ts`, `collections_v19.py` |
| Reklam yüklenmezse oyun durmaz; ödül tek sefer; rıza değişince reklam servisi güncellenir | UD (sahte reklam) / UB (AdMob) | `ads.test.ts`, `openAdPrivacyOptions` |
| "Yayında doğrulandı" | **Hayır** | gerçek mağaza testi yapılmadı |

### Koleksiyonlar
| Özellik | Durum | Kanıt |
|---|---|---|
| Akdeniz Mahallesi: 3 cephe × 3 kademe, market, meydan, dekor, gece materyali | UD | `collections.ts`; ekranlar 08–10, mağaza önizlemesi |
| Modern Lojistik: 3 araç gövdesi, seviye cephesi, işaretli rampa, park, şirket rengi tabela, rampa ışıkları, filo önizlemesi | UD | ekran 11, mağaza kartı |
| Şehrimde dene (kayıt/ekonomi/sahiplik değişmez, çıkınca geri döner) | UD | `collections_v19.py` |
| Uygula (tek/tümü/ücretsiz/otomatik, araç/filo), koleksiyon ekranı, yeniden kurulumda geri yükleme | UD (test mağazası) | `collections_v19.py` 24/24 |
| Yükseltme, taşıma, kaydet-yükle sonrası tema korunur | UD | e2e + birim |
| Dekor yerleştir/taşı/döndür/kaldır, hak kaybolmaz | UD | e2e + birim |
| Görünüm oyun değerini değiştirmez | UD | `collections.test.ts` (aynı şehir ± tema → aynı para/nüfus) |
| Kayıt düzenleme içerik açmaz | UD | e2e + birim |
| Lisanslar | UD | `docs/LICENSES.md` (tümü özgün, kodla) |

### Telemetri ve mağaza içeriği
| Özellik | Durum | Kanıt |
|---|---|---|
| Hata raporlama + sınırlı analitik (anahtarsız çalışır, izinsiz göndermez) | UD (birim) / D (DSN) | `telemetry.test.ts`; **uzak raporlama bu sürümde KAPALI** |
| TR/EN mağaza metinleri, ürünler, inceleme notları, destek, gizlilik taslağı, veri güvenliği tablosu | UD (taslak) / D (yayıncı bilgisi) | `docs/store/*_v1.9.md`, `STORE_LENGTHS_RESULT.txt` 44/44 |
| Ekran görüntüleri (gerçek oynanış, doğrulanmış boyutlar) | UD | `docs/store/screenshots_v1.9/` |
| Yaş derecelendirmesi | D | içerik gerçekleri tablolandı; anket yayıncı tarafından doldurulur |

## 2. Doğrulama kapıları

| Kapı | Sonuç | Not / tam hata / tekrar komutu |
|---|---|---|
| Tür denetimi + birim testleri | **Geçti** (`tsc` temiz, Vitest 17 dosya, 179/179) | `npm run typecheck && npm test` |
| Tarayıcı e2e (telefon emülasyonu) | **Geçti**: bolum1 61/61, bolum2 62/62, paket1_v18 25/25, paket1_acceptance 32/32, phase1_city 26/26, touch 26/26, rotation 21/21, koleksiyonlar 24/24, mobile_stability 16/16, mobile_v19 (küçük telefon + tablet) 14/14 | `npm run build:single && python3 tests/e2e/<ad>.py` |
| Android native derleme ve kurulum | **Çalıştırılamadı** (`npx cap sync android` başarılı) | `Could not GET 'https://dl.google.com/dl/android/maven2/com/android/tools/build/gradle/8.13.0/gradle-8.13.0.pom'. Received status code 403 from server: Forbidden` (Gradle dağıtımı da 403). Ortam: Google Maven erişimi + Android SDK 36 + JDK 21. Komut: `npm run cap:sync:test && cd android && ./gradlew assembleDebug && adb install -r app/build/outputs/apk/debug/app-debug.apk` |
| iOS native derleme ve kurulum | **Çalıştırılamadı** | Linux ortam; macOS + Xcode 26 gerekli. Komut: `npm run cap:sync:test && npx cap open ios` → Product › Run |
| Fiziksel cihazda ≥30 dk oturum | **Yapılmadı** | `docs/PLAYTEST_PLAN.md` |
| Dokunmatik inşa ve ekran dönüşü (gerçek cihaz) | **Yapılmadı** (emülasyonda geçti) | |
| Kayıt/yükleme ve sürüm yükseltmesi (cihaz) | **Yapılmadı** (birim/e2e geçti) | v1.8 kurulu cihaza v1.9 yükleyip kaydı aç |
| Çevrimdışı açılış (cihaz) | **Yapılmadı** | uçak modunda aç; tarayıcı derlemesi ağsız çalışır |
| Mağaza test satın almaları | **Yapılmadı** | Play lisans test hesabı / StoreKit sandbox + RevenueCat |
| Reklam ve rıza akışları (gerçek AdMob/UMP) | **Yapılmadı** | test cihazı + AdMob test kimlikleri |
| Kapalı test (12 testçi × 14 gün) / TestFlight | **Yapılmadı** | hesap gerekir |

## 3. Kullanıcının yapması gereken hesap/kimlik işlemleri (kısa liste)
1. Google Play Console hesabı (kimlik doğrulama), Apple Developer Program üyeliği.
2. Kalıcı uygulama kimliğini seç → `npm run app-id -- <kimlik> --apply`.
3. AdMob hesabı: Android/iOS uygulamaları + 4 reklam birimi; UMP mesajları; app-ads.txt (alan adı gerekir).
4. RevenueCat projesi: Play ve App Store bağlantısı, 5 ürün, 5 hak (`no_ads, founder, fleet_industrial, fleet_modern,
   theme_mediterranean`), public SDK anahtarları.
5. Mağazalarda 5 uygulama içi ürünü aynı kimliklerle oluştur ve fiyatlandır.
6. Yükleme anahtarı (Android) ve imzalama (Xcode); sırlar depoya girmez.
7. Gizlilik politikası ve destek sayfasını yayınla (URL), destek e-postası, yayıncı adı.
8. Veri güvenliği / gizlilik etiketi ve yaş anketlerini doldur (taslaklar hazır).
9. Google'ın SKAdNetwork listesini indir → `node scripts/update-skadnetworks.mjs`.
10. Kapalı test: 12 testçi, 14 gün; ardından üretim erişimi başvurusu. TestFlight iç test.

## 4. Yayını engelleyenler / sonraki sürüme kalabilecekler

| Yayını engeller | Sonraki sürüm |
|---|---|
| Native Android/iOS derleme ve imza (dış ortam) | Bulut kaydı (yok; dürüstçe belirtildi) |
| Kalıcı uygulama kimliği | Uzak hata raporlama/analitik sağlayıcısı (isteğe bağlı; şu an kapalı) |
| AdMob/RevenueCat gerçek kimlikleri + mağaza ürünleri | Şehir Işıkları ve diğer önerilen koleksiyonlar (üretilmedi, satışta değil) |
| Gizlilik politikası URL'si, destek e-postası, yayıncı bilgisi | fleet_retro, region_harbor (satışta değil) |
| SKAdNetwork listesi (iOS) | Hava/deniz/demiryolu genişlemeleri |
| Gerçek cihaz testleri (30 dk, döndürme, çentik, çevrimdışı, sürüm yükseltme) | Native pano/dosya seçicili dışa/içe aktarmanın cihazda iyileştirilmesi (Share eklentisi) |
| Mağaza test satın almaları, reklam/rıza testleri | |
| Play kapalı test (12×14) / TestFlight | |
| Son AAB'de `native:check` (16 KB, Billing ≥8, API 36) | |

## 5. Bilinen sorunlar
- Tüm görsel/performans doğrulamaları yazılımla çizimde (SwiftShader) yapıldı; gerçek GPU'da FPS ölçülmedi.
- Dışa aktarma native'de panoya kopyalar; büyük kayıtlarda pano sınırı cihazda denenmedi (metin ekranda da gösterilir).
- Yağmur çizgileri düşük kalitede gösterilmez (bilinçli; yalnızca gökyüzü/ışık değişir).
- İnşaat sesi yalnızca kodla doğrulandı (otomatik testte ses dinlenemez).
- iPad 13" yatay ekranda arayüz öğeleri ekrana göre küçük kalıyor (mağaza görüntülerinde görülüyor); tablet arayüz ölçeği sonraki sürümde büyütülmeli.
- Ekran görüntüsü çekimi sırasında bulunan ve düzeltilen hata: büyük yatay ekranlarda hat çubuğunun tahmin satırı üst üste biniyordu ve panel üst çubuğa taşıyordu (CSS düzeltildi, sahne 3 yeniden çekildi).

## 6. Teslim edilen çıktılar

| Çıktı | Durum |
|---|---|
| `cargo-district-kaynak-v1.9.zip` | Kaynak (git arşivi): imzalama dosyası, `.env.*.local`, `node_modules`, derleme çıktısı yok |
| `cargo-district-v1.9-test.html` | Tarayıcıda açılan tek dosya oyun (test profili; test mağazası açıkça etiketli) — **kurulabilir değil, tarayıcı demosu** |
| `CargoDistrict-PC-Windows-v1.9.zip` | Electron (x64, kurulumsuz) — bu Linux ortamında üretildi; **Windows'ta çalıştırılarak doğrulanmadı** |
| Android APK/AAB, iOS IPA | **Üretilemedi** (bölüm 2, tam hata) |
| `magaza-gorselleri-v1.9.zip` | 5 boyut × 6 sahne × TR/EN + öne çıkan görsel (TR/EN), RGB PNG |
| `v1.9-koleksiyon-ekranlari.zip` | Ücretsiz/paket karşılaştırması, yakın/uzak, gece, yükseltme, şantiye, dekor, mağaza kartları |

Önceki sürümlerin çıktıları (v1.3–v1.8 ZIP/HTML) silinmedi; önceki oyun dosyası `cargo-district-v1.8-onceki.html` olarak saklandı.
Testlerin bir kısmı (bolum1/2, phase1, touch, rotation, paket1_acceptance) hava/koleksiyon değişikliklerinden sonra,
telemetri ve kayıt ekranı eklenmeden önce çalıştırıldı; sonradan yapılan değişiklikler mobile_v19, collections_v19,
paket1_v18, mobile_stability ve tüm birim testleriyle yeniden doğrulandı.
