# v1.3 — Dönüş düzeltmesi, canlı şehir, teslimatla büyüyen işletmeler

## A. Yan çevirme / açılış hatası
**Kök neden (koddan):** telefon dikeyken tam ekran, kapatılamayan bir "cihazını yan çevir" engeli vardı ve yalnızca CSS medya sorgusunun `change` olayıyla kalkıyordu. Ekran dönmezse (döndürme kilidi, dikeye kilitli uygulama içi görüntüleyici) veya olay iframe'e ulaşmazsa oyun hiç açılmıyordu. Ek olarak: WebGL bağlam kaybında siyah ekran, bfcache dönüşünde duran döngü, açılış adımı hata verirse sonsuz açılış ekranı.

**Düzeltme:** `src/platform/viewport.ts` (görünen alanın tek ölçüm kaynağı, gecikmeli yeniden ölçüm), engel yerine "Dikeyde devam et" seçenekli öneri, dikey oynanabilir düzen, renderer'da 0 boyut için sınırlı yeniden deneme, bağlam kaybı/geri gelme, `pageshow`, açılış hatalarında menüye ulaşma, olay zaman damgasıyla dokunma süresi, teşhis paneli (`?diag=1` veya geliştirme sunucusu).

**Denenen senaryolar:** `tests/e2e/rotation_scenarios.py` (21) ve `tests/e2e/touch_regression.py` (26) — masaüstü Chromium mobil emülasyonu. **Gerçek iPhone/Android cihazda test edilmedi.**

## Doğrulanan eski sorunlar
- Teslimat tahmini: kaynak/hedefin gerçek yükleme hızı (depoda rampa seviyesi) ve kısmi son sefer artık hesapta; rampa sırası kesin bilinemediği için süre "min – max (rampa sırasına bağlı)" aralığı olarak gösterilir.
- Yeni oyun: eski oyun ayrı arşiv yuvasına (`cd.save.archive`) taşınır; otomatik yedek onu ezmez; ana menüde "Önceki oyuna dön".
- Reklam gizlilik seçenekleri değişince reklam servisi güncellenir; AdMob SDK yalnızca reklam istenebiliyorsa başlatılır.

## B. Şehir
Bölge kimlikleri (`src/sim/decor.ts`): bahçeli evler / arduvaz çatılı evler / apartman mahallesi, tenteli dükkân ve kafelerle yoğun ticaret merkezi ve simge kuleler, konteyner-tank-hangarlı sanayi avluları, park ve gölet, doğuda kanal, harita dışında yol devamı, ağaç kümeleri ve tarlalar. Kanalın karşısında **henüz oynanamayan** Liman Bölgesi görünümü ("gelecek güncelleme" etiketiyle).

Şehir hayatı (`src/render/ambient.ts`, yalnızca görsel): sağ şeritte yumuşak dönen sivil araçlar, dükkân önünde duran teslimat kamyonetleri, kaldırımda yürüyen yayalar, baca dumanı, depo avlusunda forklift, yüklemede araç–bina arası palet hareketi, gün saatine göre ışık ve akşam yanan sokak lambaları. Ayarlar → "Şehir hayatı" ile kapatılabilir; teslimat sürelerini etkilemez. Lojistik araçları köşelerde yumuşak döner.

Performans (masaüstü Chromium + SwiftShader yazılımsal GPU, 844×390; mobil ölçüm değildir):

| Profil | Çizim çağrısı önce → sonra | Üçgen önce → sonra | render() CPU ms önce → sonra |
|---|---|---|---|
| Düşük | 145 → 153 | 35k → 60k | 1,9 → 2,7 |
| Orta | 297 → 287 | 61k → 103k | 3,2 → 4,6 |
| Yüksek | 297 → 287 | 70k → 116k | 3,6 → 4,3 |

Bina modelleri malzemeye göre birleştirildiği için çizim çağrısı artmadı. Önce/sonra görüntüleri: `docs/store/once-sonra-*.png`.

## C. Teslimatla büyüyen işletmeler
`src/sim/growth.ts`, denge `GROWTH` (`src/config/balance.ts`):
- Mahalle Market → Mahalle Süpermarketi: 50 birim işlenmiş gıda; daha büyük/sık siparişler, %12 daha iyi ödeme.
- Akdere Gıda Atölyesi → Akdere Üretim Tesisi: 80 birim ham gıda; %60 hızlı üretim, büyük sevkiyatlar.
- Merkez Depo → Bölgesel Dağıtım Merkezi: depo araçlarıyla 200 birim; +80 depolama, +2 araç yeri.

İlerleme yalnızca `finishAction` içindeki gerçek boşaltmadan gelir; kayıtta sayı+aşama tutulur, etkiler aşamadan hesaplanır (yükleme ve reklam bonusu tekrar tetiklemez). Testler: `tests/growth.test.ts`.

Denge ölçümü (otomatik açgözlü oyuncu, 4 seed, 1× hız): ilk gelişim 5,7–6,6 dk (depo); atölye 6,8–17 dk; market 7,6–23 dk. Gerçek oyuncu daha yavaş olacağından "ilk 10–15 dk" hedefi **tahmindir, oyuncuyla ölçülmedi**.

Harita: etiketler yakınlık/seçim/önem durumuna göre; "N birim bekleniyor", "N araç boşta", gelişim ilerleme çipleri. Bilgi kartında "Teslimat başlat" ve gelişim kutusu; Şirket → Hedefler'de gelişim listesi.
