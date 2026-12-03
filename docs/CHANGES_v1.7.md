# v1.7 · Şehir kurma özgürlüğü, hizmetler ve Bölüm 2 · Nehir Mahallesi

Bu sürüm v1.6.1 kaynağı üzerinde, brifin uygulama sırasına göre dört aşamada yapıldı: (A) inşa kontrolü ve mobil
kararlılık, (B) altı hizmet binası ve konut gelişimi, (C) görünüm ve sevkiyat okunurluğu, (D) Bölüm 2. Mevcut sistemler
(yol, inşaat, hat, köprü, kayıt, reklam, mağaza) korunmuştur; v1.6 kayıtları otomatik olarak v5'e geçer.

## A · İnşa araçları ve mobil kararlılık
- **İnşa düğmesi** sol rayın en üstünde, sinyal renginde. Katalog beş kategori: Yol, Konut, Hizmet, Lojistik, Arazi.
  Kilitli seçenekler gizlenmez; kilidin nedeni kartta yazar ("Köprü tamamlanınca açılır", "Seviye 3").
- **Yol önizlemesi**: başlangıç ve bitiş sarı işaret; hücreler durum renginde (yeni / yükseltme / mevcut / geçersiz);
  maliyet; **ağa bağlanıp bağlanmadığı** ("ağa bağlı" / "ağa bağlı değil: araçlar kullanamaz"); kopuk binaları yeniden
  bağlıyorsa adları. Para yalnızca onayda kesilir; iptal seçimi temizler.
- **Yol yükseltme aracı**: yalnızca mevcut yolu ana yola çevirir (farkı öder); yola değmeyen hücre geçersiz.
- **Yerleştirme önizlemesi**: ayak izi, giriş oku, durum satırında giriş yönü ("giriş batıda"), yol bağlantısı ve
  **hizmet kapsamı** (yol hizmetlerinde ulaşılan yol hücreleri mavi, yürüme menzilinde halka; kapsanan konutlar yeşil;
  "kapsama: N konut").
- **Geri alma** (son inşa işlemi, ~3 oyun saati içinde): yol çizimi, yol kaldırma, inşaat (malzeme gelmeden), taşıma,
  arazi alımı (arazi boşken). Para tam iade edilir ve günlük hesapta kalem geri alınır. Güvenli değilse düğme pasiftir ve
  nedeni yazılıdır: görev ödülü alındı, araç yolu kullanıyor, yol bir binanın girişi oldu, malzeme teslim edildi…
- **"Göster"**: görevin aracını açar ve haritada uygun bölgeyi gösterir: kurallara uyan önerilen yer (hizmetlerde en
  çok konutu kapsayan yer), yol için içeri en uzun boş hat açılabilen başlangıç ve nabız atan işaret.
- **Grafik bağlamı kaybı**: kayıt hemen alınır, olay hata kaydına yazılır, bağlam geri gelince grafik yeniden kurulur.
  Kendi kendine tetiklenen kayıp (kalite değişiminde eski bağlamın kapatılması) kayda düşmez (dinleyici önce kaldırılır).
- **Hata kaydı**: tanılama paneli kullanıcı sürümünde kapalı kalır; son 30 hata cihazda saklanır (Ayarlar → Hata kaydı:
  kopyala/temizle). Kişisel veri içermez.
- **Ayrıntılı grafik**: gölge (kaliteye göre / kapalı), efektler (tam / azaltılmış), sivil yoğunluğu (kapalı / düşük / normal).
- **Küçük yatay ekran**: üst çubuk 42 px, ray 58 px, görev çipi daraltıldı; kalıcı arayüz ekranın %19'u (844×390).
- **Geçiş reklamı**: inşa modu, açık panel (filo/hat) veya seçim varken karar "oyuncu meşgul" (test edildi).

## B · Şehir hizmetleri ve konut gelişimi
| Yapı | Erişim | Kapasite | Gider/gün | Etkisi |
|---|---|---|---|---|
| Park | 5 hücre yürüme | — | ₺30 | +10 memnuniyet; Bahçeli konut koşulu |
| Okul | 20 hücre yol | 100 sakin | ₺180 | +10; Bahçeli konut koşulu |
| Eğlence merkezi | 24 hücre yol | 24 ziyaretçi/saat | ₺220 | Bilet ₺30; 4 ziyaretçi 1 tüketim malı; stokluyken +10 |
| İtfaiye | 22 hücre yol | — | ₺150 | Kapsamdaki yangını söndürür; Konforlu konut koşulu |
| Sağlık merkezi | 22 hücre yol | 140 sakin | ₺200 | +10; Konforlu konut koşulu |
| Polis merkezi | 22 hücre yol | — | ₺150 | +10 güvenlik; Konforlu konut koşulu |

- Hepsi köprüden sonra açılır; itfaiye ve sağlık seviye 3, polis seviye 4. Hiçbiri birinci kademe konut için zorunlu değil.
- **Konut kademeleri**: 1 Mahalle evi (14) → 2 Bahçeli konut (22: market + park + okul) → 3 Konforlu konut (30: + sağlık,
  itfaiye, polis). Koşullar 25 sn kesintisiz sağlanınca yükselir; koşul kaybolursa 90 sn telafi süresinden sonra bir kademe geriler.
- **Memnuniyet** (0–100) vergi çarpanını değiştirir: vergi × (0,8 + 0,4 × memnuniyet/100).
- **"Bu bina neden gelişmiyor?"**: konut kartında sonraki kademe, her hizmet için ✓/✗ ve nedeni (yok / menzil dışı /
  "okul erişimde ama dolu"), isteğe bağlı olanlar ayrı; eksik hizmet için "Kur" düğmesi; gerileme geri sayımı.
- **Yangın**: Bölüm 2'de, en az 3 konut varken, iki oyun günü aralıkla en çok bir olay (simülasyonun kendi rastgele
  akışıyla, kayıtla tekrarlanabilir). İtfaiye kapsamındaysa 12 sn'de söner; değilse hasar bırakır: kapasite yarıya iner,
  memnuniyet düşer, kartta "Onar (₺400)" (oyun içi para; satın alma değil).
- Her hizmetin ayrı modeli, durum ekranı (menzil, kapsanan konut, hizmet alan sakin, gider; dolu ise "ikinci bina kur")
  ve kayıt desteği var. Eğlence merkezi dağıtım hattının hedefi olabilir.

## C · Görünüm ve sevkiyat
- Konutlar için kimliğe bağlı çeşitleme (duvar, çatı rengi ve biçimi, ayna yerleşim) ve **üç kademe modeli** (tek katlı ev;
  iki katlı veranda/çit/bahçeli ev; balkonlu, çatı teraslı üç katlı sıra ev) + doluluk izleri.
- Şehir dekor evlerinde konuma bağlı yükseklik, genişlik, çatı biçimi ve renk çeşitlemesi (yalnızca görsel; harita verisi değişmez).
- Yollar bölgeye göre ayrışır: mahalle yolu (açık asfalt), ticaret caddesi (geniş açık kaldırım), sanayi yolu (koyu,
  sarı kenar çizgisi), ana yol (en koyu, çift sarı).
- Boş şehir arsaları iki tonlu imar parselleri, ölçüm kazıkları, tabela ve çayır öbekleri; oyuncunun arazisi seçim
  modunda da hafif yeşil ton ve sınır kazıklarıyla görünür.
- Lojistik girişlerinde (depo, tesisler, AVM) sarı ok işaretleri.
- Araç durum geçişleri: yüklemeden yola çıkışta yeşil, varışta sarı halka (yalnızca ekrandaysa); seçili araçta yük,
  hedef, kalan rota hücresi, hat ve **bekleme nedeni** (rampa dolu, yol yok, hat durumu, görev yok).
- Ölçülü teslimat sesi: yalnızca ekrandaki boşaltmada, en sık 1,5 sn'de bir.
- Harita çipleri: yangın, hasarlı, "gelişiyor" ilerleme çubuğu, "hizmet eksik", eğlence merkezinde "stok yok".
- Oyuncu konutlarının adları yalnızca yakında görünür (etiket kalabalığı azaltıldı).

## D · Bölüm 2 · Nehir Mahallesi (köprü açılınca)
1. Nehir kıyısında arazi aç · 2. Yeni araziyi yola bağla · 3. Nehir kıyısına 2 konut · 4. Sakinler yeşil alan istiyor (park) ·
5. Çocuklar okula uzak (okul) · 6. İlk gelişmiş konut · 7. Mahalleye eğlence merkezi · 8. Eğlenceye düzenli tedarik (2 sefer) ·
9. Talep arttı: ikinci hat · 10. Depo kararı (doğuya depo **veya** ana depoyu genişlet; pencere iki seçeneğin bedelini,
günlük giderini ve rota uzunluğunu yan yana gösterir).
- Görevler oyunun durumundan okunur: önceden yapılan doğru işlem (ör. ana depo zaten genişletilmiş) tanınır.
- Ödül: **Nehir Meydanı** köprünün doğu ucunda açılır (çeşme, fener, ağaç, bayrak; yakındaki konutlara +10 memnuniyet) ve ₺2.500.
- Bölüm süresi iddia edilmez: insan oyuncuyla ölçülmedi.

## E · Trafik kapasitesi (yol planlaması bir yönetim kararı)
- Her yol hücresinin yükü: bölge tabanı (mahalle 1,2 · ticaret 3 · sanayi 2,2) × saat çarpanı (07–09 ×1,45, 17–19 ×1,55,
  gece ×0,5) + yakındaki binaların çektiği trafik (AVM, depo, fabrika, market, okul sabah, eğlence akşam; yol boyunca 3
  hücre azalarak yayılır). Kapasite: **yerel yol 6, ana yol 16**.
- Yük kapasiteyi aşarsa o hücrede hız (kapasite/yük)^1,2 oranında düşer (en az %50). Rota bulucu tıkalı hücreleri
  pahalı sayar: araçlar mümkünse yoğun caddeyi dolanır. Başlangıç haritasında gece 0, öğlen 2, akşam yoğunluğunda 11 yerel
  yol hücresi tıkanır (birim testte ölçülen değer).
- **Görünür**: yol çizme, yükseltme ve kaldırma araçlarında yollar sarı (yoğun), turuncu (tıkalı), kırmızı (çok tıkalı)
  boyanır. Yükseltme önizlemesi "akşam yoğunluğunda N tıkalı hücre var; yükseltme M hücreyi açar" der; ana yol bile
  yetmiyorsa alternatif güzergâh önerir. Seçili araç kartında "Trafikte: hız %X" ve rotada kalan tıkalı hücre sayısı,
  hat kartında "rotada N tıkalı hücre" ve **Yükseltme aracı** düğmesi.
- Trafik yalnızca saatten, yol ağından ve binalardan türetilir; kayda yazılmaz ve yüklemede aynı sonucu verir (testli).
  Oyuncunun kendi kamyonları yüke katılmaz: filo küçük, kayıt deterministik kalsın diye. Ana yol seviye 3'te açılır.

## F · Boş şehir arsaları
- Şehir merkezindeki inşa edilebilir arsa blokları tek tip dama yerine 2×2 parçalar hâlinde çeşitlenir: çayır, çiçekli
  çayır, çakıl, geçici otopark (çizgi ve park etmiş araba), mahalle bostanı. Hepsi yalnızca görsel; arsa inşa edilebilir
  kalır, üzerine yol ya da bina gelince o hücredeki süs kalkar.

## Kayıt v5
- Yeni alanlar: konut kademesi ve sayaçları, memnuniyet ve hizmet durumu, yangın, hizmet binaları, Bölüm 2 durumu, son yangın zamanı.
- v4 → v5 geçişi: mevcut konutlar 1. kademeden başlar, Bölüm 2 durumu boş başlar, Nehir Meydanı alanı seed'den eklenir;
  para, stok ve nüfus değişmez. Geri alma geçmişi kayda yazılmaz.

## Bilerek eklenmeyenler
- Hava, deniz ve demiryolu için menü veya düğme yok (sonraki genişleme: gerçek hava kargo zinciri).
- Yeni satılık paket yok: mağazada yalnızca önizlemeli, tamamlanmış araç kaplamaları ve depo cepheleri var. Dekor teması
  hazır olmadığı için satılmıyor.
- Kereste/çelik malzeme yok. Oyuncunun kendi kamyonları trafik yüküne katılmaz (bkz. E).

## Test sonuçları (v1.7, son derleme)
Ortam: Linux bulut kapsayıcısı, Node 22, masaüstü Chromium (Playwright) + SwiftShader yazılım çizimi.
**Emülatör ve fiziksel cihaz testi yapılmadı**; telefon satırları tarayıcıda telefon emülasyonudur (844×390, dokunma).

| Test | Ortam | Sonuç |
|---|---|---|
| `tsc --noEmit` | Node | temiz |
| `npm test` (vitest) | Node | 138/138 |
| `bolum2_success.py` | Tarayıcı: telefon emülasyonu (dokunma) + masaüstü (fare) | 62/62 |
| `mobile_stability.py` | Tarayıcı: telefon emülasyonu | 16/16 |
| `bolum1_success.py` | Tarayıcı: telefon + masaüstü | 57/57 |
| `paket1_acceptance.py` | Tarayıcı | 32/32 |
| `phase1_city.py` | Tarayıcı | 26/26 |
| `touch_regression.py` | Tarayıcı: telefon emülasyonu | 26/26 |
| `rotation_scenarios.py` | Tarayıcı: görünüm alanı değişimi | 21/21 (önceki koşularda S4 bazen zaman aşımına düşüyor) |
| Emülatör (Android/iOS) | — | yapılmadı |
| Fiziksel cihaz | — | yapılmadı |

FPS ve bellek ölçülmedi: SwiftShader sonuçları telefonu temsil etmez.
Bazı tarayıcı kontrolleri SwiftShader'ın düşük kare hızı nedeniyle zamanlamaya duyarlıydı; testler kamerayı hedefe
ortalayıp birkaç kare bekleyecek biçimde düzeltildi (oyun kodu değil, test beklemesi).
