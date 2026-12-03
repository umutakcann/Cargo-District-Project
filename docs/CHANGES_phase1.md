# Aşama 1 — Şehir kurma temeli (v1.4-phase1)

Bu turda yalnızca Aşama 1 yapıldı. Liman, havalimanı, okul, hastane, itfaiye, güvenlik ve trafik
sistemleri **yok**; oyunda bunları çalışıyormuş gibi gösteren bir şey de eklenmedi.

## 0. Başlangıç değerlendirmesi (v1.3)
- `tsc`, 84 birim testi, iki e2e paketi (21 + 26 senaryo) geçiyordu.
- Yeni engelleyici hata bulunmadı. Şehir haritası 48×48 ve tamamen hazır geliyordu; oyuncunun yol,
  arazi veya bina kurma imkânı yalnızca "depo yerleştir" (anında, malzemesiz) ile sınırlıydı.

## 1. Değişiklik listesi

### Harita ve arazi
- Harita 72×72: eski 48×48 şehir ortada (+12 kaydırma), çevresinde 12×12'lik 20 satın alınabilir parsel.
- Başlangıç parseli (batı, şehir yolunun geçtiği) oyuncuya ait. Komşu parseller satın alınabilir;
  köşe parselleri %30 pahalı, bazıları seviye ister. Fiyat her alımda artar (`LAND` → `src/config/city.ts`).
- Parsele dokununca: fiyat, kullanılabilir hücre sayısı, yol bağlantısı (şehre bağlı mı), uygunluk
  (kıyı / sanayiye yakın / havalimanına uygun düz alan). Uygunluklar şimdilik **bilgi amaçlı** — ekranda
  "liman ve havalimanı sonraki aşamalarda" diye yazıyor.

### Yollar
- Yerel yol (₺40/hücre) ve ana yol (₺120/hücre, Seviye 3). Ana yolda araçlar 1,6× hızlı gider ve
  rota bulma ana yolu tercih eder (A* maliyeti = 1/hız). Bu fark simülasyonda gerçektir, yalnızca görünüm değildir.
- Çizim: Yol aracında başlangıç ve bitiş hücresine dokun → L biçimli plan (yeşil yeni, mavi yükseltme,
  kırmızı geçersiz) → **Onayla**. "Köşeyi çevir", "Yeniden seç". Onaydan sonra bitiş noktası yeni başlangıç olur.
- Silme: yalnızca oyuncunun yolları; %30 iade. Üzerinde araç olan hücre ve bir binanın girişi silinemez.
  Silmeden önce "şu binalar yol bağlantısını kaybeder" uyarısı gösterilir.
- Yolu değişen araçlar bulundukları yerden yeniden yönlenir (ışınlanma yok); rota yoksa "rota yok"
  durumunda bekler, yol bağlanınca kaldığı yerden devam eder.
- Görsel: ana yol koyu asfalt, çift sarı orta çizgi ve kenar çizgileri. Yol altındaki ağaçlar gizlenir,
  yol silinince geri gelir. Yol ağı değişince sivil trafik yeni ağa göre yeniden kurulur.

### Bina yerleştirme
- İnşa → Bina: Konut (2×2, ₺900 + 16 malzeme), Market (Seviye 2), Depo (Seviye `DEPOT.buildUnlockLevel`).
- Nişangâh altındaki hayalet; **Döndür** 90° çevirir, ayak izi ve giriş oku birlikte döner.
  Giriş oku yola bakmıyorsa, arazi senin değilse, çakışma/su/kalıcı yapı varsa veya para yetmiyorsa
  nedeni yazılır ve **Onayla** kapalıdır. Dokunma bina yerleştirmez.
- Eski "anında depo" akışı kaldırıldı; depo da artık malzemeyle inşa edilir.

### Malzemeli inşaat (5 aşama)
1. Şantiye kuruldu (bariyerler, konteyner) — para ödenir.
2. Malzeme teslimatı — şantiyede teslim edilen kadar palet görünür.
3. Temel — beton plak yükselir.
4. İskelet — kolonlar, kat kirişleri, iskele ve vinç.
5. Tamamlandı — konut/market/depo modeli, kısa patlama efekti ve bildirim.

- Malzeme kaynakları: önce kendi depoların (ücretsiz), sonra Kuzey Yapı Malzemeleri tesisi
  (birim ₺12, yüklemede ödenir). Ana depo **40 malzemeyle** başlar: ilk inşaat için döngüsel bağımlılık yok.
- Şantiye her saniye eksik malzeme için **iç sevkiyat** planlar (kaynakta stok ayrılır). Araç ataması
  oyuncudadır: şantiye kartındaki **Malzeme taşı** düğmesi boşta aracı atar.
- İç sevkiyat ödeme, ceza, XP, süre sınırı üretmez; Sözleşmeler panelinde "İç sevkiyat" etiketiyle görünür.
- Teslim edilen malzeme yalnızca araç gerçekten boşaltınca sayılır; gerekenden fazlası sayılmaz.
- İptal: araç yoldayken engellenir; değilse paranın %30'u ve teslim edilen malzemenin tamamı geri döner.
- Yıkım: yalnızca oyuncunun binaları; aktif görevi, aracı veya stoğu olan depo yıkılamaz.

### Şehir ekonomisi (küçük ve ölçülü)
- Konut 14 kişi; 16 hücre yol mesafesinde market varsa gün sonunda kişi başı ₺6 şehir geliri, yoksa yarısı.
- Erişimdeki konutlar markete ek talep getirir. Şirket panelinde Şehir bölümü (nüfus, konut, market erişimi).
- Defterde yeni kalemler: İnşaat yatırımı, Yapı malzemesi alımı, Arazi, Yol yapımı, Şehir geliri, İadeler.

### Efektler
- Boşaltmada ürün rengi kutu simgesi araçtan binaya süzülür ("+N malzeme").
- Şantiye çipi: "İnşaat N/5" + ilerleme çubuğu; bağlantısı kopan binada "Yol bağlantısı yok".
- Hareket azaltma ayarı açıksa süzülme efekti çalışmaz.

### Kısa öğretici
İnşa menüsünde "Şehir kurmayı öğren" (isteğe bağlı, atlanabilir): yol çiz → konut yerleştir → malzeme taşı
→ inşaat sürüyor → arazini genişlet. Her adım gerçek eylemle ilerler.

### Kayıt uyumluluğu
- Kayıt sürümü 3. Eski (v1/v2) kayıtlar otomatik taşınır: koordinatlar +12, malzeme tesisi eklenir,
  ana depoya +40 malzeme, başlangıç parseli verilir.
- **Taşınmadan önceki orijinal kayıt** `cd.save.premigration.v{n}` anahtarında bir kez saklanır ve oyuncuya bildirilir.
- Yollar başlangıç haritasından fark olarak kaydedilir; devam eden inşaat, ayrılmış stok ve yoldaki iç sevkiyatlar kayıtla korunur.

## 2. Test sonuçları (bu turda gerçekten çalıştırılanlar)

| Paket | Sonuç |
|---|---|
| `npm run typecheck` | hatasız |
| `npx vitest run` (birim, 9 dosya) | **101/101** geçti (v1.3: 84; yeni `tests/city.test.ts` 16 test + kayıt testleri) |
| `tests/e2e/phase1_city.py` (yeni; telefon yatay 844×390 + masaüstü 1280×720) | **26/26** |
| `tests/e2e/touch_regression.py` (inşa adımı yeni akışa güncellendi) | **26/26** |
| `tests/e2e/rotation_scenarios.py` | 21/21 (3 çalıştırmanın 1'inde S4 "araç çubuğu" adımı 800 ms bekleme yetmediği için düştü; zamanlama kararsızlığı, kodla ilgili değil) |

İstenen kritik testler (`tests/city.test.ts`):
- Aynı inşaat teslimatı iki kez sayılmaz — ✔
- Yol silmek araç kaybettirmez; rota yoksa bekler, yol gelince devam eder — ✔
- Bir yük aynı anda iki araca verilmez — ✔
- İç transfer para üretmez — ✔
- Kaydet/yükle devam eden inşaatı ve taşımayı korur — ✔
- Yıkım stok ve görevleri tutarlı bırakır — ✔ (Aşama 1'de bina **taşıma** yok; yalnızca yıkım/iptal test edildi)
- Ana yolda araç gerçekten hızlı: aynı hat, yerel yol / ana yol adım sayısı oranı > 1,4 — ✔
- Uçuş teslimatının tek ödeme alması — **test edilmedi**, havalimanı bu aşamada yok.

E2e testleri masaüstü Chromium + SwiftShader ile mobil **emülasyondur; gerçek iPhone/Android cihazda test edilmedi.**

Performans (aynı yöntem, masaüstü Chromium + SwiftShader yazılımsal GPU, 844×390, açılış kamerası; mobil ölçüm değildir):

| Profil | Çizim çağrısı v1.3 → Aşama 1 | Üçgen v1.3 → Aşama 1 |
|---|---|---|
| Düşük | 153 → 161 | 60k → 66k |
| Orta | 287 → 299 | 103k → 119k |
| Yüksek | 287 → 299 | 116k → 140k |

Üçgen artışı büyüyen haritanın (72×72) dış parsellerindeki ağaç ve tarlalardan geliyor. render() süresi
SwiftShader'da gölge çizimi yüzünden çok oynak (aynı ölçümde v1.3 için 27–35 ms, Aşama 1 için 43–49 ms;
Düşük profilde 1,6 → 2,4 ms). FPS, bellek ve pil **ölçülmedi**; gerçek cihazda ölçülmesi gerekir.

## 3. Bilinen eksikler
- Bina taşıma yok (yalnızca iptal ve yıkım). Park/ağaç yerleştirme yok.
- Yol çizimi L biçimli; serbest eğri ve köprü yok. Su üzerine yol yapılamaz.
- Trafik/kapasite modeli yok: ana yol yalnızca hız ve rota tercihidir.
- Malzeme taşıma otomatik araç ataması yok; oyuncu "Malzeme taşı" ile atar (bilinçli seçim, Aşama 2'de "otomatik lojistik" açılabilir).
- Market şehre ait bir işletme gibi sipariş verir; oyuncunun marketinden gelir payı yok.
- Ana yol Seviye 3'te açılıyor; başlangıçta yalnızca yerel yol var.
- Denge değerleri (fiyatlar, süreler, vergi) oyuncuyla ölçülmedi; tahmindir.
- Gerçek cihaz testi, FPS/bellek/pil ölçümü yapılmadı.
- `src/sim/build.ts` içindeki eski `placeDepot` yalnızca eski birim testleri için duruyor; arayüz kullanmıyor.

## 4. Sonraki aşamanın başlangıç noktası (Aşama 2 önerisi)
1. Okul ve sağlık binası — gerçek hizmet etkisiyle (yalnızca etki tasarlandıktan sonra; dekor olarak "çalışıyor" gösterilmeyecek).
2. Bina taşıma (stok ve görevleri koruyarak) ve park/ağaç yerleştirme.
3. Otomatik malzeme lojistiği (isteğe bağlı) ve depo-arası transfer kuralları.
4. Kıyı parsellerinde liman ön hazırlığı; havalimanı ve "uçuş teslimatı tek ödeme" testi o aşamada.
5. Gerçek cihazda performans ölçümü ve gerekirse dış parsellerde dekor yoğunluğunu düşürme.

Kod girişleri: `src/sim/city.ts` (kurallar), `src/config/city.ts` (denge), `src/ui/BuildUI.tsx` (araçlar),
`src/render/models.ts` (`buildHouse`, `buildMaterialsPlant`, `buildSite`), `tests/city.test.ts`, `tests/e2e/phase1_city.py`.
