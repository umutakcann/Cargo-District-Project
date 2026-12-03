# v1.9 — Yayın adayı + iki kozmetik koleksiyon

## Gri görünüm (kök neden)
- Ölçüm (ekran görüntüsü doygunluk/kroma): sis **etkisiz** (sisli/sissiz aynı değer; kamera 90 birim, sis 128'de başlıyor),
  arayüzde kanvası soldurun filtre **yok**. Kök nedenler: (1) yeni oyun 06:00'da başlıyor ve eski ışık eğrisinde 06:00
  şafak (güneş %49) idi; 19:00–05:00 ışık yalnızca kısılıyordu → tüm renkler aynı oranda kararıp çamurlu griye dönüyordu;
  (2) izometrik kamera çoğunlukla çatıları görür ve çatıların çoğu gri/arduvaz tondaydı.
- Düzeltme: şafak 04:30–06:30, alacakaranlık 19:00–21:00; gece ay ışığı mavisi + korunan ortam ışığı + koyu lacivert
  gökyüzü; pencere/lamba/tabela gece yanar (`GLOW`, `withNightWindows`); çatı paletine kiremit, yeşil çatı, mavi
  arduvaz eklendi (dünya üretimi RNG akışı değişmeden). Parlaklık/pozlama artırılmadı (exposure 1.0).

## Yayın yapılandırması
- `android:appCategory="game"`; sürüm tek kaynak (`package.json` + `release.json`), `npm run version:sync|bump`.
- `npm run app-id -- <kimlik> --apply`: kimliği 8 yerde değiştirir, com.example'ı reddeder, MainActivity'yi taşır.
- Derleme profilleri dev/test/prod; prod'da test mağazası, tanılama paneli, `?debug` kancası ve geliştirici kontrolleri
  yok; test reklam kimliğine düşmez.
- `npm run release:check -- --profile=prod|test`; `npm run native:check <aab>` (16 KB ELF hizalaması, Billing sürümü,
  prod içerik, targetSdk). `scripts/update-skadnetworks.mjs`.
- Liman etiketi artık vaat içermez ("şehir sınırı dışında, inşaata kapalı").

## Oyun
- Serbest oyun hedefleri (bölüm 2 sonrası): nüfus, hizmet kapsamı, başarılı teslimat, mahalle uzmanlığı, lojistik
  verimliliği; kademeli, tek seferlik, kayıtla korunur.
- Kayıt v7 (`freePlay`, `looks`), v6'dan geçiş.

## Kayıt
- Ayrı güvenli yedek (en çok 10 dk'da bir), yükleme sırası ana → yedek → güvenli → eski.
- Doğrulamalı dışa/içe aktarma, içe aktarmadan önce ayrı yuvaya yedek, geri alma; kayıt durumu (yalnızca cihaz).

## Görsel / ses
- Hava durumu (yalnızca görsel; açık/bulutlu/yağmurlu; bulutlar yakınlaşınca saydamlaşır; inşa modunda silik),
  hava göstergesi, ayarlar (hava, gece-gündüz).
- Doğal kıyı (kum, ıslak kum, köpük, taş, kamış), hareketli su dokusu.
- Şantiyede işçiler ve beton mikseri; konut kademe atlarken iskele, işçi, malzeme.
- Mesafe ve efekt ses düzeyine bağlı inşaat sesi.
- "Hizmet eksik" baloncuğu hangi hizmetin eksik olduğunu yazar; hat numarası rozeti (renge bağlı olmayan işaret).

## Koleksiyonlar
- **Akdeniz Mahallesi** (yeni ürün `theme_mediterranean`) ve **Modern Lojistik** (mevcut `fleet_modern` kimliği
  tamamlandı; Endüstriyel Filo ile çakışmaz — o yalnızca kaplama, bu gövde + depo).
- Mağaza kartı: oyun modelleriyle çizilmiş gündüz/gece görüntüsü, içerik, uygulanabilirlik, gereken ilerleme, kalıcılık
  notu, mağaza fiyatı; "Şehrimde dene" (kayda/ekonomiye dokunmaz, sim duraklar).
- Satın alma sonrası Koleksiyon/Uygula; tek bina / tüm uygun binalar / ücretsize dön / yeni binalara otomatik;
  araç bazında / tüm filo; şirket rengi; dekor aracı (yerleştir, taşı, döndür, kaldır).
- Sahiplik yalnızca EntitlementService'te; kayıtta yalnızca seçim. Kayıt düzenlemek içerik açmaz (test edildi).

## Telemetri
- İsteğe bağlı hata raporlama ve uzak analitik (anahtar + oyuncu izni şart); ek olaylar. Bu sürümde kapalı.

## Mağaza
- TR/EN metinler, 5 ürün açıklaması, inceleme notları, destek sayfası, gizlilik taslağı, veri güvenliği tablosu,
  eksik bilgi listesi, uzunluk denetimi, gerçek oyun ekran görüntüleri (doğrulanmış boyutlar).
