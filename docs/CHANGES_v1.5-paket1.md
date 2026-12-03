# v1.5 — Paket 1: Şehir Kurma Temeli

Önceki sürüm (v1.4-phase1) bu paketin büyük kısmını içeriyordu; bu turda aynı sistemler yeniden yazılmadı,
kabul senaryosunu engelleyen sorunlar bulunup düzeltildi. 50 özelliğin durumu: `docs/FEATURE_STATUS.md`.

## "Hâlâ yol ekleyemiyorum" sorununun bulunan nedenleri ve düzeltmeleri
1. **Şehir içinde yol çizilemiyordu.** Kamera ana deponun olduğu şehir merkezinde açılıyor, ama yol yalnızca
   satın alınan parsellerde çizilebiliyordu; şehirdeki her denemede plan kırmızı ve "Bu arazi senin değil" çıkıyordu.
   → Şehir merkezindeki boş hücrelere artık yol çizilebilir. Şehirde bina yalnızca boş arsalara kurulur (neden yazılı).
2. **Telefonda yatay ekranda inşa çubuğu haritanın yarısını kapatıyordu**; bitiş noktasına dokunmak çoğu zaman
   çubuğa denk geliyordu. → Kısa ekranlarda tek satırlı, simge düğmeli çubuk (Onayla yazılı kalır).
3. **Öğretici kartı inşa menüsünü kapatıyordu** (yanlış CSS önceliği). → İnşa modunda öğretici, menünün içinde
   ince bir şerit olarak görünür; dışarıda üstte küçük kart.
4. **Arazi kartındaki "Kapat" kartı kapatmıyordu.** → Düzeltildi.
5. Oyuncu nerede inşa edebileceğini göremiyordu. → Tüm inşa araçlarında sahip olunan arazi yeşil çerçeveyle
   gösterilir; "Arazime git" düğmesi kamerayı oraya götürür; yol aracında kısa açıklama.

## Diğer değişiklikler
- Market Seviye 1'de açık (kabul senaryosu yeni oyunda market ister). Tamamlanan markete hemen açılış siparişi gelir.
- Şehir kurma öğreticisi kabul akışına göre: yol → arazi → bina → malzeme → bitiş. İnşa aracına ilk girişte
  kendiliğinden açılır; menüden "Öğreticiyi yeniden başlat". Öğretici sürerken geçiş reklamı gösterilmez.
- Art arda teslimat bildirimleri tek bildirimde birleşir ("3 teslimat tamamlandı · ₺…").
- Simge düğmelerine erişilebilir ad (ekran okuyucu ve fare ipucu).
- Ölçüm olayı: `first_road_built` (yalnızca yerel analitik servisine; dışarı veri gönderilmiyor).

## Test sonuçları (bu turda çalıştırıldı)
| Paket | Sonuç |
|---|---|
| typecheck | hatasız |
| birim testler (vitest) | **103/103** (yeni: şehir içi yol, market açılış siparişi) |
| `tests/e2e/paket1_acceptance.py` — kabul senaryosu, telefon dokunma 844×390 + masaüstü fare 1280×720 | **32/32** |
| `tests/e2e/phase1_city.py` | 26/26 |
| `tests/e2e/touch_regression.py` | 26/26 |
| `tests/e2e/rotation_scenarios.py` | 21/21 |

Kabul senaryosu adımları (ikisi de dokunma ve fare ile ayrı): yeni oyun → İnşa → iki noktayla yol (maliyet yalnızca
onayda düşer) → komşu arazi satın al → yeni araziye yol → marketi döndürüp yola bağla → Malzeme taşı →
kamyon oyuncunun yolundan gidip boşaltır → 24/24 malzeme, fazlası sayılmaz → market tamamlanır, açılış siparişi gelir →
kaydet, sayfayı yenile, Devam et → yol, arazi, bina konumları, stoklar ve para birebir aynı.

Gerçek cihaz testi yapılmadı; testler masaüstü Chromium + SwiftShader ile mobil emülasyondur. FPS, bellek, pil ölçülmedi.

## Bilinen eksikler / hatalar
- Yol parçasını seçip "yükselt" menüsü yok; yükseltme ana yolu üzerine çizerek (Seviye 3).
- Ayrı kavşak/köşe modeli yok (yaya geçidi ve çizgi kesintisiyle gösteriliyor).
- Bina taşıma, geri alma, dekor yerleştirme, mahalle planlama yok (sonraki paketler).
- Kısa yatay ekranda inşa çubuğunda öğretici şeridi gizlenir (menüde görünür); araç kendi durum satırıyla yönlendirir.
- `rotation_scenarios.py` S4 adımı yavaş test ortamında ara sıra zamanlama yüzünden düşebiliyor (bu turda geçti).

## Sonraki paket: Şehir hizmetleri ve ekonomi
Okul, sağlık, polis, itfaiye (gerçek etkiyle), istihdam, nüfus değişimi ve nedenleri, elektrik/su (ortak altyapı),
bütçe eğilimi; ayrıca 6 (taşıma), 7 (geri alma), 8 (mahalle), 9 (dekor).
