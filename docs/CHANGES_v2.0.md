# Cargo District v2.0 — Değişiklikler

Sürüm 2.0.0 (build 2). Kayıt biçimi v8. Motor değişmedi (Three.js + React + Vite + Capacitor + Electron).

## Başlangıç denetimi (brief 1)

Önceki pakette "yapıldı" diye bildirilen atmosfer düzeltmelerinin kaynakta **bulunmadığı** görüldü ve v2.0'da yapıldı:

| Bildirilen | Kaynakta bulunan | v2.0 |
|---|---|---|
| Düşük efektte bulutlar hareket eder | Düşük efektte bulut duruyordu | Hareket eder (azaltılmış harekette durur) |
| Hava kapalıyken bulut gizli | %12 saydamlıkla görünüyordu | Tamamen gizli |
| Yağmur/ortam duraklatmaya uyar | Yağmur ve su duraklatmada akıyordu | Ortam saati yalnızca oyun akarken ilerler |
| Yayalar orta uzaklıkta hemen kaybolmaz | Yakınlaştırma 15'te hepsi birden kayboluyordu | Kademeli seyrelme (13 → 30) |
| Şantiyede işçi, vinç, mikser hareketi | Hepsi statikti | Canlı şantiye sistemi (`render/siteCrew.ts`) |
| "Hareketi azalt" korunur | Korunuyordu | Korunuyor; yeni sistemler de uyuyor |

Test sayısı: önceki pakette bende **179** birim testi vardı (brief'teki 185 değil). 185 yeni değişikliklerin doğrulaması olarak kullanılmadı.

## Mimari aileler (brief 2, 6)

`render/families.ts` — üç aile, aynı oyun modeli sistemiyle (gerçek 3B modeller; konsept görseli zemine yapıştırılmadı):

- **Akdeniz kıyı evleri** (başlangıç arsası, batı/kuzey ve kıyı arsaları): kiremit beşik/kırma çatı, açık cephe, panjur, avlu, pergola, saksı, selvi/zeytin.
- **Kanallı mahalle** (nehrin doğusu): renkli dar cepheler, balkonlar, zemin kat dükkânı ve tente, kıyı tarafında rıhtım.
- **Modern bahçeli şehir** (güneydeki kıyıda olmayan arsalar): kademeli teraslar, çatı bahçesi, geniş pencereler, ortak alan.

Kademeler (1–3) yalnızca renk değil siluet, yükseklik, çatı, giriş, balkon ve bahçe düzeniyle ayrılır. Varyasyon bina kimliğinin karmasından gelir (`hashStr(id)`): kayıt yükleyince değişmez. Aile konumdan türetilir, kayda yazılmaz.

Market: vitrin, tente, ürün kasaları, yan teslimat girişi. Depo: yükleme rampası, palet alanı, park çizgileri, şirket tabelası (`depotYard`). Hizmet binalarında uzaktan okunur simge (okul, klinik, itfaiye, polis, eğlence). Ücretli Akdeniz ve Modern Lojistik koleksiyonları kendi modellerini ve sahiplik kurallarını korur.

## Mahalle ve çevre (brief 3)

Yalnızca **yeni oyunlarda** (kayıt alanı `layout: 2`): uzun ev sıralarını kıran cep meydanları (döşeme, bank, lamba, ağaç) ve blok içine yürüyüş patikaları, apartman bloklarında her zaman ortak meydan, sanayi–konut arasında ağaç ve çit tamponu. **Eski kayıtlar** `layout: 1` ile açılır: yollar, dekor ve engel hücreleri v1.x ile birebir aynıdır; oyuncunun yolları/binaları değişmez.

## Bina işlem menüsü (brief 4–5)

`ui/ActionMenu.tsx`, `game/actions.ts`, `ui/BuildingDialogs.tsx`.

- Oyuncu binasına dokununca ince turkuaz çerçeve ve yakınında menü: Bilgi, Yükselt, Taşı (dört yönlü ok), Döndür (dairesel ok), Kaldır (buldozer). Simge + kısa TR/EN etiket, en az 44 px.
- Menü ekran dışına taşmaz; üst çubuğu, sol rayı, kamera düğmelerini ve bilgi kartını korur; binanın üstünü kapatmaz (önce üstüne, sığmazsa altına, sonra yanına). Boş alana dokununca kapanır.
- Uygulanamayan işlem pasif görünür (kesik çerçeve + gri) ve dokununca nedenini yazar. Sabit projelerde ve oyuncuya ait olmayan yapılarda geçersiz işlemler gösterilmez.
- Şantiyeye dokununca aşama/malzeme bilgi kartı doğrudan açılır (kapatınca menü kalır).
- Taşıma/döndürme: hayalet model, ayak izi, giriş yönü, yol bağlantısı ve geçersiz alan nedeni. Kamera sürüklemek taşıma başlatmaz; taşıma yalnız düğmeyle başlar. Mobilde yeni konuma dokunarak yerleştirme. Döndürme 90° adımla. Para ve durum yalnız onayda değişir; onayda koşullar yeniden denetlenir; iptal eski konum/yön/bağlantıyı korur.
- Kaldırma önizlemesi: iade, kaybolacak sakinler/raf stoğu, kaldırılacak dağıtım hatları, hizmeti kaybedecek konut sayısı. Aktif teslimat, araç, depo stoğu, dönüş yükü veya süren yükseltme varsa işlem **açıklamayla engellenir** (yük kaybolmaz).

Bedeller: taşıma = inşa bedelinin %25'i (50'ye yuvarlı), yerinde döndürme = taşımanın yarısı (en az ₺50).

## Oyuncu onaylı yükseltme (brief 6)

`sim/upgrade.ts`.

Akış: koşullar (hizmetler) 25 sim-sn kesintisiz sağlanınca konut **"Yükseltilebilir"** olur, kendiliğinden yükselmez → oyuncu seçer, önizlemede şimdiki/sonraki görünümü (oyun modeliyle çizilir), kapasite kazancını, bedeli, malzemeyi ve inşaat etkisini görür → onaylar (para bir kez kesilir) → malzeme gerçek iç sevkiyatla taşınır (kaynakta stok ayrılır, araç ataması oyuncuda: "Malzeme") → iş süresi → yeni kademe.

| Hedef | Bedel | Malzeme | İş süresi | Kapasite |
|---|---|---|---|---|
| 2. kademe | ₺600 | 10 | 12 sn | 14 → 22 |
| 3. kademe | ₺1.400 | 18 | 16 sn | 22 → 30 |

Yükseltme, yeni bina inşaatından (`kind: 'site'`) ayrı bir durumdur: bina konut olarak kalır, **sakinler evde kalır**, kapasite bitene kadar eski kademededir, memnuniyet geçici 5 puan düşer, kademe düşüş sayacı işlemez. İptal: malzeme aşamasında mümkündür; bedelin yarısı iade, teslim edilen malzeme ana depoya (yer yoksa birim değeri para olarak), ayrılmış stok serbest. İş aşamasında iptal yoktur. Ücretli cephe (bina→tema eşlemesi) yükseltme ve kaydet/yükle boyunca korunur.

**Yükseltme geçiş kuralı (eski kayıtlar):** kazanılmış kademeler korunur. v1.x'teki otomatik ilerleme sayacı (`dev.up`) silinmez: süre dolmuşsa konut yüklemeden sonra "Yükseltilebilir" olur ve oyuncu onayı bekler; dolmamışsa sayaç kaldığı yerden sürer. v1.x'te "yarım kalmış otomatik yükseltme" diye ayrı bir durum yoktu (sayaç dolunca kademe anında değişiyordu), bu yüzden para veya malzeme kaybı oluşmaz. Bölüm 2 "Bir konutu yükselt" görevi yeni akışa uyarlandı (Göster → yükseltilebilir konut varsa önizleme açılır).

## Yaşayan şantiye (brief 7)

`render/siteCrew.ts` (yalnızca görsel). Aşamalar — yeni bina: hazırlık · temel ve iskele · taşıyıcı yapı ve katlar · cephe ve son işler · tamamlandı; yükseltme: hazırlık · iskele · taşıyıcı yapı · katlar · cephe.

İşçiler binanın yol bağlantısından gelir, ön bahçedeki kısa koridordan (yapının içinden geçmeden) palet ile çalışma noktası arasında malzeme taşır, çekiç/montaj hareketi yapar, iş bitince girişten çıkıp kaybolur. Küçük yapılarda mikser + el arabası, büyük yapılarda (≥ 6 hücre veya 3. kademe konut) dönen kule vinç ve kanca. **Malzeme bekleniyorsa** (`sim/city.siteActivity`: atanmış araç yok ve iş aşaması değil) işçiler paletin yanında bekler, vinç/mikser durur ve inşaat sesi kesilir. Animasyon hiçbir para/malzeme işlemi yapmaz, tamamlanmayı tetiklemez. Duraklatmada donar; azaltılmış harekette işçiler sabit, vinç dönmez. İnşaat sesi mesafe, ses ayarı ve duraklatmaya uyar.

## İnsan figürleri ve yayalar (brief 8)

`render/figures.ts`, `render/ambient.ts`. Kapsül gövde/kol/bacak, küre baş; kısa/uzun/topuz saç, etek, boy ve omuz çeşitliliği, yürüyüş hızı ve adım farkı. Tüm figürler instancing ile parça başına tek çizim.

Mahalle yayaları oyuncunun ev, market, park, okul, eğlence ve klinikleri arasında yolculuk eder: kapı → binanın önündeki kaldırım → yol hücreleri boyunca sabit kaldırım tarafı (kavşakta karşıya geçer) → kapı. Parkta içeride bir noktaya yürüyüp dinlenir. Rota yalnızca yol/kaldırım/kapı hattındadır (su ve duvar yok); yol değişince şehir hayatı yeniden kurulur, bina kaldırılınca o binaya bağlı yolcular kaybolur. Sayı = nüfus / 5, kalite profiline göre üst sınır (düşük 6, orta 14, yüksek 26). Uzaklaştıkça kademeli seyrelir.

## Nesnelerle etkileşim (brief 9)

Araç: yük, hedef, durum, rota ve takip (mevcut). Şantiye: aşama, eksik malzeme, yoldaki teslimat, **çalışıyor / malzeme bekleniyor** satırı. Park/hizmet: kapsama, kapasite/kullanan. Market: stok, talep, bağlı hat. **Yaya:** dokununca kısa kart — nereye yürüdüğü (görsel yolculuğun hedefi) ve mahallenin nüfusu/memnuniyeti; "Yayalar görseldir; ihtiyaçlar konut kartında" notu. Kişisel ihtiyaç/yaşam simülasyonu olmadığı için böyle bir bilgi gösterilmez.

## Şehir haberleri (brief 10)

`game/cityNews.ts`, `ui/CityLayer.tsx`. Durum etiketlerine ek olarak:

- **Gerçek durum** (kırık beyaz kart, simge + "DURUM"): inşaat tamamlandı, yeni kat tamamlandı, malzeme tamam, son malzeme teslimatı bekleniyor / N birim bekleniyor, market yeniden doldu, raf boş, eksik hizmet. Hepsi simülasyon verisinden.
- **Atmosfer** (kesik çizgili koyu balon, italik, "ŞEHİRDEN"): "Mahallemiz güzelleşiyor.", "Parkta biraz dinlenelim." vb.; durum iddiası taşımaz.

Telefonda aynı anda en fazla 2 (tablette 3) balon; kaynak başına 40 sn, aynı metin için 75 sn bekleme; kamera dışındaki kaynaktan üretilmez; inşa/araç modunda, pencere/panel açıkken yeni balon yok ve mevcutlar gizli; seçili binada (işlem menüsü) balon yok; balonlar birbirine ve arayüz öğelerine binmez. Dokununca ilgili binaya odaklanır ve seçer. Ayarlar → Grafik → "Şehir yorumları" ile kapatılabilir.

## Su (brief 11)

`render/water.ts`. Deniz: doğal kıyı, sığdan derine renk, hafif dalga, ölçülü köpük. Kanal/nehir: yönlü akış ve kıyı duvarı. Göl: sakin yüzey ve küçük dalgalanma. Havuz (park): belirgin kenar, basamak, taban, hafif parıltı. Yağmurda görünür alanda sınırlı halka (6/12/18). Gece ışıkları ölçülü yansır. Düşük kalitede kıyı, derinlik rengi ve temel hareket korunur; pahalı yansıma yok. Oyunda olmayan su türü uygulanmış sayılmadı.

## Lacivert–turkuaz arayüz (brief 12)

`ui/styles.css` sonundaki "v2.0 TASARIM SİSTEMİ" bölümü. Ana yüzeyler koyu lacivert, kartlar kırık beyaz (kart kapsamında değişkenler koyu metne döner), seçim/ilerleme turkuaz, ikincil bilgi mavi-gri, kaldırma ve kritik hata ölçülü kırmızı. Görev çipi kırık beyaz kart (hedef, ilerleme, ödül, "Göster"). Görev listesinde her görev **metinli** durum etiketi taşır: "Tamamlandı" (onay simgesi), "Devam ediyor", "Sırada"; devam edende ilerleme çubuğu. Eski sinyal sarısı arayüzde kalmadı (e2e ile denetlendi). Mimarideki kiremit renkleri değişmedi.

## Performans

Figürler ve araçlar instancing; vinç/mikser yalnızca şantiye varken; şantiye listesi 0,4 sn'de bir, mahalle listesi 2 sn'de bir güncellenir (her karede tüm şehir yeniden kurulmaz); yaya rota önbelleği; balon taraması 0,5 sn. **Gerçek cihazda FPS ölçülmedi**; kalite profillerindeki sınırlar tahmindir.
