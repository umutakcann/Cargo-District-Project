# Derleme ve yayın talimatları (v1.9)

Gereken ortam: Node 22, npm; Android için Android Studio (SDK 36, Build-Tools, JDK 21) ve Google Maven erişimi;
iOS için macOS + **Xcode 26** (iOS 26 SDK; App Store 2026 kuralı) + CocoaPods/SPM.

## 1. Profiller

| Profil | Komut | Kullanım |
|---|---|---|
| dev | `npm run dev` | geliştirme; tanılama paneli, test mağazası |
| test | `npm run build:test` → `npm run cap:sync:test` | kapalı test / TestFlight iç test; yalnızca Google TEST reklamları |
| prod | `npm run cap:sync:prod` | mağaza; önce `release:check --profile=prod` çalışır, hata varsa durur |
| tarayıcı demosu | `npm run build:single` | tek HTML; açıkça etiketli test mağazası |
| PC | `npm run desktop:win` | Electron; mağaza/reklam yok, tüm kozmetik dahil |

## 2. Tek seferlik kurulum (yayıncı)

```bash
npm ci
npm run app-id -- com.<alanadiniz>.cargodistrict --apply   # kalıcı kimlik; ilk yüklemeden sonra DEĞİŞMEZ
cp .env.example .env.prod.local                              # gizli OLMAYAN kimlikler (AdMob birimleri, RC public key, URL'ler)
# Android AdMob uygulama kimliği: ~/.gradle/gradle.properties → ADMOB_APP_ID=ca-app-pub-…~…
# iOS AdMob uygulama kimliği: Xcode › App › Build Settings › ADMOB_APP_ID (Release)
node scripts/update-skadnetworks.mjs <Google'dan indirilen SKAdNetwork listesi>
```

## 3. İmzalama (sırlar depoya ve ZIP'e GİRMEZ)

- Android: `keytool -genkeypair -v -keystore upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload`,
  ardından `android/keystore.properties` (storeFile, storePassword, keyAlias, keyPassword). Her ikisi `.gitignore`'da;
  `release:check` izlenen dosyalarda imza dosyası/anahtar deseni arar. Play App Signing'i açın.
- iOS: Xcode › Signing & Capabilities › Team (otomatik imzalama). Sertifikalar Keychain'de kalır.

## 4. Her sürümde

```bash
npm run version:bump            # build numarası +1 (Play aynı versionCode'u kabul etmez)
npm test && npm run typecheck
npm run cap:sync:prod           # ön kontrol + prod derleme + native kopya
cd android && ./gradlew bundleRelease
node ../scripts/check-native-output.mjs app/build/outputs/bundle/release/app-release.aab   # 16 KB, Billing ≥8, prod içerik
npx cap open ios                # Xcode › Product › Archive › Generate Privacy Report › Distribute
```

## 5. Bu ortamda neden native derlenmedi (tam hata)

```
./gradlew assembleDebug
Downloading https://services.gradle.org/distributions/gradle-8.14.3-all.zip
java.io.IOException: Unable to tunnel through proxy. Proxy returns "HTTP/1.1 403 Forbidden"

gradle assembleDebug (sistem Gradle 8.14.3)
Could not resolve com.android.tools.build:gradle:8.13.0.
Could not GET 'https://dl.google.com/dl/android/maven2/com/android/tools/build/gradle/8.13.0/gradle-8.13.0.pom'.
Received status code 403 from server: Forbidden
```

Gerekli ortam: Google Maven ve Gradle dağıtım sunucusuna erişen bir makine + Android SDK 36. iOS: macOS + Xcode 26.
Tekrar çalıştırma: yukarıdaki 4. adım. `npx cap sync android` bu ortamda **başarılı** çalıştı (web içeriği ve
eklentiler native projeye kopyalandı, profil: test).
