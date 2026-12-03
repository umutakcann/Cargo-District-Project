# Cargo District 3.3.0 — Canlı Şehir, ilk uygulama

27.10.2026 · build 16 · kayıt biçimi v11

Bu paket, kullanıcının gönderdiği son Cargo-District-v3.2.0.zip içindeki Kaynak klasöründen türetildi. Ara ZIP değil tam ZIP esas alındı. Büyük şehir yenilemesinin ilk uygulamasıdır; mağazaya hazır nihai sürüm değildir.

## Bu pakette değişenler

- Sivil hareketli trafik artık üç adet kutu parçasından oluşmuyor. Kaynaktaki renkleri pişirilmiş sedan, SUV ve hatchback modelleri gerçek hareketli yol araçlarına bağlandı. Model başına bir InstancedMesh, toplam en fazla üç trafik çizim grubu; kalite profilinin araç sayısı korunur. Mobil bütçe için mevcut yaklaşık 500 üçgenlik uzak modeller kullanılır. Tekerler ayrı hareket etmiyor; yakın kamera için daha ayrıntılı LOD sonraki iştir.
- Şehir değişiminde trafik kapatılırken park alanlarıyla paylaşılan araç geometrileri/malzeme yok edilmez. Hareket eden araçların eski sınır küresi nedeniyle kaybolması önlenir.
- Şirket panelinde Canlı Şehir sekmesi: gerçek nüfus, aktif sevkiyat sayısı, sıradaki bölüm görevi, teslimatla gelişen işletmeler, gelişim hedefleri ve kazanımları.
- Sevkiyat kartı: kaynak → araçtaki yük → hedef. Bina/araç düğmeleri haritada ilgili nesneyi seçer. Yükleme, boşaltma, yolculuk, rampa sırası, yol bulunamadı durumları gerçek simülasyondan gelir. Aktif iş yoksa sözleşmelere yönlendirir.
- Aynı ürün yolculuğu seçilen lojistik aracın bilgi panelinde de bulunur.
- Yeni metinlerin Türkçe ve İngilizce karşılıkları var. Lacivert/turkuaz ortak tema, en az 44 px eylemler, yatay kayabilen şirket sekmeleri.

## Oynamak ve geliştirmek

1. ZIP'i tamamen çıkar. Bilgisayarda Oyna/cargo-district.html dosyasını güncel bir tarayıcıda aç.
2. Oyunda Şirket → Canlı Şehir sekmesine gir. Bir sözleşme kabul edip araç atadıktan sonra aktif sevkiyat kartını incele.
3. Kaynakta geliştirme: Node.js 20+ ile `npm ci`, ardından `npm run dev`. Tek HTML üretmek için `npm run build:single`.
4. iPhone Dosyalar uygulamasının HTML önizlemesi oyun tarayıcısı değildir. Telefonda oynamak için HTML'in bir web adresinde sunulması gerekir. Bu ZIP yeni bir internet yayını veya App Store/Play Store paketi değildir.
5. Yeni dosya/alan adı farklı kayıt alanına sahip olabilir. Eski çalışan sürümde kayıt menüsünden şehrini JSON olarak dışa aktar; yeni sürümün kayıt menüsünden içe aktar. Bu güncelleme bulut kayıt eklemez.

## Tasarım yönü ve sonraki uygulama sırası

Ana hedef: Oyuncu teslimatın şehirdeki sonucunu görür ve bir sonraki kararı anlayabilir. Yeni dashboard var olan büyüme/bölüm/dağıtım sistemlerini görünür kılar; ekonomi değerlerini veya görevlere verilen ödülleri değiştirmez.

1. **Görsel onay:** Aynı kamera ve aynı kayıtla eski/yeni trafik karşılaştırması; iPhone 11 ve düşük segment Android'de süre, bellek, pil ölçümü. Mevcut WebGL test engeli çözülmeden kalite tamamlandı denemez.
2. **Kıyı ve atmosfer:** Mevcut su shader'ını gerçek sahnede ölç; liman kıyı sınırları, sığ/derin geçişi ve köpük yerleşimi. Bulutların kamera ve ayarlara göre görünürlüğünü incele. Bu pakette deniz/bulut kodu yenilenmedi.
3. **Mahalle görsel dönüşümü:** Üç konut, market, depo, park ve aynı görsel dilde yaya ailesi; teslimatla yükselen işletmelerin belirgin önce/sonra siluetleri. Bu pakette yeni bina veya insan modeli yok.
4. **Operasyon derinliği:** Depo içi stok rafları, çalışan/forklift iş sırası ve liman/hava taşımacılığının mevcut kaynak kodundaki gerçek kapsamını ayrı doğrulama. Göstermelik sayaç yerine gerçek malzeme akışı.
5. **Uzun vadeli oyun:** Oyuncunun rota, stok ve mahalle uzmanlığı tercihlerini etkileyen görev çeşitleri. Var olan CityLab projelerini yeniden üretmek yerine onları şehir ihtiyaçlarıyla bağla. Tutunma veya gelir artışı oyuncu testi olmadan iddia edilmez.
6. **Satılabilir içerik:** Oyun içinde önizlenebilen hazır mimari/araç görünüm koleksiyonları; gerçek ürün ve hak servisleriyle doğrulama. Bu pakette yeni ücretli ürün veya gerçek ödeme eklenmedi.

## Doğrulama

- `npm run typecheck`: geçti.
- `npm test`: 35 dosyada 311/311 test geçti. 7 yeni test: araç modelleri/sayı bütçesi, hareket-duraklatma/gizleme, ortak kaynakları koruma, sıfır araç; gerçek teslimat evreleri, engellenen/ilgisiz araç durumları, teslimat ortasında kayıt/yükleme.
- `npm run build:single`: geçti; tek HTML yaklaşık 3,82 MB.
- `node scripts/version-sync.mjs --check`: 3.3.0 (16), tutarlı.
- `npm run e2e:plan`: çalıştırıldı, 22 etkilenen paket seçildi. Bu, bu paketlerin geçtiği anlamına gelmez.
- Yönetilen tarayıcı önizlemesi açıldı. Normal ve düşük grafik denemesinde WebGL bağlamı açılamadı; oyun güvenli hata ekranını gösterdi. Oynanış, dokunma, görsel kalite ve kare hızı tarayıcıda doğrulanamadı.
- Fiziksel cihaz, Android/iOS derlemesi, reklam/satın alma, mağaza incelemesi çalıştırılmadı.
- Önceki sürüm raporlarındaki test sayıları bu sürümün kanıtı değildir. Güncel komut çıktıları Kanit klasöründe.

## Devir kaydı

| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 27.10.2026 · 3.3.0 build 16 · kayıt v11 |
| İstek | Son v3.2 kaynak üstünde yaşayan şehir tasarımının ilk oynanabilir değişikliklerini uygulamak |
| Roller | Orchestrator, engineer, game-designer, technical-artist, test-engineer, mobile-a11y, performance, release, reality-checker sırayla uygulandı; ayrı ajan çalıştırılmadı |
| Değişen dosyalar | render/ambient.ts: hareketli modeller; sim/journey.ts: salt okunur yolculuk; ui/LivingDistrict.tsx: şehir ve sevkiyat; CompanyPanel/InfoPanel/game.ts: entegrasyon; styles.css ve TR/EN: arayüz; tests: 7 yeni test; vite.config.ts: geliştirme önizleme hostu; package/release/iOS: sürüm |
| Gerçek testler | Tip kontrolü, 311 birim testi, tek HTML derleme, sürüm denetimi, e2e planlama |
| Çalıştırılmayanlar | Tam e2e ve görsel/performance karşılaştırma: tarayıcı WebGL bağlamı açılamadı. Fiziksel/native/mağaza testleri: cihaz ve mağaza ortamı yok |
| Test kısayolları | Yalnız exception birim testinde no_route/dock queue/başka iş durumları doğrudan atanır; normal teslimat ve kayıt testi gerçek simülasyon adımlarıyla yürür |
| Durum | Kodda var ve birim testinde doğrulandı; görsel kabul EKSİK VAR; cihazda doğrulanmadı, mağazaya gönderilmedi |
| Açık riskler | Mobil dokunma/taşma, görsel araç ölçeği ve GPU yükü ölçülmedi; kayıt cihaz/tarayıcı yerel alanına bağlı |
| Sonraki iş | WebGL destekli tarayıcıda Canlı Şehir → sevkiyat → araç/bina seçimi ve kayıt akışı; aynı kamera trafik öncesi/sonrası |
