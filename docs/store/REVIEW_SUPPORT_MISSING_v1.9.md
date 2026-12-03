# İnceleme notları, destek sayfası ve eksik bilgi listesi (v1.9)

## 1. İnceleme ekibine notlar / Notes for the review team

### TR
- Hesap veya giriş gerekmez. Uygulama çevrimdışı oynanır.
- Başlangıç: Ana menü › **Yeni oyun**. Üstteki görev çipindeki **Göster** her adımda doğru aracı açar.
  İlk 5 dakikada: yol çiz (İnşa › Yollar), konut yerleştir, şantiyeye malzeme taşı (konut kartı › Malzeme taşı),
  market kur ve haritada iki binaya dokunarak dağıtım hattı aç.
- Uygulama içi satın alımlar: Duraklat menüsü › **Mağaza**. Ürünler tek seferlik ve kozmetiktir (Reklamları kaldır
  hariç). Koleksiyonlar mağaza kartındaki **Şehrimde dene** ile satın almadan önizlenir; önizleme kayda ve
  ekonomiye dokunmaz. Satın alma sonrası **Koleksiyon** ekranında "Uygula" seçenekleri açılır.
- **Satın alımları geri yükle**: Mağaza ekranının altında.
- Reklamlar: ödüllü reklamlar yalnızca oyuncu düğmeye basınca gösterilir (sponsor bonusu, teklif yenileme). Geçiş
  reklamları öğretici ve Bölüm 1 boyunca gösterilmez; sonrasında en erken 10 dakika aktif oyundan sonra, saatte en
  çok 3 kez, yalnızca gün özeti/hedef ekranı kapatıldıktan sonra.
- Gizlilik: Duraklat › Ayarlar › **Gizlilik ve destek** (reklam gizlilik seçenekleri, politika bağlantısı, isteğe
  bağlı tanılama izni). iOS'ta ATT istenmez.
- Kayıt: Duraklat › **Kayıt ve yedek** (dışa/içe aktarma). Bulut kaydı yoktur.
- Test hesabı: {{GEREKİRSE: sandbox/lisans test hesabı bilgisi — sırları buraya değil App Store Connect / Play Console
  alanına yazın}}

### EN
- No account or sign-in. The game plays offline.
- Start: Main menu › **New game**. The **Show** button on the task chip opens the right tool at every step. In the
  first 5 minutes: draw a road (Build › Roads), place a home, haul materials to the site (home card › Haul
  materials), build a market and tap two buildings on the map to create a delivery line.
- In-app purchases: Pause menu › **Store**. All products are one-time; all except Remove Ads are cosmetic.
  Collections can be previewed before purchase with **Try in my city**; the preview does not touch the save or the
  economy. After a purchase the **Collection** screen opens with "Apply" options.
- **Restore purchases** is at the bottom of the Store screen.
- Ads: rewarded ads are only shown when the player taps the button (sponsor bonus, offer refresh). Interstitials are
  never shown during the tutorial or Chapter 1; afterwards at the earliest after 10 minutes of active play, at most 3
  per hour, only after the day-summary/goal screen is closed.
- Privacy: Pause › Settings › **Privacy & support** (ad privacy options, policy link, optional diagnostics consent).
  ATT is not requested on iOS.
- Saves: Pause › **Saves & backup** (export/import). There is no cloud save.

## 2. Destek sayfası içeriği / Support page

### TR — Cargo District Destek
**İletişim:** {{DESTEK_EPOSTA}} · Yanıt süresi: {{SÜRE}}

**Sık sorulanlar**
- *Kaydım nerede?* Yalnızca cihazında. Duraklat › Kayıt ve yedek ekranında son kayıt zamanını görürsün. Bulut kaydı yok;
  cihaz değiştirmeden önce **Kaydı dışa aktar**, yeni cihazda **İçe aktar**.
- *Kaydım açılmıyor.* Oyun önce yedekten, sonra güvenli yedekten açmayı dener ve bunu bildirir. Yine açılmazsa
  Ayarlar › Hata kaydı'nı kopyalayıp bize gönder.
- *Satın aldığım içerik görünmüyor.* Mağaza › **Satın alımları geri yükle**. Satın alımlar mağaza hesabına bağlıdır;
  Android ile iOS arasında aktarılmaz. Görünüm uygulamak için Mağaza › Koleksiyon › Uygula.
- *Reklamları kaldır neyi kaldırır?* Geçiş reklamlarını. İsteğe bağlı ödüllü reklamlar yerinde kalır; izlemek senin seçimin.
- *İade:* Google Play / App Store iade süreçleri geçerlidir; iade edilen içerik ücretsiz görünüme döner, şehrin etkilenmez.
- *Gizlilik:* {{GİZLİLİK_POLİTİKASI_URL}}

### EN — Cargo District Support
**Contact:** {{SUPPORT_EMAIL}} · Response time: {{TIME}}

- *Where is my save?* Only on your device. Pause › Saves & backup shows the last save time. There is no cloud save;
  **Export save** before changing devices and **Import** on the new one.
- *My save won't open.* The game tries the backup and then the safe backup, and tells you. If it still fails, copy
  Settings › Error log and send it to us.
- *My purchase isn't showing.* Store › **Restore purchases**. Purchases belong to your store account and don't transfer
  between Android and iOS. To apply a look: Store › Collection › Apply.
- *What does Remove Ads remove?* Interstitial ads. Optional rewarded ads stay available at your choice.
- *Refunds:* Google Play / App Store refund processes apply; refunded content returns to the free look, your city is unaffected.
- *Privacy:* {{PRIVACY_POLICY_URL}}

## 3. Eksik bilgi listesi (yayıncının sağlaması gerekir — uydurulmadı)

| Bilgi | Nerede kullanılır | Nereye yazılır |
|---|---|---|
| Yayıncı / geliştirici adı (kişi veya şirket) | Mağaza listesi, gizlilik politikası, destek sayfası, `VITE_COMPANY_NAME` | Play Console, App Store Connect, `.env.prod.local` |
| Kalıcı uygulama kimliği (ters alan adı, ör. com.<alanadınız>.cargodistrict) | Paket adı / bundle id (ilk yüklemeden sonra değişmez) | `npm run app-id -- <kimlik> --apply` |
| Destek e-postası | Mağaza, uygulama içi destek, politika | `VITE_SUPPORT_EMAIL` |
| Gizlilik politikası URL'si (yayında, herkese açık) | Mağaza formları, uygulama içi bağlantı | `VITE_PRIVACY_URL` |
| Destek sayfası / pazarlama URL'si | App Store Connect (Support URL zorunlu) | App Store Connect |
| Kullanım koşulları URL'si (isteğe bağlı) | Uygulama içi | `VITE_TERMS_URL` |
| Hukuki adres / ticari bilgi (AB DSA "trader" beyanı için gerekiyorsa) | Play Console / App Store Connect | konsollar |
| AdMob uygulama kimlikleri (Android, iOS) ve 4 reklam birimi | Native yapılandırma | `ADMOB_APP_ID` (gradle / Xcode), `.env.prod.local` |
| RevenueCat public SDK anahtarları (goog_…, appl_…) | Satın alma | `.env.prod.local` |
| Hedef kitle / yaş kararı | Formlar, reklam ayarı | Konsollar + `app.config.ts` |
| Hata raporlama sağlayıcısı ve DSN (isteğe bağlı) | Telemetri | `VITE_CRASH_DSN` (+ politika metni) |
| Google'ın güncel SKAdNetwork listesi (indirilmiş dosya) | iOS Info.plist | `node scripts/update-skadnetworks.mjs <dosya>` |
| Gerçek mağaza fiyatları | Mağazada tanımlanır; kodda fiyat YOK | Play Console / App Store Connect |
