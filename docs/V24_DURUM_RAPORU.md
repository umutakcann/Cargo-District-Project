# Cargo District 2.4.0 — Şehir Atölyesi ve otomatik hava ağı
16.10.2026 · build 7 · kayıt v11

## Araştırma ve tasarım kararı
Bu kaynaklar özelliklerin varlığını doğrular; oyuncu tutma üzerindeki nedensel etkiyi veya Cargo District için ticari başarıyı kanıtlamaz.

- Factorio: üretim, araştırma ve otomasyonu daha büyük hedeflere bağlar. Cargo'ya uyarlama: projelerden araştırma kazanmak ve gerçek maliyet/süre iyileştirmeleriyle ağı büyütmek. Kaynak: https://www.factorio.com/game/content
- SimCity BuildIt: şehir özelleştirme, hizmet yerleşimi, tasarım yarışmaları ve farklı bölgeler sunar. Uyarlama: yalnız sevkiyat sayısı yerine nüfus ve park erişimini de hedefleyen mahalle projeleri. Kaynak: https://www.ea.com/games/simcity/simcity-buildit
- Mini Motorways: günlük/haftalık zorluk çeşitleri, uzman zorlukları ve yaratıcı devam seçeneği sunar. Uyarlama: aynı şehirde oyuncunun seçtiği Rahat/Standart hedefler. Burada günlük giriş veya süre dolması cezası yoktur. Kaynaklar: https://dinopoloclub.com/2023/05/04/buckle-up-for-new-daily-challenges-with-the-extra-for-experts-update/ ve https://dinopoloclub.com/2026/06/09/cruise-the-turkish-coast-in-istanbul-then-continue-in-creative-mode/

## Uygulanan oynanış
1. Şirket ekranında varsayılan Şehir Atölyesi: kara lojistiği, yaşayan mahalle ve gökyüzü ticareti. Her dal 8 kademedir; toplam 24 giderek büyüyen hedef paketi. Bunlar 24 ayrı harita veya hikâye bölümü değildir.
2. Bir anda bir aktif proje. Yeni kara/erken/hava teslimatları kabul anından sayılır; nüfus ve park erişimi ödül talebinde tekrar kontrol edilir. İptal çift adımlıdır, şehir ve önceki kazanç korunur; o projenin sayımı sıfırlanır.
3. Rahat tempo hedefleri 0.65 ile çarpıp yukarı yuvarlar, para ödülünü 0.75 ile çarpıp yuvarlar. Standart tam hedef/ödül. Her ikisinde 40 XP ve 2 araştırma puanı; süre sınırı ve günlük seri yok.
4. Kademe başına para ödülü Standart'ta 450 + kademe-indeksi × 200. Tek seferlik talep, kayıtla korunan sıra ve aktif proje HUD takibi. 0/6/12/18/24 proje eşiğinde unvan değişir.
5. Üç araştırma dalı, her dalda 3 kademe: kara mesafe gideri kademe başına -%5; yükleme/boşaltma süresi -%10; oyuncu marketi satış geliri +%5. Her dalın n. kademesi 2n bilgi ve 600n oyun parası ister. Toplam 9 satın alınabilir oyun içi kademe, gerçek para ürünü değildir. Dönüş ambalajı yükleme/boşaltması da süre avantajından yararlanır; hava uçuş süresi değişmez.
6. Gerçek durumdan türeyen danışman: bağlantısız işletme, boş market, araç bekleyen sözleşme, ilk konut, hava bağlantısı ve proje yönlendirmesi. Hesaplanmayan kişisel ihtiyaç veya yapay zekâ iddiası yok.
7. İlk havacılık projesi otomatik hava hattını açar. Depo içi Hava ekranında ürün, korunacak serbest stok (0/20/40/80), kasada kalacak para (500/1000/2000) seçilir. Her kalkış mevcut 20 ürün/60 ücret kuralını uygular. Rezerve edilmiş stok kullanılmaz. Yetersiz stok/para/bağlantı veya meşgul uçuşta bekler, şartlar sağlanınca devam eder. Bir depoda tek kural vardır; güncelleme çoğaltmaz. Kapatma aktif uçuşu iptal etmez. Arka planda/kapalı oyunda çevrimdışı üretim yok.
8. TR/EN metinler, 44px yeni kontroller, taşabilir panel yerine mevcut kaydırılabilir Sheet yapısı. Yeni sürekli animasyon veya kare başına ek 3B nesne yok.

## Kanıt ve kabul ölçütleri
- npm run typecheck: başarılı.
- npm test: 25 dosya, 238/238 test başarılı. Önceki 220 teste 18 test eklendi.
- Gerçek simülasyon kamyonu kabul→yükleme→teslim akışında hedef sayımına giriyor; araştırma yükleme süresini %30 ve mesafe birim giderini %15 düşürüyor.
- Market gerçek üretim/tüketim adımında aynı stok tüketimine karşı %5 artmış gelir testi geçti.
- Proje çift ödül/erken talep/son kademe kilidi, puan ve para yetersizliği, tüm 24 kademenin sonlanması, canlı mahalle koşulunun kaybolması, kayıt sonrası hak ve devam kontrolü test edildi.
- Hava otomasyonu: kilit, geçersiz kural, tek kural, rezervasyon, stok/kasa tabanı, gerçek uçuş tamamlanması ve sonraki kalkış, durdurma, silinen depo, kayıt sonrası ikinci ücret oluşmaması test edildi.
- v10 → v11 geçişi para, stok ve önceki ilerlemeyi korur; eski kayıt yeni atölyeye sıfır kazanımla başlar. Bozuk/karşılıksız araştırma alanı yüklemede reddedilir. Ücretli içerik hakkı kayda eklenmez.
- npm run build:single: başarılı; HTML yaklaşık 2.37 MB, gzip 982 KB.
- version-sync --check: 2.4.0 (7). git diff --check temiz.

## Doğrulama sınırı ve açık işler
Bu ortamda control-browser yok. Sites yönergesi gereği alternatif tarayıcı kurulmadı; tarayıcı e2e, ekran görüntüsü, fiziksel telefon, FPS, erişilebilirlik/taşma ve uzun oyun dengesi doğrulanmadı. e2e:plan çalıştırıldı ancak iç içe checkout yol öneki nedeniyle bazı değişmiş dosyaları kaçırdığı görüldü; plan tam kapsam kanıtı değildir. Güncel tarayıcı testi geçilmiş gibi önceki rapor kullanılmadı.

Test kısayolları: ekonomi/puan/geçiş ve kademe testlerinde sayaç, para, stok, konut/hizmet ve araştırma kilidi fikstürleri doğrudan verildi. Gerçek kamyon testi yolculuk ve teslimatı atlamaz; hava testleri uçuşun süresine simülasyon saati taşır. Tam 24 projenin saatler süren insan oynanışı ölçülmedi.

Henüz uygulanmayan daha büyük hedefler: farklı kurallı yeni haritalar, gerçek deniz/demiryolu lojistiği, oyuncular arası ticaret, çevrimiçi ortak projeler, bulut kayıt ve ilave dil paketleri. Sahte oyuncu, sıralama veya ticaret bağlantısı gösterilmedi. 'Oyuncuların %90'ı oynar' ve tutma/gelir artışı iddiası yok.

Bir sonraki ürün doğrulaması: ilk 10 dakikada ilk teslimat/proje başlatma oranı, 20 dakikalık oturumda takılma nedenleri, otomatik hattın stok açlığı, ilk araştırmaya erişim süresi ve geri dönüş isteği. Global yayın öncesi gerçek kullanıcı ve cihaz verisi gerekir.

## Devir kaydı
Roller sırayla uygulandı; ayrı ajan çalıştırılmadı. Tasarım, mühendislik, test, mobil erişilebilirlik kod incelemesi, React Best Practices, yayın ve gerçeklik incelemesi. Dosyalar: sim/ventures, logistics, fleet, backhaul, economy, save, sim, types; ui/CityLab, AirRouteCard, Operations, CompanyPanel, Hud, styles; game/game; TR/EN sözlükler; sürüm ve testler. Kod/birim kapısı geçti; tarayıcı/cihaz kapısı doğrulanmadı. Mağazaya gönderilmedi, web sürümü için hazırlandı.
