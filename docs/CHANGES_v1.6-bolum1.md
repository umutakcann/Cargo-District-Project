# v1.6 — Bölüm 1: Yeni Mahalle

Oyunun vaadi: **teslimatlarınla büyüyen bir şehir kur.** Bu sürümde tek bölgede, birbirine bağlı bir oynanış bölümü
eklendi. Mevcut çalışan sistemler korundu; aynı sistemler yeniden yazılmadı.

## 1. Başlangıç doğrulaması (v1.5)
| Soru | Sonuç (kanıt) |
|---|---|
| Yol aracı menüden erişilebilir mi? | Evet. İnşa → Yol → Yerel yol. Bu sürümde görev çipindeki "Göster" doğrudan açar. |
| Dokunma ve fare harita tarafından alınıyor mu? | Evet. Kabul testleri telefonda dokunmayla ve masaüstünde fareyle ayrı ayrı geçti. |
| İnşa modu kamera sürüklemesiyle çakışıyor mu? | Hayır. Kısa dokunuş hücre seçer; sürükleme kamerayı kaydırır. |
| Önizleme ve onay düğmesi görünüyor mu? | Evet. Kısa yatay ekranda çubuk tek satır (v1.5 düzeltmesi). |
| Para kontrolü doğru mu? | Evet. Para yalnızca onayda kesilir (testte ölçüldü). |
| Yol görsele ve rota grafiğine birlikte işleniyor mu? | Evet. Araçlar oyuncunun yolundan geçiyor (testte rota hücreleri kontrol edildi). |
| Kaydet/yükle sonrası korunuyor mu? | Evet (test). |

v1.5'teki "yol ekleyemiyorum" sorununun nedenleri o sürümde bulunup düzeltilmişti: şehir içine yol çizilememesi, telefonda
çubuğun haritayı kapatması, öğretici kartının menüyü örtmesi. Bu turda yeni bir yol aracı hatası bulunmadı.
**Bu turda bulunan ve düzeltilen yeni sorunlar:**
- Köprü projesi haritada dokunarak seçilemiyordu (model çok küçük). Görünmez seçim alanı eklendi.
- Seviye atlama kartı açık paneldeki "Kaydet" düğmesini örtüyordu. Olay kartları artık panel kapanınca gösteriliyor.
- Köprü hücresi oyuncu yolu sayılıp "İlk yolu yap" görevini kendiliğinden tamamlıyordu. Düzeltildi.

## 2. Bölüm 1 · Yeni Mahalle (10 görev)
Ana ekranda tek ana hedef görünür: görev numarası, koşul, ilerleme çubuğu, önceden yazılı ödül ve **Göster** düğmesi
(ilgili araca veya yere götürür). Şirket panelinde 10 görevin tamamı listelenir.

| # | Görev | Koşul (oyunun o anki durumundan) | Ödül |
|---|---|---|---|
| 1 | İlk yolunu yap | Oyuncunun çizdiği bir yol | ₺300 · 20 XP |
| 2 | Konut inşaatı yerleştir | Konut şantiyesi veya konut | ₺200 · 20 XP |
| 3 | İnşaata malzeme taşı | Şantiyeye boşaltılmış malzeme | ₺300 · 30 XP |
| 4 | Konutu tamamla | Tamamlanmış konut | ₺500 · 40 XP |
| 5 | Mahallenin ihtiyacını gör | Konut kartı açıldı veya market var | ₺200 · 10 XP |
| 6 | Bir market kur | Tamamlanmış oyuncu marketi | ₺600 · 50 XP |
| 7 | Markete düzenli ürün hattı kur | Markete giden hattın ilk seferi | ₺800 · 60 XP |
| 8 | Kapasiteni geliştir | Depo yükseltmesi veya 3. araç | ₺500 · 40 XP |
| 9 | Köprü projesine malzeme gönder | Köprüye boşaltılmış malzeme | ₺400 · 30 XP |
| 10 | Köprüyü tamamla | Köprü açık | ₺1.500 · 100 XP |

- Sıra dışı yapılan iş de algılanır: koşullar olay sırasına bakmaz. Oyuncu kilitlenmez.
- Ödül her görev için **bir kez** verilir ve kayıtta tutulur. Kaydı yüklemek ödülü tekrar vermez (test).
- Yeni oyunlarda eski sözleşme öğreticisi kapalı başlar; tek yönlendirme bu görev zinciridir. Eski öğretici,
  taşınan kayıtlarda kaldığı yerden sürer.
- İnşa menüsünde sıradaki inşa görevi kısa şerit olarak görünür. Ayrı inşa öğreticisi yalnızca menüden istenirse açılır.

## 3. Gerçek malzemeli inşaat (iyileştirildi)
- Aşamalar teslim edilen malzemeye bağlandı:
  - Alan çevrildi (0).
  - Temel (malzemenin ilk %40'ı).
  - İskelet (kalan malzeme).
  - Kısa son işler (8–15 sn).
  - Tamamlandı.
- Önceden malzeme bittikten sonra 28–44 sn boş bekleme vardı. Artık bekleme yalnızca son işler kadar.
- Malzeme gerçek stoktan ayrılır, gerçek rotayla taşınır ve yalnızca boşaltmada sayılır. Fazlası sayılmaz.
  Tamamlanınca kullanılmayan fazla sevkiyatlar kapatılır ve rezervasyon geri verilir.
- Başlangıçta ana depoda 40 malzeme var, dış tedarikçi de hazır. Döngüsel bağımlılık yok.
- Veri modeli (`Construction.def`, `PRODUCTS.materials`) kereste ve çelik gibi yeni malzemelere genişletilebilir.
  Şimdilik tek malzeme var.

## 4. Konut, nüfus ve market
- Konut tamamlanınca nüfus **kademeli** yerleşir: 4 sn'de bir kişi, en çok 14.
- Doluluk, en yakın marketin **hizmet düzeyine** bağlıdır. Hizmet düzeyi, talebin karşılanma oranının yaklaşık son bir
  oyun saatlik ortalamasıdır.
  - Hizmet yoksa konut yarı dolu kalır.
  - Tam hizmette konut tam dolar ve tam şehir geliri öder.
- **Oyuncunun marketi** gerçek bir işletmedir:
  - Stok tutar, yakındaki nüfusa göre tüketir ve birim ₺25'e satar.
  - Gelir yalnızca bu satıştan doğar (`market_sales`).
  - Dış müşteri sözleşmesi almaz. Ona giden taşıma gelir üretmez.
- Kartlarda neden-sonuç ve çözüm düğmeleri:
  - "Yakında market yok" → Market kur.
  - "Markette ürün yok: hizmet yetersiz" → Dağıtım hattı oluştur.
  - "Hizmet tam: mahalle doluyor" → bilgi.
  - "Yol bağlantısı yok" → Yol aracını aç.
  - "Depo dolu" → Dağıtım hattı oluştur.
  - "Boşta araç yok" → Filoyu aç.
- Çözüm düğmeleri yalnızca ilgili ekranı açar; hiçbir şeyi kendiliğinden satın almaz.

## 5. Sürekli dağıtım hattı (yeni)
Filo → **Hatlar**. Bir hat için ürün, kaynak, hedef, araç, en çok yük, hedef stok eşiği ve en az yük seçilir.
Hat çalıştırılıp duraklatılabilir, düzenlenip silinebilir.

Davranış:
- Hedefte (yoldakiyle birlikte) eşiğin altına düşülünce araç kendiliğinden sefer yapar. Her teslimatta düğmeye basmak gerekmez.
- Kaynakta ürün yoksa hat "Kaynakta ürün bekliyor" durumuna geçer. Hedef doluysa sefer yapılmaz.
- Yol kesilirse uyarı verilir ve araç güvenle bekler.
- Hedef yıkılırsa hat "Kaynak veya hedef yok" durumunda durur. Araç kaybolmaz.
- Silmede:
  - Yüklenmemiş rezervasyon serbest kalır.
  - Yüklü araç yükünü kaybetmeden hedefe teslim eder.
- Kaydet/yükle sonrası hat devam eder.
- Hatta atanmış araç başka işe otomatik atanmaz.

Ekonomi, sahipliğe göre:
- Kendi tesislerin arasında aktarma ücretsizdir ve gelir üretmez.
- Bir üreticiden alınan ürünün toptan bedeli yükleme anında ödenir (`wholesale`).
- Gelir yalnızca marketin satışından doğar. Aynı ürün hareketine iki kez gelir yazılmaz (test).

## 6. Köprü projesi ve Nehir Mahallesi (yeni)
- Doğu bağlantı yolunun nehir geçişi artık bir projedir. Başlangıçta su, geçilemez.
- Nehrin karşısında Nehir Mahallesi görünür: evler, kilitli bir market ve otel ("köprüyle açılır" etiketi).
- Köprü kartı:
  - Bedel ₺5.500 + 100 yapı malzemesi.
  - Açılınca ne geleceği kartta yazar.
  - "Köprü inşaatını başlat" düğmesi var.
- Aşamalar görünür: şamandıra ve kazıklar → ayaklar → kirişler → korkuluk ve kaplama → açık köprü.
- Tamamlanınca geçiş hücresi gerçek yola döner ve araçlar köprüden geçer (rota testle doğrulandı).
  Doğudaki market ve otel müşteri olur, doğu parselleri satın alınabilir.
- İnşaat halindeki köprü geçilemez. Köprü hücresi yol aracıyla silinemez. Köprü projesi iptal edilemez.
- Serbest köprü/tünel mühendisliği yok (kapsam dışı).

## 7. Bina taşıma (yeni, uygun koşullarda)
Konut, market ve depo taşınabilir:
- Bedel inşa bedelinin %25'i ve kartta yazar.
- Para yalnızca onayda kesilir.
- Stok, nüfus, ad ve hatlar korunur. Depodaki boştaki araçlar yeni girişe park eder.
- Aktif teslimat varsa veya depo araçları görevdeyse taşıma engellenir ve nedeni yazar.

## 8. Efektler ve görünüm
- Mevcut efektler korundu: yükleme paleti, süzülen ürün simgesi, birleşen bildirimler, ses ve titreşim, hareket azaltma.
- Hat seferleri sessizdir (bildirim yağmuru yok). Görev tamamlanınca kısa bildirim ve ses çıkar.
- Yeni modeller:
  - Market yanında teslimat alanı (rampa, palet).
  - İnşaat aşamalarına duvar paneli ve çatı kapanışı.
  - Köprü projesi, köprü inşaatı ve açık köprü.
- Görsel olaylar simülasyonu izler: para veya stok hesabı animasyona bağlı değildir.

## 9. Gelir modeli
- Reklam ve satın alma altyapısına dokunulmadı. Bölüm reklamsız ve satın almasız tamamlanabilir.
- Yol, hat, köprü ve bina taşıma ücretsiz oyun özellikleridir.
- Şehir kurma öğreticisi veya görev yönlendirmesi sürerken geçiş reklamı gösterilmez.

## 10. Kayıt
- Kayıt sürümü 4. Kaydedilenler:
  - Yollar ve köprü durumu.
  - Parseller.
  - Bina konumu ve yönü.
  - İnşaat aşaması ve malzeme.
  - Nüfus ve hizmet düzeyi.
  - Market stokları.
  - Hatlar, araç yük ve görevleri.
  - Görev ve ödül durumu.
- v3 → v4 geçişi:
  - Eski haritalarda nehir geçişi açıktı; köprü tamamlanmış sayılır ve köprü görevleri ödülsüz kapalı işaretlenir.
  - Doğu mahallesi binaları eklenir.
  - Özgün kayıt `cd.save.premigration.v3` anahtarında ayrı saklanır (v1.4'ten beri olan mekanizma).

## 11. Test sonuçları ve ortam
Ortam: Linux bulut kapsayıcısı, Node 22, Vitest. Tarayıcı testleri Chromium (Playwright) ve SwiftShader yazılımsal GPU ile çalıştı.
Telefon testleri mobil emülasyondur (844×390, dokunma); masaüstü testleri 1280×720 ve fareyle yapıldı.
**Gerçek iPhone veya Android cihazda test edilmedi.**

| Paket | Sonuç |
|---|---|
| `npm run typecheck` | hatasız |
| Birim testleri (`vitest`) | **117/117** (yeni `tests/chapter.test.ts`: 14) |
| `tests/e2e/bolum1_success.py`: başarı senaryosu, telefon dokunma + masaüstü fare | **53/53** |
| `tests/e2e/paket1_acceptance.py` (beklenti güncellendi: görev şeridi, oyuncu marketi dış sipariş almaz) | 32/32 |
| `tests/e2e/phase1_city.py` | 26/26 |
| `tests/e2e/touch_regression.py` | 26/26 (3 çalıştırmanın 1'inde "dokunma depoyu seçer" adımı zamanlama yüzünden düştü) |
| `tests/e2e/rotation_scenarios.py` | 21/21 |

Özellikle doğrulananlar:
- İnşaat malzemesi iki kez sayılmıyor.
- Görev ödülü iki kez verilmiyor (kayıt yüklemesi dahil).
- Yol silme araç kaybettirmiyor.
- Hedefi silinen hat güvenle duruyor.
- İç transfer gelir üretmiyor.
- Kayıt sonrası köprü ve yollar korunuyor.
- Arka plana geçince süre sıçramıyor (dokunma testi).
- Ekran dönüşü oyunu ve inşa seçimini bozmuyor (başarı senaryosu ve döndürme testleri).
- Kapatılan önizleme dünyada kalıntı bırakmıyor.

**Tempo ölçümü (otomatik oyuncu, 1× hız).** Bu bir **bot ölçümüdür, oyuncu ölçümü değildir.** Bot düşünmeden, kamerayı
gezdirmeden ve menüleri okumadan en iyi kararı anında verir.

| Görev tamamlanma (dk) | Yol | Konut | Malzeme | Konut tamam | Market | Hat | Kapasite | Köprü malzemesi | Köprü |
|---|---|---|---|---|---|---|---|---|---|
| Sözleşmeler de yapılırsa | 0,3 | 0,6 | 1,0 | 1,6 | 2,7 | 3,3 | 2,8 | 3,4 | 10,7 |
| Yalnızca şehir ve hat geliri | 0,3 | 0,6 | 1,0 | 1,6 | 2,7 | 3,3 | 2,8 | 9,5 | 16,8 |

İnsan oyuncunun 20–30 dk'lık hedefe yakın olacağı **tahmindir**. Gerçek süre, `docs/PLAYTEST_PLAN.md` içindeki oyuncu
testiyle ölçülmeli.

Performans (masaüstü Chromium + SwiftShader, 844×390, açılış kamerası; **mobil ölçüm değildir**). Çizim çağrısı, v1.5'e
göre Düşük profilde 161 → 169 ve Orta/Yüksek profillerde 299 → 336. Artış nehrin karşısındaki yeni binalar ve köprü
modelinden geliyor. Kare süresi bu ortamda çok oynak olduğu için bir değer verilmedi. FPS, bellek ve pil ölçülmedi.

## 12. Bilinen eksikler
- Oyuncu testi yapılmadı. Bölüm süresi, anlaşılırlık ve eğlence doğrulanmadı.
- Tek malzeme türü var: kereste ve çelik yok.
- Market tek ürün satar (işlenmiş gıda).
- Hat, araç başına tek hat; görev kuyruğu yok.
- Trafik/kapasite modeli yok.
- Dekor yerleştirme, geri alma ve mahalle planlama yok.
- Köprü sonrası Nehir Mahallesi'nde yalnızca iki müşteri ve satın alınabilir arazi var. Bölüm 2 içeriği yok.
- Bölüm bitince görev çipi eski genel hedeflere döner.
- Eski sözleşme öğreticisi yeni oyunlarda kapalı. Sözleşmeler menüsü serbest; görev zinciri sözleşmeleri öğretmiyor.

Sonraki adımlar: `docs/ROADMAP.md`. Oyuncu testi: `docs/PLAYTEST_PLAN.md`. Özellik durumu: `docs/FEATURE_STATUS.md`.
