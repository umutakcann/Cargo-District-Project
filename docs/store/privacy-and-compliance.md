# Gizlilik, veri beyanları ve yaş derecelendirmesi (taslak)

> Bu belge gerçek veri akışından hazırlanmış bir **taslaktır**, hukuki görüş değildir. Üçüncü taraf SDK beyanları
> gönderim anında SDK sağlayıcılarının güncel belgelerinden doğrulanmalıdır:
> [AdMob – Play Data safety](https://developers.google.com/admob/android/privacy/play-data-disclosure),
> [AdMob – iOS gizlilik etiketleri](https://developers.google.com/admob/ios/privacy/data-disclosure),
> RevenueCat'in Data safety / App Privacy rehberleri.

## Gerçek veri akışı

| Akış | Ne | Nereye | Ne zaman |
|---|---|---|---|
| Oyun kaydı, ayarlar, reklam sıklık sayaçları | Oyun durumu | Yalnızca cihaz (Preferences) | Her zaman |
| Reklamlar (AdMob) | SDK'nın topladığı veriler: reklam kimliği (Android AAID; iOS'ta IDFA **istenmez**), IP adresi, cihaz bilgisi, reklam etkileşimleri, tanılama | Google | Rıza durumu reklama izin verdiğinde |
| Satın alma doğrulaması (RevenueCat) | Anonim uygulama kullanıcı kimliği, satın alma geçmişi/makbuzları, cihaz bilgisi | RevenueCat (+ Google Play / Apple) | Mağaza açıldığında, satın alma ve geri yüklemede |
| Analitik | Olay adları ve sayısal parametreler | **Cihaz dışına çıkmaz** (uzak sağlayıcı bağlı değil) | — |
| Hesap | Yok | — | — |

İzinler: yalnızca `INTERNET` (Android) ve AdMob SDK'sının birleştirdiği `AD_ID`. Kişiler, konum, kamera,
mikrofon, fotoğraf istenmez. Fontlar ve sesler pakete gömülü; üçüncü taraf CDN/font isteği yoktur.

## Rıza akışları (birbirinden ayrı)

1. **Reklam rızası (Google UMP)** — Gerekli bölgelerde açılışta Google'ın formu gösterilir; `canRequestAds` false iken
   hiçbir reklam istenmez. Ayarlar › Gizlilik ve destek › “Reklam gizlilik seçenekleri” (UMP gerektiriyorsa).
2. **iOS ATT** — Varsayılan yapılandırmada **istenmez**, IDFA kullanılmaz, `NSUserTrackingUsageDescription` yoktur.
   `APP_CONFIG.ads.requestTrackingAuthorization = true` yapılırsa: Info.plist açıklaması eklenmeli, App Store gizlilik
   etiketinde “izleme” beyanı güncellenmeli.
3. **Gizlilik bilgilendirmesi** — Uygulama içi “Gizlilik ve destek” ekranı + gizlilik politikası bağlantısı (`VITE_PRIVACY_URL`).
4. **Analitik izni** — Ayrı anahtar; uzak sağlayıcı eklenene kadar etkisiz (olaylar cihazda kalır).

## Google Play Data safety (taslak cevaplar)

- Veri toplanıyor mu: **Evet** (SDK'lar aracılığıyla). Paylaşılıyor mu: **Evet** (reklam amaçlı Google'a).
- Aktarımda şifreleme: Evet (HTTPS). Veri silme talebi: hesap olmadığı için uygulama tarafında kişisel veri tutulmaz;
  SDK sağlayıcılarının süreçleri belirtilmeli.
- Olası kategoriler (AdMob beyanına göre doğrulanmalı): Cihaz veya diğer kimlikler; Uygulama etkinliği (uygulama
  etkileşimleri); Uygulama bilgileri ve performans (tanılama); Yaklaşık konum (IP'den). Amaç: Reklam veya pazarlama,
  Analiz, Dolandırıcılık önleme.
- Satın alma geçmişi (RevenueCat/Play): Finansal bilgi › Satın alma geçmişi — uygulama işlevi amaçlı.
- Reklam kimliği beyanı (Play Console › Uygulama içeriği › Reklam kimliği): **Evet, reklam için kullanılıyor.**
- Reklam içeriyor: **Evet**.

## App Store gizlilik etiketleri (taslak)

- İzleme için kullanılan veri: **Yok** (ATT kapalı varsayılanda). ATT açılırsa güncellenmeli.
- Size bağlı olmayan veriler (AdMob/RevenueCat beyanlarına göre doğrulanmalı): Tanımlayıcılar (cihaz kimliği),
  Kullanım verileri (ürün etkileşimi, reklam verileri), Tanılama, Satın alımlar (satın alma geçmişi),
  Konum (kaba, IP).
- `PrivacyInfo.xcprivacy` uygulama tarafı: izleme yok, UserDefaults (CA92.1).

## Hedef kitle, yaş derecelendirmesi, aile programları

- İçerik: şiddet, kumar, kullanıcı iletişimi, kullanıcı içeriği **yok**; reklam ve uygulama içi satın alma **var**.
  Rastgele ücretli ödül (ganimet kutusu) yok.
- Önerilen hedef kitle beyanı: **13 yaş ve üzeri** (oyun çocuklara özel tasarlanmadı). Bu beyan ürün sahibinin
  kararıdır; ticari kolaylık için seçilmemelidir. Hedef kitleye 13 yaş altı eklenirse: Google Play Aileler politikası
  (yalnızca Aileler sertifikalı reklam SDK'ları, `tagForChildDirectedTreatment`/`maxAdContentRating` ayarları) ve
  Apple Kids kategorisi kuralları ayrıca uygulanmalı; mevcut yapılandırma buna göre **değildir**.
- IARC (Play) ve Apple yaş derecelendirme anketleri yukarıdaki içerik bilgileriyle doldurulmalı; sonuç anket tarafından
  belirlenir (burada tahmin edilmez).
- Hesap sistemi yok → hesap silme gerekliliği uygulanmaz. RevenueCat anonim kimliği için silme talebi süreci
  gizlilik politikasında açıklanmalı.

---

## Gizlilik politikası şablonu (TR)

> `{{...}}` alanları doldurulmadan yayımlanmamalıdır.

**Cargo District Gizlilik Politikası** — Son güncelleme: {{TARİH}}

{{ŞİRKET_ADI}} (“biz”), Cargo District oyununu (“Uygulama”) sunar. İletişim: {{DESTEK_EPOSTA}}

1. **Hesap yoktur.** Uygulama ad, e-posta veya telefon gibi kişisel bilgilerinizi istemez.
2. **Cihazda tutulan veriler.** Oyun kaydınız ve ayarlarınız yalnızca cihazınızda saklanır; bize gönderilmez.
3. **Reklamlar.** Uygulama Google AdMob ile reklam gösterir. Google; reklam sunmak, ölçmek ve kötüye kullanımı önlemek
   için reklam kimliği, IP adresi, cihaz bilgileri ve reklam etkileşimleri gibi verileri işleyebilir. Gerekli
   bölgelerde reklamlardan önce onayınız istenir ve tercihinizi uygulama ayarlarından değiştirebilirsiniz. iOS'ta
   uygulamalar arası izleme yapılmaz. Ayrıntılar: Google gizlilik politikası.
4. **Satın almalar.** Satın almalar Google Play veya Apple App Store üzerinden yapılır; ödeme bilgilerinize erişimimiz
   yoktur. Satın almaların doğrulanması ve geri yüklenmesi için RevenueCat, anonim bir kimlik ve satın alma kayıtlarını
   işler.
5. **Analitik.** {{Uzak analitik sağlayıcı yoksa:}} Uygulama kullanım istatistiklerini cihaz dışına göndermez.
6. **Çocuklar.** Uygulama 13 yaş altındaki çocuklara yönelik değildir.
7. **Haklarınız ve iletişim.** {{GEÇERLİ MEVZUAT (KVKK/GDPR vb.) ve başvuru yöntemi}} — {{DESTEK_EPOSTA}}
8. **Değişiklikler.** Bu politika güncellenebilir; tarih yukarıda belirtilir.

## Privacy policy template (EN)

**Cargo District Privacy Policy** — Last updated: {{DATE}}

{{COMPANY_NAME}} ("we") provides the Cargo District game (the "App"). Contact: {{SUPPORT_EMAIL}}

1. **No accounts.** The App does not ask for your name, email or phone number.
2. **Data on your device.** Your save game and settings are stored only on your device and are not sent to us.
3. **Ads.** The App shows ads via Google AdMob. Google may process data such as the advertising ID, IP address,
   device information and ad interactions to serve and measure ads and prevent abuse. Where required, your consent is
   requested before ads, and you can change your choice in the App's settings. No cross-app tracking on iOS.
4. **Purchases.** Purchases are made through Google Play or the Apple App Store; we never access your payment details.
   RevenueCat processes an anonymous ID and purchase records to verify and restore purchases.
5. **Analytics.** {{If no remote provider:}} The App does not send usage statistics off your device.
6. **Children.** The App is not directed to children under 13.
7. **Your rights and contact.** {{APPLICABLE LAW (GDPR etc.) and how to make a request}} — {{SUPPORT_EMAIL}}
8. **Changes.** This policy may be updated; the date above reflects the latest version.
