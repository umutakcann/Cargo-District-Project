# Android ve iOS derleme

> Durum: Bu depodaki Android ve iOS projeleri `npx cap add` ile üretildi ve yapılandırıldı.
> **Henüz hiçbir AAB, APK veya iOS arşivi üretilmedi.** Geliştirme ortamında Google Maven deposuna
> erişim ve macOS/Xcode bulunmadığı için Gradle ve Xcode derlemeleri çalıştırılamadı. Aşağıdaki adımlar
> yerel makinede veya `.github/workflows/mobile.yml` ile ilk kez çalıştırıldığında doğrulanmalıdır.

## Gereksinimler (Capacitor 8 resmi belgelerine göre)

| | |
|---|---|
| Node.js | 22+ |
| Android | Android Studio 2025.2.1+; SDK Platform 36 (Capacitor 8 `targetSdkVersion = 36`, `minSdkVersion = 24`) |
| iOS | macOS + Xcode 26+ (Capacitor 8 en az Xcode 26 ister); iOS dağıtım hedefi 15.0 |
| Google Play | 31 Ağustos 2026'dan itibaren yeni uygulama/güncellemeler API 36 hedeflemeli — proje bunu karşılıyor |

Tarihe bağlı mağaza gereklilikleri değişebilir; gönderimden önce
[Google Play hedef API](https://support.google.com/googleplay/android-developer/answer/11926878) ve Apple
“Upcoming Requirements” sayfası kontrol edilmeli.

## Ortak hazırlık

```bash
npm ci
cp .env.example .env.production.local   # yayın kimliklerini doldur (gizli anahtar içermez)
npm run build
npx cap sync
```

`.env.production.local` boşken derleme **test modundadır**: AdMob yalnızca Google'ın resmi test birimlerini kullanır,
RevenueCat anahtarı yoksa mağaza “yapılandırılmadı” görünür. Gerçek reklam için `VITE_ADS_PRODUCTION=1` ve birim
kimlikleri; gerçek satın alma için `VITE_RC_*_KEY` gerekir.

Uygulama kimliği şu an `com.example.cargodistrict` — ilk yüklemeden önce `capacitor.config.ts`,
`src/config/app.config.ts`, `android/app/build.gradle` (`namespace`, `applicationId`) ve Xcode
`PRODUCT_BUNDLE_IDENTIFIER` aynı değere çekilmeli. Paket adı/bundle id mağazada sonradan değiştirilemez.

## Android

```bash
npx cap open android            # Android Studio ile aç, Gradle eşitlemesini bekle
# veya komut satırı:
cd android
./gradlew assembleDebug                                   # cihazda deneme APK'sı
./gradlew bundleRelease -PVERSION_CODE=2 -PVERSION_NAME=1.0.0 -PADMOB_APP_ID=ca-app-pub-XXXX~YYYY
# çıktı: android/app/build/outputs/bundle/release/app-release.aab
```

- **İmzalama:** `android/keystore.properties.example` → `keystore.properties` (depoya eklenmez). Play App Signing
  önerilir; bu durumda yerel anahtar “upload key” olur.
- **AdMob uygulama kimliği:** `-PADMOB_APP_ID` verilmezse Google test kimliği (`~3347511713`) kullanılır.
- **Yönlendirme:** `sensorLandscape`. Sistem çubukları gizli (`SystemBars.hidden`), güvenli alanlar CSS değişkenleriyle.
- **Billing kitaplığı:** RevenueCat Android SDK'sı Play Billing Library'yi getirir. Google Play, belirli tarihlerden
  sonra yeni Billing Library sürümlerini zorunlu kılar; ilk Gradle eşitlemesinden sonra
  `./gradlew :app:dependencies | grep billing` ile sürüm kontrol edilmeli.
- **Test dağıtımı:** Play Console → Test → İç test kanalı; AAB yükle, test kullanıcılarını ekle.
- **Satın alma testi:** Play Console → Ayarlar → Lisans testi'ne test hesaplarını ekle; ürünleri
  (`cd_remove_ads`, `cd_founder_pack`, `cd_fleet_industrial`, tümü tek seferlik/yönetilen ürün) oluştur; RevenueCat'te
  aynı kimlikleri entitlement'lara bağla (`no_ads`, `founder`, `fleet_industrial`).
- **Reklam testi:** Varsayılan test birimleri. Gerçek birimleri kendi cihazında denerken AdMob'da cihazı test cihazı
  olarak ekle; gerçek reklama tıklama.

## iOS (macOS gerekli)

```bash
npx cap open ios     # Xcode; Swift Package Manager bağımlılıkları otomatik çözülür
```

- Signing & Capabilities: Team seç, **In-App Purchase** yeteneğini ekle.
- `ADMOB_APP_ID` build ayarı: varsayılan Google test kimliği (`~1458002511`). Yayın için Release yapılandırmasında
  gerçek kimlikle değiştir veya `xcodebuild ... ADMOB_APP_ID=...`.
- `Info.plist`: yalnızca yatay, `UIRequiresFullScreen`, `GADApplicationIdentifier`, SKAdNetwork (yalnızca Google'ın kimliği
  eklendi; diğer alıcı kimlikleri [Google listesi](https://developers.google.com/admob/ios/3p-skadnetworks)nden eklenmeli),
  `ITSAppUsesNonExemptEncryption = NO`. ATT kapalı olduğu için `NSUserTrackingUsageDescription` **yok**;
  `requestTrackingAuthorization` açılırsa bu anahtar eklenmeli.
- `PrivacyInfo.xcprivacy` projeye eklendi (UserDefaults CA92.1, izleme yok). Arşivden sonra
  Xcode → Organizer → **Generate Privacy Report** ile SDK'larla birleşik rapor kontrol edilmeli.
- **TestFlight:** Product → Archive → Distribute App → App Store Connect. Ya da CI'daki `ios` işi
  (App Store Connect API anahtarı ile).
- **Satın alma testi:** App Store Connect'te tek seferlik (non-consumable) ürünler (`cd.remove_ads`, `cd.founder_pack`,
  `cd.fleet_industrial`), Sandbox test hesabı; RevenueCat'te App Store bağlantısı (App-Specific Shared Secret veya
  In-App Purchase anahtarı RevenueCat paneline girilir, uygulamaya değil).

## Sürümleme

- `package.json` `version` → uygulama içi “sürüm” ve Android `VERSION_NAME` / iOS `MARKETING_VERSION`.
- Android `VERSION_CODE` ve iOS `CURRENT_PROJECT_VERSION` her yüklemede artmalı (CI `github.run_number` kullanır).
- Kayıt dosyası biçimi `SAVE_VERSION` (şu an 2) ile ayrıca sürümlenir; geçişler `src/sim/save.ts` → `migrate()`.

## Doğrulanması gereken cihaz senaryoları (henüz yapılmadı)

Gerçek cihaz erişimi olmadığı için aşağıdakiler **test edilmedi**: kare hızı ve ısınma (orta sınıf Android, eski iPhone),
bellek tüketimi, uzun oturum (1 saat+), ekran kilidi/açma, işletim sistemi tarafından sonlandırma sonrası kayıt,
UMP formu (AB bölgesi debug coğrafyasıyla), gerçek test reklamları, Play/StoreKit sandbox satın alma, iade
sonrası hak düşmesi, Android geri tuşu, çentikli cihazlarda güvenli alanlar, tabletler.
