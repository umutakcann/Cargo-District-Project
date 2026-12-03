# Cargo District — 50 özelliğin durumu (v1.8 · Paket 1)

Durum etiketleri: **Mevcut ✔** (arayüzden erişilir, simülasyonda gerçek etkisi var, kayıtla korunur, testi var) ·
**Kısmi** (bir bölümü çalışıyor; eksik kısım yazılı) · **Hatalı** · **Yok**.
"Test" sütunu bu turda gerçekten çalıştırılan doğrulamayı gösterir. Tüm tarayıcı testleri masaüstü Chromium ile mobil
**emülasyondur**; gerçek iPhone/Android cihazda hiçbir özellik test edilmedi.

**v1.8 (Paket 1):** teslimatlarla gelişen mahalle kimliği (gastronomi/turizm), haritada dokunarak hat kurma (önizleme, varsayımlar, renkli ve gizlenebilir hatlar), boş dönüş yükü (ambalaj → depoda geri dönüşüm). Ayrıntı: `CHANGES_v1.8.md`.

**v1.7:** kategorili inşa kataloğu, yol bağlantı önizlemesi, yol yükseltme aracı, geri alma, hizmet kapsamı önizlemesi,
altı hizmet binası (park, okul, eğlence, itfaiye ve yangın, sağlık, polis), konut kademeleri ve memnuniyet, Bölüm 2 ve
Nehir Meydanı (değişen satırlar *v1.7* ile işaretli). v1.5: Şehir Kurma Temeli (1, 2, 3, 4, 5, 10, 36, 37, 44). **v1.6: Bölüm 1 · Yeni Mahalle** — görev zinciri, nüfus/market/hizmet ilişkisi, sürekli dağıtım hatları, köprü projesi ve Nehir Mahallesi, bina taşıma (değişen satırlar *v1.6* ile işaretli).

## A. Şehri gerçekten şekillendirme

| # | Özellik | Durum | Not | Test |
|---|---|---|---|---|
| 1 | Yol çizme aracı | **Mevcut ✔** | İnşa → Yol → Yerel yol; iki dokunuş/tık, ızgara önizlemesi (yeşil/mavi/kırmızı) ve toplam maliyet, Onayla. Kamyonlar yeni yolu kullanır. Bu turda şehir içindeki boş alanlara da yol çizilebilir (önceden yalnızca satın alınan arazide çiziliyordu, oyuncunun "yol ekleyemiyorum" sorununun ana nedeni buydu). | e2e dokunma + fare ayrı ayrı; birim test |
| 2 | Yol silme ve yükseltme | **Mevcut ✔** *v1.7* | Silme: yalnızca oyuncu yolları, %30 iade, kopacak binalar önceden listelenir. Yükseltme: ayrı "Yolu yükselt" aracı yalnızca mevcut yolu ana yola çevirir (farkı öder, Seviye 3). Önizleme yolun ağa bağlanıp bağlanmadığını ve yeniden bağlanan binaları söyler. | birim + e2e (dokunma ve fare) |
| 3 | Kavşak ve bina girişi | **Kısmi** | Düz, köşe, T ve dört yönlü kavşaklar otomatik tanınır: orta çizgi kesilir, kavşakta yaya geçidi çizilir. Ayrı köşe/kavşak modeli ve yuvarlatılmış kaldırım yok. Bina girişi gerçek yol hücresiyle eşleşir (giriş oku). | e2e görsel |
| 4 | Arazi satın alma | **Mevcut ✔** | Komşu parsel; fiyat, kullanılabilir alan, yol bağlantısı, seviye/komşuluk koşulu kartta. Satın alınmamış araziye bina/yol yapılamaz. Kayıtla korunur. | e2e + birim |
| 5 | Bina yerleştirme ve döndürme | **Mevcut ✔** | Hayalet, ayak izi, sarı giriş oku, 90° döndürme, nedenli hata, para yalnızca onayda. | e2e (onay öncesi para değişmiyor) |
| 6 | Bina taşıma ve yıkım | **Mevcut ✔ (temel)** *v1.6* | Taşıma: konut/market/depo, bedel %25 kartta, para onayda; stok, nüfus, hatlar korunur; aktif teslimat veya görevdeki depo aracı varken engellenir. Yıkım ve iptal (v1.5). | birim + e2e |
| 7 | İnşada geri alma | **Mevcut ✔** *v1.7* | Son işlem (~3 oyun saati): yol, yol kaldırma, malzemesi gelmemiş inşaat, taşıma, boş arazi. Tam iade; güvenli değilse neden yazılır (görev ödülü alındı, araç yolda, giriş oldu, malzeme geldi). Kayda yazılmaz. | birim (7 durum) + e2e |
| 8 | Mahalle planlama | **Yok** | Haritadaki bölgeler sabit dekor; oyuncu bölge çizemiyor. | — |
| 9 | Dekorasyon sistemi | **Yok** | Oyuncu ağaç/bank/lamba yerleştiremiyor. | — |
| 10 | Malzemeyle ilerleyen inşaat | **Mevcut ✔** *v1.6* | Konut, market, depo ve köprü. Temel ve iskelet teslim edilen malzemeyle ilerler (ilk %40 / kalan), sonra kısa son işler. Teslimat yalnızca boşaltmada, fazlası sayılmaz; tamamlanınca fazla sevkiyat kapatılır. Döngüsel bağımlılık yok. | e2e başarı senaryosu + birim |

## B. Yaşayan ve gelişen şehir

| # | Özellik | Durum | Not |
|---|---|---|---|
| 11 | Konut ve nüfus | **Mevcut ✔** *v1.7* | 3 kademe (14/22/30): market+park+okul → Bahçeli, +sağlık+itfaiye+polis → Konforlu; 25 sn koşul sağlanınca yükselir, 90 sn telafi süresi sonra geriler. Memnuniyet vergiyi etkiler. Kartta "neden gelişmiyor" listesi ve Kur düğmeleri. İstihdam yok. |
| 12 | İstihdam | **Yok** | |
| 13 | Okul | **Mevcut ✔** *v1.7* | 100 sakin kapasite, 20 yol hücresi, ₺180/gün; dolarsa konut kartı "okul dolu" der. Bahçeli konut koşulu. |
| 14 | Polis merkezi | **Mevcut ✔** *v1.7* | 22 yol hücresi, +10 memnuniyet (konut kartında açıklanır), Konforlu konut koşulu, Seviye 4. Suç olayı yok. |
| 15 | İtfaiye ve yangın | **Mevcut ✔** *v1.7* | Seyrek yangın (2 oyun günü aralık, ≥3 konut, Bölüm 2'de); kapsamdaysa 12 sn'de söner, değilse hasar: kapasite yarı, onarım ₺400 (oyun içi). Seviye 3. |
| 16 | Sağlık merkezi | **Mevcut ✔** *v1.7* | 140 sakin kapasite, 22 yol hücresi, Konforlu konut koşulu, Seviye 3. |
| 17 | Eğlence ve parklar | **Mevcut ✔** *v1.7* | Park: 5 hücre yürüme, Bahçeli konut koşulu. Eğlence merkezi: tüketim malı tüketir (hatla beslenir), bilet geliri, stokluyken +10 memnuniyet. Haritadaki eski parklar hâlâ dekor. |
| 18 | Elektrik ve su | **Yok** | |
| 19 | Şehir bütçesi | **Kısmi** | Defter kalemleri ayrı (sözleşme, market satışları, toptan alım, şehir geliri, görev ödülü, yakıt, maaş, inşaat, köprü, yol, arazi, taşıma, iade); bugün/dün. Çok günlük eğilim grafiği yok. İç transfer gelir üretmez (test). |
| 20 | Görünür bina gelişimi | **Mevcut ✔** *v1.7* | Konutlarda 3 kademe modeli + doluluk izleri; market→süpermarket, atölye→tesis, depo→bölgesel merkez; inşaat aşamaları; Bölüm 2 ödülü Nehir Meydanı. Fabrika gelişimi yok. |

## C. Kara lojistiği

| # | Özellik | Durum | Not |
|---|---|---|---|
| 21 | Tekrarlanan dağıtım hatları | **Mevcut ✔** *v1.6* | Filo → Hatlar: ürün, kaynak, hedef, araç, en çok yük, hedef stok eşiği, en az yük, çalıştır/duraklat, düzenle/sil. Ürün yoksa bekler, hedef doluysa sefer yok, yol yoksa uyarı ve güvenli bekleme, silmede rezervasyon temizlenir/yük teslim edilir, kayıtla sürer. |
| 22 | Araç görev kuyruğu | **Yok** | Araç tek görev taşır. |
| 23 | Bir sözleşmeye birden fazla araç | **Yok** | Sözleşme tek araca bağlı; büyük yük birden çok seferle taşınır. |
| 24 | Depolar arası aktarma | **Kısmi** *v1.6* | Hatla kendi depoları ve marketi arasında gerçek stok hareketi, gelir yok, rampa kuyruğu geçerli. Ara depoda ayrı aktarma planlaması yok. |
| 25 | Yüke özel araçlar | **Kısmi** | Panelvan, orta kamyon, tır var (kapasite/hız/maliyet farklı). Soğutuculu ve inşaat aracı yok. |
| 26 | Araç bakımı | **Yok** | |
| 27 | Anlamlı trafik | **Kısmi** | v1.7: yol kapasitesi (yerel 6, ana 16), saat ve binalara bağlı yük, tıkalı hücrede yavaşlama, rota bulucu tıkanıklığı dolanır; yol araçlarında trafik katmanı, yükseltme önizlemesi, araç/hat kartında uyarı. Oyuncu kamyonları yüke katılmaz; kavşak/sinyal yok. |
| 28 | Süre ve maliyet tahmini | **Kısmi** | Sefer sayısı, son kısmi yük, yükleme hızı, dönüş hesapta; rampa sırası belirsiz olduğu için aralık gösterilir. Yaklaşma mesafesi ve gider kırılımı kısmen. |
| 29 | Üretim zincirleri | **Kısmi** | Çiftlik → işleme → (oyuncu) market; fabrika → AVM; malzeme tesisi → inşaat. Kereste/çelik yok; darboğaz katmanı yok; marketin "ürün yok" uyarısı var. |
| 30 | Analiz katmanları | **Yok** | |

## D. Kara dışı taşımacılık

| # | Özellik | Durum | Not |
|---|---|---|---|
| 31 | Hava kargo terminali | **Yok** | Parsel kartında "havalimanına uygun düz alan" yalnızca bilgi olarak yazıyor. |
| 32 | Kargo uçuşları | **Yok** | |
| 33 | Uçuş planlama | **Yok** | |
| 34 | Yük demiryolu | **Yok** | |
| 35 | Liman | **Yok** | Kanalın karşısındaki liman bölgesi "gelecek güncelleme" etiketli görünümdür, çalışmaz. |

## E. Görsel kalite ve oyun hissi

| # | Özellik | Durum | Not |
|---|---|---|---|
| 36 | Yükleme/boşaltma animasyonu | **Mevcut ✔** | Araç ile bina arasında gidip gelen palet (ürün renginde), depo forklifti, ilerleme çubuğu araç durumundan okunur; stok hesabı simülasyonda. |
| 37 | Teslimat efektleri | **Mevcut ✔** | Hedefe süzülen ürün simgesi ve "+N malzeme", para açılır yazısı, ses, isteğe bağlı titreşim; bu turda art arda teslimatlar tek bildirimde birleşir. Hareket azaltma açıkken süzülme yok. |
| 38 | İnşaat ve yükseltme efektleri | **Kısmi** | Aşamalar malzemeyle görünür değişir (temel, iskelet, duvar ve çatı kapanışı), köprü aşamaları, tamamlanma patlaması; aşamalar kartta yazılı. Toz efekti yok. |
| 39 | Sivil hayat | **Mevcut** | Sınırlı sayıda yaya ve sivil araç, park eden teslimat kamyonetleri; oyuncu filosu kaplamasıyla ayrışır. |
| 40 | Gün/gece ve fotoğraf modu | **Kısmi** | Gün saati ışığı ve akşam yanan lambalar var. Sabit gündüz seçeneği ve fotoğraf modu yok. |

## F. Devam etme ve kullanım kolaylığı

| # | Özellik | Durum | Not |
|---|---|---|---|
| 41 | Görev bölümleri ve seviye açılımları | **Kısmi** *v1.6* | Bölüm 1 (10 görev): koşul, ilerleme, önceden yazılı ödül, Göster; sıra dışı iş algılanır; ödül tek sefer (kayıt dahil). Bölüm 2 yok. |
| 42 | Şehir etkinlikleri | **Yok** | |
| 43 | Günlük/haftalık görevler | **Yok** | |
| 44 | Öğretici ve bağlamsal yardım | **Mevcut ✔** *v1.6* | Bölüm 1 görev çipi ve Göster; inşa menüsünde görev şeridi; kartlarda sorun → çözüm düğmeleri; isteğe bağlı inşa öğreticisi menüden. Yeni oyunda eski sözleşme öğreticisi kapalı. |
| 45 | Kayıt yuvaları ve kurtarma | **Kısmi** | Ana kayıt, otomatik yedek, yeni oyun öncesi arşiv, sürüm geçişi (orijinal saklanır), bozuk kayıtta yedekten kurtarma. Üç ayrı şehir yuvası ve dışa/içe aktarma yok. Bulut kayıt yok. |

## G. Gelir ve global kalite

| # | Özellik | Durum | Not |
|---|---|---|---|
| 46 | Ödüllü reklam | **Kısmi** | Sponsor bonusu, yarım reklamda ödül yok, reklam sırasında oyun durur (sahte reklamla test). AdMob kodu test kimlikleriyle hazır; gerçek cihazda ve sunucu tarafı ödül doğrulamasıyla **denenmedi**. |
| 47 | Geçiş reklamı ve reklam kaldırma | **Kısmi** | Sıklık/süre sınırları, öğreticide ve inşa sırasında gösterilmeme, reklam kaldırma ile kapanma kodda ve testte var. Gerçek cihazda denenmedi. |
| 48 | Önizlemeli kozmetik mağazası | **Kısmi** | Kaplama, cephe, logo; 3D önizleme var. Dekor paketleri yok. Fiyatlar mağazadan gelir. Temel özellikler ücretli değil, rastgele kutu yok. |
| 49 | Satın alma ve hak yönetimi | **Kısmi** | RevenueCat entegrasyon kodu ve sahte mağaza ayrımı var; bekleyen/iptal/geri yükleme yolları sahte mağazada test edildi. Mağaza hesapları yapılandırılmadığı için gerçek entegrasyon **tamamlanmış sayılmaz**. |
| 50 | Global ve erişilebilir deneyim | **Kısmi** | TR/EN tam (otomatik anahtar testi; insan dil incelemesi yapılmadı). DE/ES/PT-BR yok. Hareket azaltma, ses ayarları, düşük/orta/yüksek grafik, güvenli alan, döndürme düzeltmesi var. Renk körlüğü seçeneği yok. |

## Dış hesap gereksinimleri (oyun kodu dışında)
- Google AdMob uygulama ve reklam birimi kimlikleri, UMP gizlilik mesajı yapılandırması.
- RevenueCat projesi, App Store Connect ve Google Play Console ürünleri.
- Apple Developer ve Google Play geliştirici hesapları, imzalama anahtarları.
- Kod imzalama sertifikası (PC sürümü için isteğe bağlı).
