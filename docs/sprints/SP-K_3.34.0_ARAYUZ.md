# SP-K · 3.34.0 (build 44) · Arayüz: benzer oyunlardan dersler + ilk düzen sprinti
07.12.2026

## İstek
"Arayüzü daha iyi hale getirelim; benzer oyunların arayüzlerinden fikir ve mekanik örnek alalım."
Kural: desenleri alırız, hiçbir oyunun görünümünü, ikonunu, adını ya da düzenini birebir kopyalamayız.

## Türden çıkan desenler (kaynak: incelemeler, geliştirici yazıları ve genel bilgi; kopya değil)
| Desen | Nerede görülür | Bizdeki karşılığı |
|---|---|---|
| Az ve sembolik HUD; ekranın çoğu dünya | Mini Motorways / Mini Metro | Üst çubuk sadeleşti, dar ekranda tek hız düğmesi |
| Kalıcı alt inşa çubuğu; büyük alt panel yerine ince bar | Şehir kurma oyunları geneli (bkz. "bottom heavy" dersi) | Dikeyde inşa çubuğu iki satır, metin tam genişlik |
| Haber / olay günlüğü; anlık balonlar az, geçmiş tek yerde | Ulaşım ve tycoon oyunları | **Bildirim kutusu** (üst çubuk, okunmamış sayacı) |
| Yapıya dokun → yanında bağlamsal eylemler | Çiftlik ve kasaba oyunları | Var (eylem halkası); bir sonraki sprintte sadeleşecek |
| Tek seferde tek rehber; zorunlu olmayan öğretici | Çiftlik oyunları (zorunlu görev yok) | Artie balonu dikeyde tam genişlik, bildirimlerle çakışmaz |
| Önemli eylem satırın sonunda, tek dokunuş | Hat yönetimi eleştirileri | Sonraki sprint: sözleşme/araç kartlarında birincil eylem sağda sabit |
| Büyük ve yakın hedefler (Fitts) | Mobil UI rehberleri | Tüm görünen düğmeler ≥ 44 px (ölçüldü) |

## Denetim (3.33.0, tarayıcıda gözlendi; `tools/kanit/ui_tour.cjs`)
1. Dikey üst çubukta saat ile oynat düğmesi üst üste; "Nakit" düğmesi 41 px.
2. Dikey depo yerleştirme kartı: açıklama tek kelimelik sütuna sıkışıyordu.
3. Dikey operasyon ekranı: üstte boş mavi blok. Neden: kaydırılan dış panel kabuğu WebGL üstünde yanlış konumda boyanıyordu (Chromium katman birleştirme; cihazda da olabilir).
4. Artie balonu dikeyde 150–200 px'e sıkışıyor (vw sınırı), bildirim balonları onun altında kalıyordu.
5. Bildirimler üst üste 3 tane birikiyor ve kaybolunca geri bakılamıyordu.

## Yapılanlar
- Üst çubuk: ≤560 px genişlikte 1×/2×/4× yerine tek döngülü hız düğmesi; bilgi grupları sıkışmıyor.
- **Bildirim kutusu**: son 30 bildirim (oyun saatiyle), okunmamış sayacı, varsa eylem düğmesi. Oturumluk; kayıt şeması değişmedi. Ekranda dikeyde en çok 1, yatayda 2 balon.
- Dikeyde tüm inşa çubukları iki satır: bilgi tam genişlik, düğmeler altta eşit.
- Operasyon paneli: kaydırma iç kutuya taşındı (mavi blok gitti); dikeyde kamera depoyu kadraja sığdırır.
- Artie (rehber + haber) dikeyde ekran genişliğinde; dikeyde rehber açıkken bildirim balonu gizlenir (kutuda kalır).
- Tarla aracında bölüm görevi balonu tarla kartını örtmez (3.33'ten).

## Kanıt
`docs/kanit/3.34.0/oncesi_sonrasi_dikey.png` (önce 3.33.0 / sonra 3.34.0), bildirim kutusu (yatay/dikey), ana ekran.
896×414 ve 390×844: konsol hatası 0, 44 px altı görünür düğme yok. Test kısayolu: tur sırasında zaman `sim.step` ile ileri alındı; son karede öğretici kapatıldı.

## Test
typecheck temiz · vitest 68 dosya / 470 test geçti (arayüz değişikliği; yeni birim testi yok, tarayıcı betiği ile doğrulandı).

## Sonraki arayüz sprintleri (öneri)
- **UI-2 · Seçim ve eylemler**: yapıya dokununca tek satır bağlamsal kart (ad, durum, 2–3 birincil eylem); "Bilgi / Taşı / Döndür / Kaldır" ikincil menüye.
- **UI-3 · Sözleşme ve filo kartları**: birincil eylem sağda sabit, kart başına tek kâr satırı, filtre çipleri (ürün, mesafe, kâr).
- **UI-4 · Üretim zinciri katmanı**: bir ürüne dokununca haritada kaynak → depo → alıcı akışı renkli çizgilerle (hat görünümü tek hatta odaklanabilir).
- **UI-5 · Kamera düğmeleri**: dört yuvarlak düğme → bir "pusula" düğmesi (dokun: kuzeye dön, basılı tut: döndür); dikeyde alt panel açıkken gizlenir.
- **UI-6 · Şirket paneli**: düz metin yerine 3 sayı kartı (nakit akışı, teslimat, mahalle) + "sıradaki adım".

## Devir kaydı
Durum: kodda var · tarayıcıda gözlendi · cihazda doğrulanmadı. Mavi blok hatası SwiftShader'da görüldü; gerçek cihazda olup olmadığı bilinmiyor, düzeltme her iki durumda zararsız.
