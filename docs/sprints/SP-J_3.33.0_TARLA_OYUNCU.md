# SP-J · 3.33.0 (build 43) · Tarlaları oyuncu kurar
04.12.2026

## Kullanıcı isteği
"Artık oyuncu tarlaları kendisi yapacak; sen sadece haritaya 1 tane örnek tarla koy." Referans: 5 traktör tipi, mısır/ayçiçeği/zeytin/buğday için 4 evre (filizlenme, büyüme, olgunlaşma, hasat hazırlığı).

## Yapılanlar
- **SYS-FIELD-333** `src/sim/fields.ts`: 3×3 oyuncu tarlası; isteğe bağlı `state.fields` (kayıt sürümü 15 kalır, `sanitizeFields`).
  - Ürünler (oyun içi para; gerçek fiyat değil): buğday $300 / tohum $40 / 24 birim · mısır $420 / $60 / 36 · ayçiçeği $480 / $60 / 32 (sv 2) · zeytinlik $1200 / tohum yok / 40 (sv 2, çok yıllık).
  - Döngü: 4 evre → traktör 18 sn biçer → ham gıda en yakın yolla bağlı depoya taşınır (12 sn + yol karesi × 0,6) → yeniden ekim (tohum gideri). Zeytin olgunlaşmadan devam eder.
  - Depoda yer kadar taşınır (en az 10 birim yer yoksa "depo dolu" diye bekler). Yolda olan hasat iki kez yazılmaz; kayıttan sonra da.
  - Kural: yalnız sahip olunan arazi, çakışma yok, para, seviye. Tarla karelerine yol/bina konamaz (`r.onField`). Yola değmeyen tarla büyür ama hasat "yola değmeli" diye bekler (önizlemede uyarı).
- **Harita**: yeni kuruluş şehirlerinde (`fields333` bayrağı) harita üretiminin tarlaları ve kır çitleri çizilmez, ağaçlar kalır. Tek örnek buğday tarlası (olgunlaşma evresinde) bölge yoluna bitişik, başlangıç arazisinin dışında. Örnek tarla gerçek hasat verir. **Eski şehirler değişmedi.**
- **Çizim** `src/render/fieldsView.ts`: ürün × evre (instanced), zeytinlikte ağ/kasa, biçilen hücrede anız + balya/koçan. Tek **genel traktör** (turuncu-kırmızı, marka görünümü yok) üç geçişte biçer.
- **Arayüz** İnşa › Tarım (`FieldBar`): ürün seç → köşeye dokun (yeşil/kırmızı 3×3 önizleme) → "Ek". Tarlaya dokununca kart: evre, kalan süre / traktör % / yolda / bekleme nedeni, hasat sayısı, kaldır (iade yok). Tarla aracındayken bölüm görevi balonu kartı örtmez.
- **Artie** haberi `news.fields` (kuruluş + öğretici bitince bir kez); "Göster" örnek tarlayı açar.

## Kanıt (tarayıcıda gözlendi; `tools/kanit/fields_ui.cjs`, `fields_play.cjs`)
`docs/kanit/3.33.0/`: örnek tarla, 4 ürün × 4 evre, traktör, haber, kart, 667×375 ve 390×844 önizleme/ekim/traktör. Konsol hatası 0. Tarla çubuğunda 44 px altı düğme yok.
Test kısayolları (açıkça): evre görüntüleri `plantedAt` fikstürüyle; zaman `sim.step` ile ileri alındı; traktör görüntüsü öncesi depo stoğu boşaltıldı (satış yerine); öğretici bayrağı kapatıldı.

## Test
typecheck temiz · vitest 68 dosya / 470 test geçti. Yeni `tests/fields333.test.ts` (9): örnek tarla (3 tohum), eski şehir, kurallar, tam döngü + ara kayıt tek ödeme, zeytin, depo dolu bekleme, onarım. `narrator331` haber sırası güncellendi.

## Devir kaydı
- Durum: kodda var · emülasyonda test edildi (vitest) · tarayıcıda gözlendi. Cihazda doğrulanmadı.
- Traktör: 5 tipli referanstan yalnız bir genel model yapıldı; diğer tipler (paletli, bahçe, römorklu vb.) sonraki adım. Marka renkleri/logoları kullanılmadı.
- Denge (fiyat/verim) ilk değerler; oynanışla ayarlanmalı. Ham gıdanın depodan çıkışı mevcut sözleşme/satış akışıyla.
- Açık: kuruluş paketi depoyu 40/60 doldurduğundan örnek tarlanın ilk hasadı 20 birim taşır; sonra depo dolu kalabilir (oyuncu sevk etmeli).
