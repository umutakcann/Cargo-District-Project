# Cargo District 2.2.0 — oynanabilir web güncellemesi

15.10.2026 · build 5 · kayıt biçimi v10

## Uygulanan değişiklikler
- Depo kapasitesi ve rampa yükseltmeleri artık anlık değil: malzeme + montaj süreci. Kapasite için kademe başına 16 malzeme/35 saniye; rampa için 8 malzeme/25 saniye. Mevcut yükseltme ücretleri korundu. Süre simülasyon saniyesidir.
- Yükseltme başlatılınca ücret bir kez kesilir; stokta olan serbest malzeme şantiye bütçesine alınır. Eksik malzeme için en çok üç aktif iç sevkiyat, gerçek kaynak rezervasyonu ve oyuncunun araç ataması kullanılır. Tesis malzemesinin mevcut toptan ücreti yüklemede alınır; taşıma gideri normal araç ekonomisinden gelir. Mevcut operasyonlar sürer, kapasite yalnız bitince artar.
- İnşaat sürerken taşıma/döndürme/yıkma ve ikinci yükseltme engellenir. İnşaat kayıt yüklemeden sonra devam eder. v9 kayıtların satın alınmış kademeleri korunur.
- Ana haritada iskele, mevcut işçi/vinç sistemiyle depo şantiye etkinliği ve inşaat durumuna bağlı ses. Depo içinde çalışma ekibi ve iskele. Animasyonlar ekonomiyi değiştirmez.
- Depo içi Raflar/Rampalar/İnşaat sekmeleri, gerçek araç yük/durum listesi ve araç takip görünümüne geçiş. Malzeme için araç gönder düğmesi yalnız şantiye siparişine araç atar; yanlışlıkla kârlı başka sözleşme seçmez.
- Raflar yalnız teslim alınmış stok miktarını gösterir; gelen yük önceden raflara çizilmez. Uzakta seyreden kamyon depoda çizilmez. Forklift ve bant hareketi gerçek yükleme süresinden türetilir.
- Depo sahnesinde tek parmak/fare sürüklemesiyle dönüş, iki parmak/tekerlekle yakınlaşma, raf/rampa/arka inşaat alanına dokunarak bölüm seçimi. Sürükleme dokunma seçimi sayılmaz. Bilgi paneli gizlenebilir; güvenli alan ve küçük ekran CSS kuralları eklendi.
- Nüfus panelinde mevcut iş gücü ve iş kapasitesi tahminleri gösterildi. Bağımsız kişi/istihdam simülasyonu olduğu iddia edilmez.
- Başlangıç simgesinin sarı/turuncu çizgileri lacivert–turkuazla değiştirildi.

## Mevcut oyunda zaten bulunan, korunan sistemler
Oyuncu yol kurma/yükseltme/silme; parsel açma; bina taşıma/döndürme/yıkma; malzemeli konut inşaatı/yükseltme; konut nüfusu, market tedariki ve okul/park/polis gibi hizmetler; çok araçlı filo ve dağıtım hatları; depo içi görünüm ve hava sevkiyat döngüsü; gece/gündüz, yağmur, hareketli bulut ve su; bölüm ve serbest oyun hedefleri. Bu güncellemede tamamını yeniden yazılmış özellik olarak saymıyoruz.

## Gerçekten çalıştırılan kontroller
- npm run typecheck: başarılı.
- npm test: 21 dosya, 214/214 başarılı (12 yeni senaryo).
- npm run build:single: başarılı; tek HTML yaklaşık 2.34 MB, gzip yaklaşık 973 KB.
- node scripts/version-sync.mjs --check: 2.2.0 (5) tutarlı.
- npm run e2e:plan: etkilenen paketler belirlendi; tarayıcı testleri çalıştırılmadı.
- Yeni testler: çift ücret, rezerve stok, gerçek araçla malzeme taşıma, zamanlı tamamlama, kayıt geçişi ve devam, bozuk proje kaydı, görünür stok/uzaktaki araçlar, duraklatılan işçiler, yatay/dikey kamera ışınıyla bölüm seçimi. Son üçü DOM/GPU testi değil, Three.js nesne/matematik kontrolleridir.

## Doğrulanmayanlar ve kalan işler
Bu yönetilen ortamda gerekli control-browser yeteneği mevcut olmadığı için Sites iş akışı gereği tarayıcı önizlemesi ve alternatif browser otomasyonu kullanılmadı. Fiziksel iPhone/Android, ses çıkışı, dokunma hissi, gerçek FPS/ısınma ve görsel karşılaştırma henüz doğrulanmadı. Kaynak kodu ve simülasyon testleri, bu doğrulamaların yerini tutmaz.

Gerçek deniz/demiryolu sevkiyatı, bağımsız depo personeli/iş istasyonu yönetimi, yeni profesyonel bina modelleri ve müzik, bulut kayıt, yeni bölüm/günlük görev içeriği bu pakette eklenmedi. Mağaza ve reklam servisleri tarayıcı demosunda test olarak etiketli kalır. Native mağaza yayını değildir. Eski kayıtta yerleşim, para ve kademe korunur; yeni sürümün v10 kaydı v9 oyunda açılmaz.

## Devir kaydı
Roller sırayla uygulandı; ayrı ajan çalıştırılmadı: orchestrator, game-designer, engineer, technical-artist, test-engineer, mobile-a11y, performance, release, reality-checker.
Değişen alanlar: sim/depotWorks, build, city, fleet, contracts, save, sim/types; game/actions ve game; render/OperationsScene, renderer, worldRenderer; ui/DepotWorksCard, Operations, InfoPanel, styles; TR/EN metinler; sürüm/index ve testler.
Test kısayolları: yeni test fixture'ında nakit/kademe yükseltilir; yerel stok testlerinde malzeme atanır. Gerçek araç teslimat testinde araç/sevkiyat akışı atlanmaz. Eski bölüm testi anlık yükseltme varsayımından 8 yerel malzeme + 26 saniye çalışma varsayımına güncellendi; yeni iş kuralı gereğidir.
Durum: kodda var, simülasyon testleri geçti. Görsel ve cihaz kapısı: EKSİK VAR. Bir sonraki doğrulama: telefonda depo içi → İnşaat → rampa projesi → malzeme gönder → tamamlanma → kayıt/yükleme.
