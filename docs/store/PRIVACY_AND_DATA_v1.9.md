# Gizlilik politikası taslağı, veri güvenliği / gizlilik etiketi cevapları ve yaş derecelendirmesi (v1.9)

> **Taslaktır, hukuki metin değildir.** `{{...}}` alanları ve hukuki uygunluk (KVKK, GDPR, COPPA vb.) yayıncı
> tarafından, gerekirse bir hukukçuyla tamamlanmalıdır. Üçüncü taraf SDK beyanları gönderim günü sağlayıcıların güncel
> belgelerinden doğrulanmalıdır: AdMob (Play Data safety ve iOS gizlilik etiketi rehberleri), RevenueCat (Data safety /
> App Privacy rehberi), hata raporlama sağlayıcısı (etkinleştirilirse).

## 1. Gerçek veri akışı (koddan, kanıtlı)

| # | Akış | Toplanan / işlenen | Nereye | Ne zaman | Kanıt (kaynak) |
|---|---|---|---|---|---|
| 1 | Oyun kaydı, ayarlar, yedekler, reklam sıklık sayaçları, yerel hata kaydı | Oyun durumu; hata metni + zaman | **Yalnızca cihaz** (Capacitor Preferences / localStorage) | Her zaman | `src/services/SaveService.ts`, `src/platform/storage.ts`, `src/game/game.ts` (noteError → `cd.errors`) |
| 2 | Reklam (Google AdMob + UMP) | SDK'nın işlediği: reklam kimliği (Android AAID), IP, cihaz bilgisi, reklam etkileşimi, tanılama. iOS'ta IDFA **istenmez** (ATT kapalı) | Google | Rıza `canRequestAds` iken; satın alınmışsa geçiş reklamı yok | `src/services/ads/AdMobAdService.ts`, `src/services/ConsentService.ts`, `src/config/app.config.ts` (`requestTrackingAuthorization: false`) |
| 3 | Satın alma (RevenueCat → Google Play Billing / StoreKit) | Anonim uygulama kullanıcı kimliği, satın alma geçmişi/makbuz, cihaz bilgisi. **Ödeme bilgisi uygulamaya gelmez.** | RevenueCat, Google, Apple | Mağaza açılınca, satın alma/geri yüklemede, açılışta uzlaştırma | `src/services/purchases/RevenueCatPurchaseService.ts`, `src/services/EntitlementService.ts` |
| 4 | Hata raporlama (isteğe bağlı) | Hata türü/mesajı (≤300 kr, e-posta deseni silinir), temizlenmiş yığın izi (≤12 satır, yol/sorgu yok), uygulama sürümü, derleme profili, platform, dil, ekran adı, açılışta rastgele oturum kimliği | Sentry uyumlu uç nokta (`VITE_CRASH_DSN`) | **Yalnızca** DSN tanımlıysa **ve** oyuncu izin verdiyse | `src/services/CrashReporter.ts`, `tests/telemetry.test.ts` |
| 5 | Analitik (isteğe bağlı) | Olay adı + kısa temizlenmiş parametreler (en çok 12, metin ≤40 kr), sürüm, platform, oturum kimliği | `VITE_ANALYTICS_ENDPOINT` | **Yalnızca** uç nokta tanımlıysa **ve** izin verildiyse; yalnızca izinli olay listesi | `src/services/HttpAnalyticsSink.ts`, `src/services/AnalyticsService.ts` |
| 6 | Hesap, konum, kişiler, kamera, mikrofon, fotoğraf | **Yok** | — | — | `android/app/src/main/AndroidManifest.xml` (yalnızca INTERNET; AD_ID AdMob ile birleşir), `ios/App/App/Info.plist` |

**Bu yayın adayında 4 ve 5 KAPALIDIR** (anahtar tanımlı değil): `npm run release:check -- --profile=prod` çıktısı
"VITE_CRASH_DSN boş: uzak hata raporlama KAPALI" yazar. Etkinleştirilirse aşağıdaki form cevapları güncellenmelidir.

Olay listesi (cihazda; uzağa yalnızca 5. koşulla): tutorial_started/completed, first_road_built, first_building_placed,
first_delivery_completed, chapter_completed, save_error, rewarded_ad_offered/completed, ad_failed, interstitial_shown,
purchase_started/completed/failed/pending/restored (+ yalnızca cihazda kalan oyun içi olaylar).

## 2. Google Play — Veri güvenliği formu (taslak cevaplar)

| Soru | Cevap | Gerekçe / kanıt |
|---|---|---|
| Uygulama kullanıcı verisi topluyor veya paylaşıyor mu? | **Evet** | AdMob ve RevenueCat SDK'ları (akış 2, 3) |
| Toplanan tüm veriler aktarımda şifreleniyor mu? | **Evet** | Yalnızca HTTPS (SDK'lar; isteğe bağlı uç noktalar `https://` zorunlu — `src/services/index.ts`) |
| Kullanıcılar verilerinin silinmesini isteyebilir mi? | Uygulama hesap tutmaz; SDK sağlayıcılarının silme süreci politika metninde belirtilir | Hesap sistemi yok |
| Cihaz veya diğer kimlikler | Toplanıyor, **paylaşılıyor** (reklam) | AdMob beyanı — doğrulanmalı |
| Uygulama etkinliği › Uygulama etkileşimleri | Toplanıyor (reklam etkileşimi, AdMob) | AdMob beyanı — doğrulanmalı |
| Uygulama bilgileri ve performansı › Kilitlenme günlükleri, Tanılama | AdMob beyanına göre; **uzak hata raporlama açılırsa EVET** (isteğe bağlı, izinle) | akış 4 |
| Konum › Yaklaşık konum | AdMob beyanına göre (IP'den) | doğrulanmalı |
| Finansal bilgi › Satın alma geçmişi | Toplanıyor (uygulama işlevi: satın alma doğrulama/geri yükleme) | akış 3 |
| Kişisel bilgiler (ad, e-posta, telefon), kişiler, fotoğraf, ses, dosyalar, takvim, sağlık | **Hayır** | — |
| Reklam kimliği beyanı (Uygulama içeriği › Reklam kimliği) | **Evet**, reklam için | AdMob AD_ID |
| Reklam içeriyor mu | **Evet** | geçiş + ödüllü |

## 3. App Store — Gizlilik etiketi (taslak)

| Kategori | Durum |
|---|---|
| İzleme için kullanılan veriler | **Yok** (ATT istenmez; `NSUserTrackingUsageDescription` yok). ATT açılırsa güncellenmeli. |
| Size bağlı olmayan veriler (SDK beyanlarıyla doğrulanmalı) | Tanımlayıcılar (cihaz kimliği), Kullanım verileri (ürün etkileşimi, reklam verileri), Tanılama, Satın alımlar, Kaba konum (IP) |
| Size bağlı veriler | Yok (hesap yok) |
| `PrivacyInfo.xcprivacy` (uygulama) | İzleme yok; UserDefaults (CA92.1). Hata raporlama açılırsa `NSPrivacyCollectedDataTypes` içine "Crash Data" (bağlı değil, izleme yok, amaç: App Functionality) eklenmeli. SDK manifestleri arşivde birleşir: Xcode › Archive › Generate Privacy Report ile kontrol. |

## 4. Yaş derecelendirmesi (gerçek içerikten — anket sonucu tahmin edilmez)

Anket (Play IARC / Apple yaş derecelendirmesi) şu **içerik gerçekleriyle** doldurulmalıdır:

| Konu | Oyundaki durum |
|---|---|
| Şiddet (çizgi film/gerçekçi), kan | Yok. Yangın olayı vardır: konut yanar, itfaiye söndürür; yaralanma/ölüm gösterilmez. |
| Korku, cinsellik, çıplaklık, küfür, uyuşturucu/alkol/tütün | Yok |
| Kumar / benzetimli kumar, ganimet kutusu | Yok (rastgele ücretli ödül yok) |
| Kullanıcılar arası iletişim, kullanıcı içeriği paylaşımı | Yok (şirket adı yalnızca cihazda) |
| Konum paylaşımı | Yok |
| Dijital satın alma | **Var** (tek seferlik, kozmetik ve reklam kaldırma) |
| Reklam | **Var** (AdMob; `maxAdContentRating: 'General'`) |
| Sınırsız web erişimi | Yok |

Hedef kitle beyanı ürün sahibinin kararıdır (önceki taslak 13+ önerdi). 13 yaş altı seçilirse Google Play Aileler
politikası ve Apple Kids kuralları ayrıca uygulanmalıdır; mevcut reklam yapılandırması buna göre **değildir**
(`tagForChildDirectedTreatment: false`).

---

## 5. Gizlilik politikası taslağı (TR)

**Cargo District Gizlilik Politikası** — Son güncelleme: {{TARİH}}

{{YAYINCI_ADI}} ("biz"), Cargo District oyununu ("Uygulama") sunar. İletişim: {{DESTEK_EPOSTA}}

1. **Hesap yok.** Uygulama ad, e-posta, telefon gibi kişisel bilgilerinizi istemez.
2. **Cihazınızda tutulanlar.** Oyun kaydınız, yedekleriniz, ayarlarınız ve yerel hata kaydınız yalnızca cihazınızda
   saklanır; bize gönderilmez. Bulut kaydı yoktur; uygulamayı silmek bu verileri siler. Dışa aktardığınız kayıt
   dosyası satın alma bilgisi içermez.
3. **Reklamlar.** Uygulama Google AdMob ile reklam gösterir. Google; reklam sunmak, ölçmek ve kötüye kullanımı önlemek
   için reklam kimliği, IP adresi, cihaz bilgileri ve reklam etkileşimleri gibi verileri işleyebilir. Gerekli
   bölgelerde reklamlardan önce onayınız istenir; tercihinizi Ayarlar › Gizlilik ve destek'ten değiştirebilirsiniz.
   iOS'ta uygulamalar arası izleme yapılmaz. Ayrıntılar: Google'ın gizlilik politikası.
4. **Satın almalar.** Ödemeler Google Play veya Apple App Store üzerinden yapılır; ödeme bilgilerinize erişimimiz
   yoktur. Satın almaların doğrulanması ve geri yüklenmesi için RevenueCat anonim bir kimlik ve satın alma kayıtlarını
   işler.
5. **Hata raporları ve istatistik (isteğe bağlı).** {{ETKİNSE:}} Yalnızca Ayarlar'da izin verirseniz, hata türü,
   hata mesajı, temizlenmiş teknik iz, uygulama sürümü, platform ve dil bilgisi {{SAĞLAYICI}} hizmetine gönderilir;
   ayrıca ilk teslimat gibi anonim oyun olayları gönderilebilir. Kayıt dosyanız, ödeme bilginiz, cihaz veya reklam
   kimliğiniz gönderilmez. {{ETKİN DEĞİLSE:}} Uygulama hata raporlarını ve kullanım istatistiklerini cihaz dışına
   göndermez.
6. **Çocuklar.** {{HEDEF KİTLE KARARINA GÖRE}}
7. **Saklama süreleri.** Cihazdaki veriler siz silene kadar; üçüncü tarafların saklama süreleri kendi
   politikalarındadır. {{SAĞLAYICI SAKLAMA SÜRESİ}}
8. **Haklarınız ve başvuru.** {{GEÇERLİ MEVZUAT (KVKK / GDPR) VE BAŞVURU YÖNTEMİ}} — {{DESTEK_EPOSTA}}
9. **Değişiklikler.** Politika güncellenebilir; tarih yukarıda yazar.

## 6. Privacy policy draft (EN)

**Cargo District Privacy Policy** — Last updated: {{DATE}}

{{PUBLISHER_NAME}} ("we") provides the Cargo District game (the "App"). Contact: {{SUPPORT_EMAIL}}

1. **No accounts.** The App does not ask for your name, email or phone number.
2. **Stored on your device.** Your save, backups, settings and local error log are stored only on your device and are
   not sent to us. There is no cloud save; deleting the App deletes this data. Exported save files contain no purchase
   data.
3. **Ads.** The App shows ads via Google AdMob. Google may process data such as the advertising ID, IP address, device
   information and ad interactions to serve and measure ads and to prevent abuse. Where required, your consent is
   requested before ads; you can change it in Settings › Privacy & support. No cross-app tracking on iOS.
4. **Purchases.** Payments are made through Google Play or the Apple App Store; we never access your payment details.
   RevenueCat processes an anonymous ID and purchase records to verify and restore purchases.
5. **Crash reports and statistics (optional).** {{IF ENABLED:}} Only if you allow it in Settings, the error type,
   message, a cleaned technical trace, App version, platform and language are sent to {{PROVIDER}}; anonymous game
   events such as "first delivery" may also be sent. Your save, payment details, device or advertising ID are never
   sent. {{IF NOT ENABLED:}} The App does not send crash reports or usage statistics off your device.
6. **Children.** {{BASED ON TARGET AUDIENCE DECISION}}
7. **Retention.** Data on your device stays until you delete it; third parties' retention is set out in their policies.
   {{PROVIDER RETENTION}}
8. **Your rights.** {{APPLICABLE LAW (GDPR etc.) AND HOW TO MAKE A REQUEST}} — {{SUPPORT_EMAIL}}
9. **Changes.** This policy may be updated; the date above shows the latest version.
