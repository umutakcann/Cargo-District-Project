# Cargo District v2.0 — Durum raporu

Sürüm 2.0.0 (build 2) · kayıt biçimi v8 · 12 Ekim 2026. Ayrıntılı teknik açıklama: `docs/CHANGES_v2.0.md`.

**Özet:** Brief'in 1–15. maddeleri kodda uygulandı ve tarayıcı emülasyonunda (Chromium + SwiftShader) test edildi. Gerçek telefon/tablette, gerçek GPU'da ve kulakla (ses) doğrulama **yapılmadı**. Native (Android/iOS) derleme bu ortamda yine yapılamadı.

## 1. Uygulanan

| Brief | Ne yapıldı | Nerede |
|---|---|---|
| 1 Başlangıç | Bildirilen atmosfer düzeltmelerinin kaynakta olmadığı görüldü; bulut/hava/duraklatma/yaya/şantiye/hareketi azalt düzeltildi. Ekonomi, yollar, teslimat, mahalle kimliği, satın alınmış içerik ve kayıtlar korundu. | weather.ts, renderer.ts, ambient.ts, siteCrew.ts |
| 2 Mimari | Üç aile (Akdeniz kıyı, kanallı, modern bahçeli) × 3 kademe; siluet/yükseklik/çatı/giriş/balkon/bahçe farkı; varyasyon bina kimliğinden (kayıtla değişmez). Market vitrin/tente/kasa/teslimat girişi; depo rampa/palet/park çizgisi/tabela; hizmet simgeleri. | families.ts |
| 3 Düzen | Cep meydanları, patikalar, bank/lamba/ağaç, sanayi–konut tamponu — **yalnızca yeni oyunlar** (eski kayıt layout 1, birebir aynı). | decor.ts |
| 4 Menü | Turkuaz çerçeve; Bilgi/Yükselt/Taşı/Döndür/Kaldır; ekranda kalır, binayı kapatmaz; pasif işlem nedeni; boş alana dokununca kapanır. | ActionMenu.tsx, actions.ts |
| 5 Taşı/döndür/kaldır | Hayalet, ayak izi, giriş, yol bağlantısı; düğmeyle başlar; dokunarak yerleştirme; 90°; para yalnız onayda; onayda yeniden denetim; iptal korur; yıkım önizlemesi; aktif teslimat/araç/stok/yükseltme varsa açıklamalı engel. | city.ts, BuildingDialogs.tsx |
| 6 Yükseltme | Otomatik yükseltme → "Yükseltilebilir"; önizleme (iki model, kazanım, bedel, malzeme, etkisi) → onay → gerçek teslimat → iş süresi. İptal kuralları, eski kayıt geçiş kuralı, Bölüm 2 görevi uyarlandı. Ücretli cephe korunur. | upgrade.ts, services.ts, chapter.ts |
| 7 Şantiye | Aşamalar; işçi geliş/taşıma/montaj/ayrılış; küçükte mikser+el arabası, büyükte vinç; malzeme beklenirken bekleme; ses mesafe/ayar/duraklatmaya uyar; animasyon ekonomiyi etkilemez. | siteCrew.ts, city.siteActivity |
| 8 Yayalar | Yuvarlatılmış figürler + saç/etek/boy/yürüyüş çeşitliliği; oyuncu binaları arasında kaldırımdan rotalar; nüfusa bağlı ve sınırlı sayı; kademeli LOD. | figures.ts, ambient.ts |
| 9 Etkileşim | Araç, şantiye (çalışıyor/bekliyor), park/hizmet, market (mevcut + genişletildi); yaya kartı (yön + mahalle bilgisi, sahte ihtiyaç yok). | InfoPanel.tsx, CityLayer.tsx |
| 10 Haberler | Gerçek durum (sim) ve atmosfer (ayrı görünüm); en fazla 2/3 balon, bekleme süreleri, kamera dışı yok, inşa/pencere açıkken yok, dokununca odak. Ayarlardan kapatılabilir. | cityNews.ts, CityLayer.tsx |
| 11 Su | Deniz/kanal/göl/havuz ayrımı, yağmur halkaları, gece yansıması, düşük kalitede temel hareket. | water.ts |
| 12 Arayüz | Lacivert–turkuaz tasarım sistemi bütün ekranlarda; kırık beyaz kartlar; görev durumları simge + metinle. | styles.css, CompanyPanel.tsx |
| 13 Performans | Instancing, sınırlı sayılar, seyrek güncelleme, önbellek; motor değişmedi. | — |

## 2. Test edilen (bu sürümde, bu ortamda)

Birim testleri (Vitest): **191/191** (v2.0 için 12 yeni test: yükseltme ödeme/çift ödeme, iptal ve iade, kaydet/yükle ortasında yükseltme, v7→v8 geçişi, yıkım, haber sınırları/bekleme/simülasyon kaynağı, ücretli görünümün korunması, aile dağılımı).

Uçtan uca (Chromium + SwiftShader emülasyonu; **gerçek cihaz değil**):

| Test | Sonuç | Kapsam |
|---|---|---|
| v20_actions (yeni) | 46/46 | Telefon 844×390 ve tablet 1180×820: menü, 44 px dokunma, binayı örtmeme, pasif neden, taşı hayaleti, iptal, döndürme bedeli tek sefer, yıkım önizlemesi, aktif teslimatta engel, yükseltilebilir → önizleme → onay → gerçek araçla malzeme → **kaydet/yükle ortasında** → 2. kademe |
| v20_life (yeni) | 22/22 | Bekleyen/çalışan şantiye (sim'den), vinç dönüşü ve işçi hareketi (5 kare), duraklatmada donma, azaltılmış harekette sabitlik, ses mesafesi, bitince işçilerin ayrılması, yaya sayısı/rota/yürüme/kademeli LOD, yaya bilgisi |
| ui_v20 (yeni) | 132/132 | 4 görünüm (telefon, küçük telefon 667×375, tablet, büyük metin) × 11 ekran: taşma yok, eski sarı kalmadı, renk rolleri, görev durum etiketleri, balon türleri, inşa modunda balon gizli |
| bolum1_success | 61/61 | Bölüm 1 (dokunma + fare); yeni akışa uyarlandı |
| bolum2_success | 66/66 | Bölüm 2; yükseltme adımı oyuncu onaylı akışla (önizleme ekran görüntüsü dahil) |
| paket1_v18 | 25/25 | |
| paket1_acceptance | 32/32 | |
| phase1_city | 26/26 | |
| touch_regression | 26/26 | |
| rotation_scenarios | 21/21 | Ekran dönüşü |
| collections_v19 | 24/24 | Satın alma (test mağazası), uygula, tek bina görünümü |
| mobile_stability | 16/16 | |
| mobile_v19 | 14/14 | Arka plana gidip dönme, bağlam kaybı |

Gece, yağmur, düşük kalite ve azaltılmış hareket: `showcase_v20.py` ile ekran görüntüsü alındı (görsel inceleme; otomatik ölçüt yok).

**Testlerde kullanılan kısayollar** (raporlandığı gibi): para ve seviye verildi; Bölüm 1 tamamlanmış sayıldı; kurulum binalarının ve köprünün inşaatı anında bitirildi (`__finish`); depo stoğu ve bazı testlerde konutlara hizmet veren marketin rafı tazelendi; `ui_v20` ve `record_v20`'de yükseltme önizlemesi koşul beklemeden açıldı; önce/sonra kurulumunda konut yükseltmelerinin malzemesi anında tamamlandı; vitrin görüntülerinde konut kademeleri doğrudan atandı ve yağmur `forced` kancasıyla seçildi. **Ölçülen** şantiye ve yükseltme akışlarında (v20_actions, v20_life, bolum2) malzeme gerçek araçla taşındı.

## 3. Doğrulanamayan

- Gerçek telefon/tablette dokunma, çentik, performans: yapılmadı. **FPS ölçülmedi**; kalite sınırları tahmindir.
- İnşaat sesi: seviye hesabı test edildi, kulakla dinlenmedi.
- Android/iOS derlemesi: bu ortamda Google paket sunucusu engelli (403), iOS için Mac/Xcode yok. Windows sürümü bu turda yeniden üretilmedi.
- Hareket kaydı yazılım GPU'sunda alındı: kare hızı düşük; MP4 3 kat hızlandırılmıştır.

## 4. Eksik kalan / bilinen sınırlar

- Yayalar yol geçidini kavşakta kullanır; varış hücresinde karşı kaldırıma çizgisiz geçebilir.
- Şehir merkezi yayaları blok çevresinde dolaşır (oyuncu binalarına rota yalnız mahalle yayalarında).
- İskele üstündeki işçi platforma tırmanma animasyonu olmadan çıkar.
- Bahçeli modern aile yalnız güneydeki kıyıda olmayan arsalarda görünür (aile konumdan türetilir).
- Ana depo taşınamaz/döndürülemez (oyuncunun inşa etmediği yapı).
- Yeni mahalle düzeni yalnız yeni oyunlarda; eski şehirler değişmez.
- iPad'de arayüz ölçeği hâlâ küçük (v1.9'dan devreden).
- Önceki sürümde bildirilen 185 test sayısı bende 179'du; bu raporun sayıları bu ortamda koşulan testlerdir.
