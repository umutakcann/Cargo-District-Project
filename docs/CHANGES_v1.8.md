# v1.8 · Paket 1: teslimatlarla gelişen mahalle, haritada hat kurma, boş dönüş yükü

Tasarım hedefi: **"Teslimatların şehrin geleceğini şekillendiriyor."** Bu sürüm brifin "İlk uygulanacak paket"idir:
üç sistem birlikte, küçük kapsamla ama uçtan uca çalışır. Diğer dokuz özellik ve gelir içerikleri uygulanmadı; yol haritasındadır
(`ROADMAP.md`). Mevcut şehir kurma, kayıt, ekonomi, trafik ve dağıtım sistemleri korunmuştur.

## Nasıl oynanır (kısa kullanım)
1. **Hat kur (yalnızca dokunarak):** İnşa → Lojistik → **Dağıtım hattı** (ya da Filo → Hatlar → **Haritada hat kur**, ya da
   market kartındaki "Dağıtım hattı oluştur"). Haritada önce **kaynağa** (depo, çiftlik, tesis…), sonra **hedefe** (kendi marketin,
   eğlence merkezin, deponu) dokun. Önizlemede güzergâh haritada sarı, kaynak mavi, hedef yeşil görünür; altta ürün, araç (dokunarak
   değiştir), **araç kapasitesi/gün, hedef talebi/gün, işletme gideri/gün (+ toptan alım), sefer/gün** ve **varsayımlar** yazar.
   Para kesilmez; **Onayla** ile hat kurulur (koşullar onay anında yeniden doğrulanır).
2. **Hatları gör:** Her hat haritada kendi renginde şerittir; aynı yoldan geçen hatlar yan yana kaydırılır; hedef ucunda disk.
   **Hatları gizle/göster** düğmesi hat aracında ve Filo → Hatlar'da (tercih cihazda hatırlanır).
3. **Mahalle kimliği:** Konut kartında (ve Şirket → Mahalle kimlikleri) iki puan görünür:
   - **Gastronomi** = mahalle marketlerine son ~1 oyun gününde gelen **taze gıda** (çiftlikten markete hat) / ihtiyaç.
   - **Turizm** = park (%30) + eğlence merkezine gelen **tüketim malı** / ihtiyaç (%70).
   Bir puan 60'ı geçip diğerinden 15 önde **8 oyun saati** kalınca kimlik oluşur; teslimat azalırsa kimlik aynı sürede kaybolur
   veya diğerine döner. Kart, puanın dayandığı sayıları ve neyin eksik olduğunu yazar.
4. **Dönüş yükü:** Market/eğlence merkezi hedefli hatta "Dönüşte ambalaj al" açıkken araç teslimattan sonra oradaki ambalajı
   yükler, kendi deposuna götürür; depoda birimi ₺8'e geri dönüşüme satılır. Önizleme ve hat kartı getiri, sapma, gecikme
   riski, son sonuçlar ve alınmama nedenini gösterir.

## 1 · Teslimatlarla kimlik kazanan mahalleler
| | Gastronomi | Turizm |
|---|---|---|
| Besleyen teslimat | Çiftlik → kendi marketine taze gıda (yeni ürün kullanımı: market çiftlik ürününü "taze gıda" olarak satar) | Park + eğlence merkezine düzenli tüketim malı |
| Ekonomik etki | Mahalle marketlerinde gıda talebi ×1,25, fiyat ×1,15 | Eğlence ziyaretçi sınırı ×1,4, bilet ×1,2 |
| Memnuniyet | +5 | +8 |
| Bedeli | Ambalaj ×1,5 hızlı birikir; taze gıda toptan alınır ve ayrı hat/araç ister | Eğlence merkezinin günlük gideri ve mal hattı; gıda satışına katkı yok |
| Görünüm | Konutlarda kafe masası ve şemsiye, markette çizgili tente ve sebze kasaları | Flama dizileri, hediyelik kulübesi, eğlence merkezinde bayrak |

- "En iyi" kimlik yoktur: iki puan da yüksek ve başa başsa kimlik oluşmaz; kart bunu söyler ("birini en az 15 puan öne çıkar").
- Kimlik için mahallede en az 2 oyuncu konutu gerekir. İki mahalle desteklenir (Yeni Mahalle, Nehir Mahallesi).
- Haritada mahalle etiketi ("Yeni Mahalle · Gastronomi"; oluşurken kesikli çerçeveli).
- Her kimlik ilk kez oluşunca ₺1.500 ödül (kimlik başına bir kez; kaybedilip yeniden kazanılınca verilmez; kayıtla korunur).
- Puanlar yalnızca gerçek boşaltmada (`fleet.finishAction`) yazılan teslimatlardan hesaplanır; azalan toplam (τ = 1 oyun günü).

## 2 · Harita üzerinde lojistik tasarlama
- Hat aracı (`tool.kind = 'line'`): dokunulan hücredeki bina kaynak/hedef olur; geçersiz seçimde neden yazılır ("… hat kaynağı
  olamaz", "… kaynağından ürün alamaz"); kaynağa tekrar dokunmak seçimi temizler; başka bir kaynağa dokunmak kaynağı değiştirir.
- Tahminin varsayımları önizlemede yazılı: trafik ve rampa beklemesi yok, tam yük, talep bugünkü düzeyde; araç seçilmediyse
  panelvan varsayılır ve hat araçsız bekler. Trafik modeli (v1.7) tahmine katılmaz; kesin kâr tahmini gösterilmez.
- Kaynak/hedef taşınınca hat kartına ve bildirime "güzergâh yeni konuma göre güncellendi" (yol yoksa "yol yok") düşer.

## 3 · Boş dönüşleri değerlendirme (tek tür: ambalaj)
- Ambalaj oyuncu marketinde satılan gıda (birim başına 0,25; gastronomide ×1,5) ve eğlence ziyaretçisiyle (0,15) birikir;
  en çok 40. 25'i geçerse o marketin hizmet verdiği konutlarda memnuniyet −6 ve markette koli yığını görünür.
- Karar (`backhaul.ts`), önizleme ve gerçek uygulamada aynı hesap:
  - **Miktar** = min(araç kapasitesi, ayrılmamış ambalaj); en az 2.
  - **Sapma** = hedef→depo + depo→kaynak − hedef→kaynak (kaynak kendi deponsa 0).
  - **Ek süre** = yükleme + boşaltma + sapma süresi.
  - **Gecikme riski**: hedef stoğu bir sonraki normal teslimata yetiyor ama dönüş gecikmesine yetmiyorsa **yüksek → alınmaz**
    (teslimat önceliği); pay azsa orta; bol ise düşük.
- Çift sayım koruması: ambalaj bir araca ayrılınca `packagingReserved`'de tutulur; dönüş yükü taşıyan araç başka sefere/sözleşmeye
  atanamaz (`r.vehicleBackhaul`); stok yükleme bitince bir kez düşer; gelir depoda boşaltma bitince bir kez yazılır (defter:
  "Geri dönüşüm (ambalaj)"). Yükleme sürerken bina taşınamaz.
- Yol silinirse: depoya rota yoksa dönüş yükü alınmaz (neden yazılır); araç yoldaysa "rota yok" ile güvenle bekler, yol gelince sürer.
  Hattın kaynak→hedef yolu koparsa hat durumu "yol yok" olur (araç ambalaj taşıyor olsa bile) ve bildirilir.

## Kayıt v6
- Yeni alanlar: `districts` (mahalle puanları, kimlik, aday, sayaç, verilen ödüller), binada `packaging/packagingReserved`,
  araçta `back`, hatta `backhaul/backTrips/backUnits/backIncome/backSkip`, araç durumu `collecting`.
- v5 → v6: kimlikler sıfırdan başlar (geçmiş teslimatlar geriye dönük sayılmaz), dönüş yükü kapalı, ambalaj 0. Para, stok,
  nüfus ve hatlar değişmez. Onarım: ambalaj ayrımı yalnızca yüklemesi süren araçlardan yeniden hesaplanır; tutarsız dönüş
  yükü güvenle kapatılır.

## Bulunan ve düzeltilen hatalar
- Dönüş yükü taşıyan aracın hattı, yol koptuğunda "dönüş yükü taşıyor" görünüyordu; artık "yol yok" önceliklidir.
- İlk denemede "teslimat önceliği" kuralı fazla katıydı (dönüş yükü neredeyse hiç alınmıyordu, ambalaj tavanda kalıyordu);
  ölçüme göre kural ve ambalaj oranı düzeltildi (bkz. test notları).
- Mevcut temel işlemlerde (yol, inşaat, hat, kayıt) tüm regresyon testleri bu sürümde geçti; engelleyici hata bulunmadı.

## Bilerek eklenmeyenler
- Brifin 4–12. maddeleri (döngüsel ekonomi, etkinlikler, hava kargo, dağıtım merkezleri, trafik açıklaması devamı, büyük
  projeler, danışman, deneme planı, gelişim hikâyesi) ve yeni satılık içerik: yol haritasında; menü veya düğme olarak yok.
- Üretim ve ticaret kimlikleri; iade ürün ve inşaat geri kazanımı dönüş yükleri.
- Dekoratif sivil araçlar ve yayalar trafik hesabına katılmaz (yalnızca görsel; v1.7'den beri böyle).

## Kabul koşulları ve doğrulama
| Koşul | Sonuç | Nasıl doğrulandı |
|---|---|---|
| Düzenli teslimat mahalle gelişimini gerçekten etkiliyor | ✔ | B: gerçek hatla (çiftlik → market) yarım günde puan yükselir, hat durunca düşer; E: kimlik 1–2 oyun gününde oluşur |
| Uzmanlık görsel olarak anlaşılabiliyor | ✔ (emülasyon) | E: konut/market modelleri `-Igastro`, haritada "Yeni Mahalle · Gastronomi" etiketi; ekran görüntüleri |
| Hat yalnızca dokunmatik arayüzle oluşturulabiliyor | ✔ (emülasyon) | E: İnşa → Lojistik → Dağıtım hattı → depoya ve markete **dokunma** → Onayla; ikinci hat çiftlik → market |
| Dönüş yükü stok, kapasite, süre ve ekonomiye doğru işleniyor | ✔ | B: stok yükleme bitince düşer, ayrım serbest kalır, gelir = birim × ₺8 bir kez, kapasite aşılmaz, öncelik kuralı; E: hat kartı ve defter |
| Yol silindiğinde veya hedef taşındığında sistem anlaşılır biçimde tepki veriyor | ✔ | E: yol silinince hat "yol yok" + bildirim, geri alınca kendiliğinden sürer; market taşınınca "güzergâh güncellendi / yol yok" bildirimi; B: yükleme sürerken taşıma engellenir |
| Kayıt sonrası ilerleme ve yükler korunuyor | ✔ | B: yükleme ve taşıma anında kayıt → yükle → aynı gelir ve birim; E: sayfa yeniden yüklenir, kayıt dosyası kaydedilen anla birebir |
| Para, yük ve ödüller iki kez sayılmıyor | ✔ | B: kimlik ödülü kaybedip yeniden kazanınca verilmez; dönüş geliri tek; araç iki işe atanamaz |
| Mevcut kayıtlar güvenli biçimde açılıyor | ✔ | B: v5 kaydı → v6 (para ve hatlar aynı, kimlik sıfır, dönüş yükü kapalı) |

## Test sonuçları (v1.8, son derleme)
Ortam: Linux bulut kapsayıcısı, Node 22, masaüstü Chromium (Playwright) + SwiftShader yazılım çizimi.
**Emülatör ve fiziksel cihaz testi yapılmadı**; "telefon" satırları tarayıcıda telefon emülasyonudur (844×390, dokunma).

| Test | Ortam | Sonuç |
|---|---|---|
| `tsc --noEmit` | Node | temiz |
| `npm test` (vitest; yeni `tests/paket1.test.ts` 13 test) | Node | 151/151 |
| `paket1_v18.py` (yeni: Paket 1 dokunmatik senaryo) | Tarayıcı: telefon emülasyonu | 25/25 |
| `bolum1_success.py` (market kartından harita hat aracıyla güncellendi) | Tarayıcı: telefon + masaüstü | 61/61 |
| `bolum2_success.py` | Tarayıcı: telefon + masaüstü | 62/62 |
| `mobile_stability.py` | Tarayıcı: telefon emülasyonu | 16/16 |
| `paket1_acceptance.py` | Tarayıcı | 32/32 |
| `phase1_city.py` | Tarayıcı | 26/26 |
| `touch_regression.py` | Tarayıcı: telefon emülasyonu | 26/26 |
| `rotation_scenarios.py` | Tarayıcı | 21/21 |
| Emülatör (Android/iOS), fiziksel cihaz | — | yapılmadı |

## Doğrulanamayanlar
- Gerçek telefonda dokunmatik kullanım, FPS, bellek ve pil (yalnızca emülasyon).
- Oyuncuların kimlik sistemini ve tahmin satırlarını anlayıp anlamadığı (oyuncu testi yapılmadı; plan: `PLAYTEST_PLAN.md` ek bölüm).
- Denge değerleri (eşikler, ambalaj oranı, fiyatlar) yalnızca otomatik ölçümle ayarlandı; insan oyunuyla doğrulanmadı.
