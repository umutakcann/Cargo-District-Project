# 3.8 Tasarım — Hava oynanışı, Şoförler, Ani talep, Fotoğraf modu

Durum: **taslak (onay bekliyor)**. Sayılar ilk denge önerisidir; testlerden sonra ayarlanabilir.
Sıra: Unity eksikleri (arayüzün kalanı, yoldaki ağaçlar, gece-gündüz/yağmur, canlı şehir) → bu dört özellik.
Simülasyonu değiştiren üç özellik önce web'de (referans) yapılır, sonra Unity C# simülasyonuna taşınır ve
eşleşme testleri (golden) yeniden üretilir. Fotoğraf modu yalnız görseldir.

---

## 1. Hava oynanışa girer

Bugün hava yalnız görsel (render/weather.ts). Hava kuralı zaten tohum + oyun saatinden belirlendiği için
simülasyona taşınması kaydı değiştirmez: `weatherAt(seed, time)` → `sim/weather.ts` (saf fonksiyon).

| Durum | Etki |
|---|---|
| Yağmur (yoğunluk 0–1) | Araç hızı × (1 − 0,12 × yağmur) → tam yağmurda %12 yavaş |
| Yağmur sırasında üretilen ekspres teklif | Ödeme × (1 + 0,25 × yağmur); ekspres çıkma şansı × 1,5 |
| Sabah sisi (bulutlu dilimde 05:00–09:00, günün yarısında) | Yeni hava kargo uçuşu başlatılamaz ("Sis: uçuşlar 09:00'a kadar bekliyor"); havadaki uçuş etkilenmez |

- Oyuncuya: hava değişince bildirim ("Yağmur başladı: araçlar yavaş, ekspres işler %25 fazla ödüyor").
- Sözleşme tahminleri (süre/kâr) o anki havayı hesaba katar.
- Görsel: sis için alçak, şeffaf yer sisi katmanı (web + Unity).
- Kayıt: değişmez (hava hesaplanır, saklanmaz).

## 2. Şoförler

Her araca bir şoför: ad, yetenek, seviye.

- **Ad:** Türkçe/İngilizce ad havuzundan, araç kimliğinden türetilir (rastgele sayı üreticisini tüketmez → mevcut
  şehirlerin akışı bozulmaz).
- **Yetenek (biri):** Hızlı (+%6 hız) · Dikkatli (gecikme cezası −%30) · Tutumlu (mesafe gideri −%8).
- **Seviye 1–5:** tamamlanan teslimatla deneyim; eşikler 0 / 5 / 15 / 35 / 70. Etki seviyeyle büyür:
  temel × (1 + 0,25 × (seviye − 1)) → 5. seviyede iki katı (Hızlı %12).
- **Arayüz:** Filo kartında şoför adı, yetenek rozeti, seviye çubuğu; seviye atlayınca bildirim.
- **Kayıt:** sürüm 12 → 13. Eski kayıtlardaki araçlara şoför aynı kuralla eklenir (deneyim 0).

## 3. Ani talep (festival / maç / fuar)

Şehirde kısa süreli, yüksek ödüllü işler.

- Seviye 2'den itibaren, ortalama 2 oyun gününde bir (tohum + gün ile belirlenir; rastgele sayı üreticisini tüketmez).
- Hedef: market, AVM veya otel; ürün hedefin tükettiği ürün.
- Miktar 30–60 birim, teslim süresi 3 oyun saati, ödeme normal fiyatın × 2,2, ceza normalin × 0,5.
- Yeni sözleşme türü `rush` ("Ani talep" rozeti); Açık sekmesinde en üstte. 1 oyun saati içinde kabul edilmezse kalkar.
- Şehir haberinde balon ("Liman AVM'de festival! Acil 40 birim içecek") + bildirim.
- Kayıt: yeni tür mevcut sözleşme listesinde durur; sürüm 13 ile birlikte gelir.

## 4. Fotoğraf modu

- Kamera düğmelerine "fotoğraf" düğmesi. Açılınca arayüz gizlenir.
- Serbest eğim (25°–75°), geniş yakınlık (3–40), serbest dönüş; oyun durmaz (istenirse duraklatılır).
- Deklanşör: ekran görüntüsü kaydedilir (web: indir / telefonda paylaş; Unity: uygulama klasörüne PNG).
- Dokununca veya "Kapat" ile çıkılır. Simülasyonu ve kaydı etkilemez.

---

## Riskler

- Denge: yağmurda %12 yavaşlık teslim sürelerini uzatır; ekspres primi bunu dengeler. Testte ortalama günlük kâr
  farkı ölçülecek (hedef: ±%5).
- Unity eşleşme testleri (golden) yeniden üretilecek; eski golden'lar ayrı klasörde saklanır.
- Kayıt sürümü 13: eski kayıt açma testi eklenir (12 → 13 göçü).
