# Cargo District 2.1.0 — Operasyon güncellemesi

Durum: Web test sürümü. Mağaza sürümü değildir. Roller sırayla uygulandı; bağımsız ajan çalıştırılmadı.

## Uygulanan kapsam

- Sahip olunan depoda **İçeri gir**: aynı WebGL bağlamında ayrı 3B operasyon sahnesi, kamera yaklaşması, döndürme ve şehre dönüş.
- Üç katlı raflar, paletler, stokla değişen kutu doluluğu, paketleme tezgâhı, forklift, sınırlı sayıda işçi ve kamyon.
- Aktif yükleme veya hava sevkiyatı varsa çalışma hareketleri. Bunlar görsel temsil; ayrı bir depo içi iş planlama/pathfinding simülasyonu değildir.
- Hava kargo sekmesinde bölgesel havalimanı: yükleme, taksi, kalkış, uçuş, iniş, teslimat aşamaları. Serbestçe yerleştirilen havalimanı veya şehirler arası harita henüz yok.
- Şirket seviyesi 2: bağlantı 1.800 oyun parası. Uçuş 20 serbest ürün + 60 oyun parası; süre 150 simülasyon saniyesi. Teslimat geliri ürün birim değerinin 20 × 2,2 katı. Oyuncu aktif uçuş bitmeden aynı depodan ikinci uçuş başlatamaz.
- Kapasite yükseltmesi eski davranışla hemen etkinleşir; 25 saniye raf montajı/iskele gösterimi ve mevcut inşaat ses sistemi çalışır. Bu süre ekonomik kapasiteyi geciktirmez.
- Nüfus paneli mevcut konut/hizmet simülasyonundan nüfus, kapasite, memnuniyet, market erişimi ve günlük vergi tahminini okur. İş kapasitesi açıkça tahmindir; kişiye özel iş atama yoktur.
- Deniz dalga katmanına parçalı geometri ve zamanla değişen yüzey yüksekliği eklendi. Mevcut akış dokusu korunur. Duraklatma ve azaltılmış hareket dikkate alınır.
- Çayırlardaki rastgele küçük renkli küpler kaldırıldı. İşlevsel yükler, araç renkleri ve alan göstergeleri korunur.
- Depo içi kişi/araç sayısı kalite profiline bağlıdır. Yeni satın alma veya gerçek reklam entegrasyonu eklenmedi.

## Referansla karşılaştırma

Kullanıcının Emons ekran görüntülerindeki kesit depo, açık raf koridorları, rampa/kamyon ilişkisi ve sade endüstriyel renk yaklaşımı örnek alındı. Logolar ve markalı varlıklar kopyalanmadı.

Transport Fever 2'nin resmî istasyon/depo açıklamaları, terminal ve araç operasyonunun ayrılması için kavramsal referanstır: https://www.transportfever2.com/wiki/doku.php?id=gamemanual:stationsdepots

Bu sürümde depo içi görüntü ve uçuş hesabı bağlantılıdır; Transport Fever 2 ölçeğinde çok modlu hat yönetimi, bağımsız havaalanı inşası, gerçek forklift görev ataması veya fotogerçekçi modeller olduğu iddia edilmez. Yeni görüntünün referanslarla piksel düzeyinde karşılaştırması bu ortamda yapılmadı.

## Doğrulama ve sınırlar

- `npm run typecheck`: başarılı.
- `npm test`: 202/202 başarılı; eski 194 teste ek 8 test.
- `npm run build:single`: başarılı; tek dosya yaklaşık 2,33 MB, gzip yaklaşık 970 KB.
- Yeni testler: stok ve para bir kez kesilir; rezerve stok korunur; aktif uçuşta taşıma/yıkma engeli; kayıt sonrası uçuş devamı ve tek ödeme; donmuş simülasyon saati; v8 → v9 kayıt geçişi; bozuk/tekrar uçuş eleme; nüfus hesabı; operasyon geometrisinde sonlu dönüşümler.
- Test kurulumu şirket seviyesini 2, parayı 10.000 ve ham gıdayı 60 olarak doğrudan ayarlar. Bu yalnız test kolaylığıdır.
- Yeni tarayıcı E2E, önce/sonra ekran görüntüsü ve hareket videosu çalıştırılmadı: Sites ortamında gerekli control-browser aracı yok. Eski sürümün tarayıcı sonuçları bu sürüme mal edilmedi.
- Fiziksel telefon FPS/bellek/ısınma, ekran taşması, duyulan ses kalitesi, WebGL shader derlemesi ve dokunma akışı henüz cihazda doğrulanmadı. Native Android/iOS derlemesi ve mağaza gönderimi yapılmadı.

## Kabul / devir

Kod ve simülasyon kapısı geçti. Görsel/mobil son kapı: **EKSİK VAR**. Web test sürümü olarak değerlendirilmelidir. İlk cihaz kontrolü: depo → İçeri gir → kamera döndür → kapasite yükselt → hava hattı aç → uçuş başlat → kaydet/yükle → şehre dön. Düşük kalite, azaltılmış hareket ve duraklatma ayrıca denenmeli.
