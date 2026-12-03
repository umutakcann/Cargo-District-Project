# Cargo District 3.2.0 (build 15) — güvenilir kayıt, çok şehirli kayıt yuvaları, yeni arayüz
24.10.2026 · kayıt biçimi v11 (oyun durumu biçimi değişmedi) · kayıt deposu: yuva dizini `cd.slots.v1`

Durum sözcükleri: **yapıldı** · **emülasyonda test edildi** (Chromium + SwiftShader, telefon görüntü alanı emülasyonu) ·
**cihazda doğrulandı** (bu turda hiçbir şey).

## Kısaca (sade dille)
- **Sorun neydi?** Bu ortamda (masaüstü Chromium) kayıt yenilemede ve tarayıcıyı kapatıp açmada **korunuyordu**; bunu
  ölçtüm. Kodda ise iki gerçek kayıp yolu buldum ve testle kanıtladım: (1) tarayıcı depoyu bir an okuyamazsa oyun bunu
  "kayıt yok" sanıyor, oyuncu "Yeni oyun"a basınca eski şehir siliniyordu; (2) tek bir "önceki oyun" yuvası vardı, ikinci
  kez yeni oyun başlatınca ilk şehir kalıcı olarak gidiyordu. Telefonda oyunu Claude uygulamasının içindeki bağlantıdan
  açtığın ortamın depolamayı kalıcı tutup tutmadığını buradan **doğrulayamadım** (bölüm 1.3).
- **Ne değişti?** Artık her şehir ayrı bir yuvada; yeni şehir hiçbir eski kaydı silmez. Okuma hatası "kayıt yok" sayılmaz.
  Her şehrin son 3 yedeği tutulur. Ana menü referans görseldeki düzende: Devam Et, Yeni Şehir, Kayıtlı Şehirler, Ayarlar.
  Duraklatma menüsünde Kaydet, Farklı Kaydet, Kayıt Yükle. Tüm arayüz koyu lacivert + turkuaz dile geçti.
- **Ne yapmalısın?** Önemli şehirleri ara ara "Dışa Aktar" ile dosyaya al. Telefonda en güvenlisi oyunu Claude uygulaması
  yerine telefonun tarayıcısında (Safari/Chrome) açmak.

## 1. Kayıt sorunu — inceleme ve doğrulanmış nedenler

### 1.1 Proje yapısı (dosyadan okundu)
- Motor/arayüz: TypeScript + Three.js r186 + React 19, Vite tek dosyalık HTML; mobil paket Capacitor.
- Depolama: web'de `localStorage`, telefon uygulamasında Capacitor Preferences (`src/platform/storage.ts`).
- 3.1 kayıt düzeni (`src/services/SaveService.ts`): tek yuva `cd.save.main` + `cd.save.backup` + `cd.save.safe`
  + yeni oyunda tek `cd.save.archive`. Oyun durumu sağlama özetli JSON (`src/sim/save.ts`, biçim v11).

### 1.2 Senin listendeki olası nedenler — tek tek
| Olası neden | Sonuç | Kanıt |
|---|---|---|
| Kayıt okunmadan varsayılan şehir oluşturuluyor mu? | Hayır | Açılış önce kayıt bilgisini okuyup menüyü açıyordu; oyun yalnız menü seçimiyle başlar (kod) |
| Açılıştaki otomatik kayıt eskinin üzerine yazıyor mu? | Hayır | Otomatik kayıt yalnız oyun ekranında çalışır (kod) |
| Asenkron yükleme/başlatma yarışı | Hayır | Yazımlar tek kuyrukta; yükleme kuyruğu bekliyor (kod) |
| Kayıt anahtarları / yayın adresi değişiyor mu? | Anahtarlar sürümler arasında aynı | Masaüstü Chromium'da farklı klasördeki HTML dosyası da aynı kaydı gördü (ölçüldü) |
| Veriler yalnız bellekte mi? | Hayır | Yenileme ve tarayıcıyı kapat-aç sonrası kayıt geldi (ölçüldü) |
| **Depolama hataları yakalanmadan geçiliyor mu?** | **EVET — kayıp yolu** | `LocalStorageKV.get` okuma hatasını `null`a çeviriyordu → "kayıt yok" → onaysız Yeni Oyun → eski kayıt anahtarları siliniyordu. Testle üretildi (teşhis testi H1) |
| Eski kayıt sürümleri sessizce siliniyor mu? | Hayır | Eski biçim dönüştürülüyor, özgün metin ayrı anahtarda tutuluyordu |
| **Yeni oyun eski şehri koruyor mu?** | **Kısmen — kayıp yolu** | Tek arşiv yuvası: ikinci "Yeni oyun" ilk şehri eziyordu. Testle üretildi (teşhis testi H2) |
| Önizleme / iframe / yayın ortamı farklı depolama mı? | **Doğrulanamadı** | Claude bağlantısı sayfayı ayrı kökenli bir çerçevede açar; Claude'un açıklamasına göre bu depo bazı bağlamlarda boş gelebilir. Oyunun telefonda Claude uygulaması içinde açıldığı ortamı buradan çalıştıramıyorum |

### 1.3 Doğrulanamayan durum (açıkça)
"Oyuna yeniden girince sıfırdan başlıyor" belirtisi, açılışta **hiç kayıt görünmemesi** demek. Kodda bunu üreten iki yol
düzeltildi; ama telefonda Claude uygulaması içindeki görüntüleyici depolamayı oturumlar arasında hiç tutmuyorsa, bunu
oyun düzeltemez. Bu ortamı burada test edemedim. Önlemler: (a) Kayıtlı Şehirler'de "Bu cihazdaki kayıtlar" uyarısı
ve Dışa/İçe Aktar (dosya, dosya inmezse kopyalanabilir metin), (b) oyunu telefonun kendi tarayıcısında açmak.

## 2. Uygulanan düzeltmeler (yapıldı, emülasyonda test edildi)
- **Okuma hatası ≠ kayıt yok**: `LocalStorageKV.get` hatayı fırlatır. Kayıt listesi `ok / empty / unreadable` durumlarını
  ayırır; "okunamadı" durumunda menü uyarı ve "Tekrar dene" gösterir, hiçbir şey silinmez, yeni şehir dizin okunamadan
  yazılmaz.
- **Yuvalar** (`src/services/SlotStore.ts`): her şehir sabit kimlikli yuva. Dizin `cd.slots.v1` (ad, oluşturma/son kayıt
  zamanı, oyun süresi, kayıt şeması ve oyun sürümü, gerçek veriden nüfus/seviye/gün/para, otomatik/elle etiketi).
  En fazla 8 şehir; dolarsa açık mesaj.
- **Yazım güvenliği**: geçici alana yaz → geri okuyup doğrula → yedekleri kaydır → güncel kaydı yaz → doğrula → dizini
  güncelle. Yarıda kalırsa önceki sağlam kayıt durur. Tek kuyruk (aynı anda iki yazım yok).
- **Yedekler**: `.1` her zaman bir önceki kayıt; `.2/.3` en sık 5 dakikada bir kayar. Bozuk güncel kayıtta sırayla
  yedeklerden açılır; bozuk metin silinmez. "Önceki yedekler" ekranından geri yükleme (o anki durum da yedekte kalır).
- **Hata mesajları**: kota dolu, depolama erişimi engelli, doğrulama, genel yazım ayrı metinler. "Kaydedildi" yalnız
  doğrulanmış yazımdan sonra.
- **Otomatik kayıt**: değişiklik varsa ≈45 sn'de bir; önemli işlemlerden sonra kısa gecikmeyle; arka plana geçişte
  (pencere kapanışına güvenilmez). Ana menüye dönüşte kayıt başarısızsa uyarı: Tekrar dene / Kaydetmeden çık / Oyuna dön.
- **Eski kayıtlar**: 3.1 tek yuvası "Şehrim", eski arşiv "Önceki şehir" yuvasına çevrilir; eski anahtarlar **silinmez**.
  Eski oyun durumu biçimleri (v1…) dönüştürülür, özgün metin `cd.slot.<id>.orig.v<n>` olarak saklanır.
- **İçe/dışa aktarma**: dosya `cargo-district-city` biçiminde (ad + oyun süresi + sağlama özetli kayıt; satın alma
  hakkı içermez). İçe aktarma boyut, biçim, sürüm, sağlama özeti ve alan doğrulaması yapar; **her zaman yeni yuva**
  oluşturur, mevcut şehirleri değiştirmez. Eski düz kayıt dosyaları da kabul edilir.
- **Kayıtta neler var**: oyunun mevcut durum nesnesinin tamamı (para, kaynaklar/stoklar, binalar ve konum/yön,
  yükseltmeler, yollar ve yol değişiklikleri, hatlar, araçlar ve yükleri, sözleşmeler/sevkiyatlar, görevler/bölümler,
  arazi, nüfus, hizmetler, inşaat ilerlemesi). Geometri/GPU nesnesi yazılmaz; görseller yüklemede yeniden kurulur.
  Kamera kaydedilmez (yüklemede başlangıç görünümü); ayarlar ayrı anahtarda.

## 3. Arayüz
- Ana menü (`src/ui/MainMenu.tsx`): sol sütunda marka, slogan ve dört düğme; arkada oyunun kendi şehri (hafif kamera
  hareketi; tam simülasyon çalışmaz); şehir renkleri canlı kalsın diye yalnız sol kenarda koyu geçiş. Kayıt varsa
  "Devam Et" (son oynanan şehir adı ve zamanıyla), yoksa "Yeni Şehir" birincil. Alt satır: ses aç/kapa, dil, mağaza, gizlilik.
- Kayıtlı Şehirler: önizleme görüntüsü (oyunun o anki kamera görüntüsü), ad, seviye, nüfus, para, son kayıt, oyun süresi,
  otomatik/elle etiketi; Yükle, Yeniden adlandır, Kopya, Önceki yedekler, Dışa Aktar, Sil (onaylı, şehir adıyla), İçe Aktar.
  Masaüstünde sağ panel; telefonda tam ekran, iki sütun. Bulut simgesi yok; "Bu cihazdaki kayıtlar".
- Oyun içi: tüm kart ve paneller koyu mavi-gri, metin kırık beyaz, seçim/ilerleme turkuaz, kaldırma ölçülü kırmızı.
  Görev durumları simge + metinle ("Devam ediyor", "Tamamlandı"). Üst çubukta paraya dokununca Finans açılır.
  Duraklatma: Devam et, Kaydet, Farklı Kaydet, Kayıt Yükle, Ayarlar, Mağaza, Öğretici, Ana menü.
- Referanstaki mimari ayrıntılar (dağlık kıyı, yat limanı, deniz feneri) oyunda yok; menü arkasında oyunun gerçek şehri var.

## 4. Testler
- `npm run typecheck` → hata yok · `npx vitest run` → 33 dosya, **304/304** (yeni `tests/slots.test.ts` 14 test:
  boş/okunamayan depo, iki şehir karışmaması, meta, yedek döngüsü ve bozuk kayıttan dönüş, kota hatasında eski kaydın
  korunması, eş zamanlı yazım, 3.1 tek yuva + arşivin dönüşümü, v1 biçimi dönüşümü, dizin bozulunca yeniden kurma,
  dışa/içe aktarma doğrulaması, yedek geri yükleme, kopya/ad/sınır, aktif sevkiyatta kaydet-yükle, 3.1 kaybının
  yeniden üretilemediği).
- Teşhis testleri (3.1 koduna karşı, rapordaki kanıt): H1 okuma hatası + Yeni Oyun → eski şehir hiçbir anahtarda yok;
  H2 iki kez Yeni Oyun → ilk şehir yok. İkisi de 3.1'de **kaybı üretti** (düzeltmeden sonra silindiler; aynı durumlar
  yeni koda karşı `slots.test.ts` içinde).
- Masaüstü Chromium kalıcılık ölçümü (3.1 derlemesi): yenileme, tarayıcıyı kapatıp açma ve farklı klasördeki aynı HTML
  dosyası — kayıt üçünde de duruyordu.
- **E2E `npm run e2e -- --all` → 22 paket, 653/653** (`docs/e2e-summary-3.2.0.json`). Yeni `save_slots` 20/20: istediğin
  10 senaryo gerçek akışla (yol + bina dokunarak; Kaydet düğmesi; sayfa yenileme; kalıcı profille tarayıcıyı kapatıp açma;
  iki şehir arasında geçiş; yük araçtayken kaydet-yükle ve malzemenin fazla teslim edilmemesi; kota hatası; bozuk kayıt;
  açılışta depo okunamıyor; 3.1 kaydının dönüşümü; dışa aktar → dosyadan içe aktar; hatalı dosya; yön değişimi; silme onayı
  ve yeni şehrin diğerlerini silmemesi).
- `--all` koşusundan sonra tek satırlık bir değişiklik yapıldı: kayıtlar okunamadığında "Yeni Şehir" artık birincil
  (öne çıkan) düğme olmuyor. Bu yalnız okunamadı durumunu etkiler; `save_slots` son derlemede yeniden çalıştırıldı: 20/20.
- Güncellenen eski doğrulamalar (tasarım değişikliği, hata değil): `ui_v20` görev kartı rengi kırık beyaz → koyu mavi-gri;
  `rotation_scenarios` menü tıklanabilirliği ekran ortası yerine "Yeni Şehir" düğmesinde ölçülüyor (menü artık solda);
  `collections_v19` gece önizlemesi dokunmadan sonra çizildiği için görüntü değişimini bekliyor. Bu üç paket ilk koşuda bu
  nedenlerle kalmıştı; düzeltilen doğrulamalarla aynı derlemede yeniden çalıştırıldı ve geçti. Diğer e2e'lerde "Yeni oyun"
  düğme adı "Yeni Şehir"e ve `cd.save.main` okumaları yuva anahtarına çevrildi.
- Bulunan ve düzeltilen yan hata: mağazadaki gece/gündüz önizlemesi dokunma olayının içinde çiziliyordu; yazılım GPU'sunda
  ana iş parçacığını uzun süre meşgul ediyordu (`collections_v19` 3.0 ve 3.1 derlemelerinde de bu dokunma adımında zaman aşımına düşüyordu; 2.9'da geçmişti). Artık dokunmadan sonra çiziliyor; dokunma hemen yanıtlanıyor.
- Ortam: Linux bulut konteyneri, Chromium (Playwright) + SwiftShader; masaüstü 1280×720, telefon emülasyonu 896×414 ve
  414×896 @2x (iPhone 11 boyutu), 844×390 ve tablet. **Gerçek telefon/iPhone denemesi yok.**
- Test kısayolları: `save_slots` başlığında yazılı (hızlandırılmış simülasyon adımları, `setItem`/`getItem` hata taklidi,
  kaydın elle kesilmesi, eski anahtarın elle yazılması); yakın inceleme/ölçüm betiklerinde kamera elle ayarlandı.

## 5. Bilinen sınırlamalar
- Gerçek telefon denemesi yok; telefonda Claude uygulaması içindeki depolama davranışı doğrulanmadı.
- Tarayıcı verileri silinirse kayıtlar da silinir (bulut kaydı yok).
- Artifact görüntüleyicisinde dosya indirme çalışmayabilir; bu durumda kopyalanabilir kayıt metni gösterilir.
- Kamera konumu şehirle birlikte saklanmıyor.
- Yuva sınırı 8.

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 24.10.2026 · 3.2.0 (build 15) · oyun durumu biçimi v11, kayıt deposu yuva dizini v1 |
| İstek | Kayıt kaybını kök nedeniyle düzelt; çok yuvalı kayıt; referansa uygun ana menü, Kayıtlı Şehirler ve oyun içi arayüz |
| Uygulanan roller | cd-orchestrator → cd-engineer → cd-game-designer → cd-technical-artist → cd-mobile-a11y → cd-test-engineer → cd-release → cd-reality-checker, sırayla tek oturumda; **ayrı ajan çalıştırılmadı** |
| Değişen dosyalar | `src/services/SlotStore.ts` (yeni), `src/services/index.ts`, `src/platform/storage.ts` (okuma hatası, anahtar listesi), `src/game/game.ts` (açılış, yükle/kaydet/yeni şehir/menüye dönüş, içe/dışa aktarma, oyun süresi, önizleme), `src/render/renderer.ts` (önizleme görüntüsü), `src/ui/MainMenu.tsx` (yeni), `src/ui/Overlays.tsx` (duraklatma, yuva pencereleri), `src/ui/Hud.tsx`, `src/ui/CompanyPanel.tsx`, `src/ui/Collections.tsx`, `src/ui/styles.css`, i18n; testler; `scripts/e2e.mjs`; sürüm dosyaları |
| Gerçekten çalıştırılan testler | bölüm 4 |
| Çalıştırılmayanlar | gerçek telefon; Claude uygulaması içindeki görüntüleyicide kalıcılık |
| Test kısayolları | bölüm 4 |
| Durum | emülasyonda test edildi (cihazda doğrulanmadı) |
| Açık riskler | telefonda Claude görüntüleyicisinin depoyu kalıcı tutup tutmadığı bilinmiyor; bulut kaydı yok |
| Sonraki iş | telefonda (tarayıcıda) bir şehir kurup uygulamayı kapatıp açarak "Devam Et" denemesi; gerekiyorsa IndexedDB'ye ikinci kopya |

