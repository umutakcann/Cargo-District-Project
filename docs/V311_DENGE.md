# 3.11 Denge: kararlar önemli olsun, ilerleme sindirilebilsin

Bu sürüm, değerlendirmede bulunan iki soruna yönelik:

1. **Kararların önemi yoktu.** Düşünmeden her teklifi kabul eden oyuncu, düşünerek oynayan kadar kazanıyordu. Hiçbir iş zarar ettirmiyordu, iş kaçırmanın bedeli yoktu.
2. **İlerleme çok hızlıydı.** Seviye 6'ya 12 dakikada, seviye 10'a yaklaşık 50 dakikada çıkılıyordu.

## Sırayla uygulanan roller

Tasarımcı → Geliştirici → Test.

## Ne değişti (`src/config/balance.ts`, `src/sim/contracts.ts`)

**Pazarlık ve itibar**
- **Müşteri pazarlığı:** Teklif fiyatı aynı rota için ±%30 oynar. Artık iyi ve kötü teklif ayrışıyor.
- **İtibar fiyatı etkiler:** İtibar 0'da fiyat ×0,75, 50'de ×1, 100'de ×1,25. İtibar 30'un altına düşerse yeni teklif iki kat seyrek gelir.
- **İtibar oynaklığı:** Kazanım 4 → 2, kayıp 7 → 12. Kaçan iş itibarı ciddi düşürür.

**Fiyat, süre ve ceza**
- **Kâr marjı:** Birim-hücre ücreti 0,6 → 0,42, sabit birim ücreti 4 → 3.
- **Süreler sıkılaştı:** Normal işte süre katsayısı 1,9 → 1,5, ekspreste 1,25 → 1,05, toplu işte 2,2 → 1,8. Ek pay 2 saatten 1 saate, asgari süre 6 saatten 4 saate indi.
- **Cezalar arttı:** Normal işte %35 → %60, ekspreste %50 → %85, toplu işte %30 → %50.

**Araç ve depo giderleri**

| Gider | Eski | Yeni |
|---|---|---|
| Minibüs günlük | 60 | 150 |
| Orta kamyon günlük | 120 | 280 |
| Tır günlük | 220 | 500 |
| Depo günlük | 120 | 200 |
| Minibüs hücre başı | 0,6 | 0,6 (değişmedi) |
| Orta kamyon hücre başı | 1,1 | 1,8 |
| Tır hücre başı | 1,9 | 3,4 |

Bu giderlerle az yükü uzak yola tırla taşımak zarar ettiriyor. Arayüz bu zararı zaten kırmızı gösteriyordu; artık gerçekten oluşuyor.

**Seviye ve öneri**
- **Seviye eğrisi yaklaşık 3,5 kat yavaş:** Eski eğri 0, 100, 260, …, 4600 idi; yeni eğri 0, 300, 850, 1650, 2800, 4400, 6500, 9100, 12300, 16000.
- **Araç önerisi:** Oyunun önerdiği araç, önce rampa beklemesi olsa bile %10 payla yetişenler arasından en kârlısı. Böyle bir araç yoksa, en azından yetişen araç önerilir. Öneriye güvenen oyuncu sıkılaşan süreler yüzünden işi kaçırmaz.

## Eski kayıtlar

Seviye eğrisi değiştiği için eski kayıtlarda kazanılmış seviye geri alınmaz. XP, o seviyenin başlangıcına çekilir (`save.ts`). İlerleme çubuğu artık eksiye düşmez; hesap 0–1 arasında sınırlanır (`sim.ts`).

## Bilerek yapılmayan

İlk denemede minibüsün hücre başı gideri de artırılmıştı (0,6 → 1,6). Bu, dağıtım hatlarını da zarara soktu. Sadece şehir kurup hatla para kazanan oyuncu köprüyü yapamadı ve 1. bölüm bitmez oldu. Mevcut test (`chapter.test.ts`, "yalnızca şehir ve hat geliri") bunu yakaladı. Minibüs gideri eski değerine döndü; günlük giderler de ılımlı tutuldu.

Sözleşmesiz yol yine bitiyor: köprü 16,6. dakikada açılıyor, önceki sürede, ama kasa daha dar (₺486, önceden ₺746).

## Ölçüm (saf simülasyon botu, 6 oyun günü ≈ 72 dakika, 1× hız)

| Oyuncu | 6. gün nakit | Seviye | Kaçan iş | En düşük itibar |
|---|---|---|---|---|
| Dikkatli (önce) | ≈95.000 (5. gün) | 10 | 0 | 100 |
| Dikkatsiz (önce) | ≈93.500 (5. gün) | 10 | 6 | 100 |
| Dikkatli (sonra) | 91.168 | 7 | 0 | 90 |
| Dikkatsiz (sonra) | 33.724 | 5 | 26 | 0 |
| Pasif (sonra) | 5.000 (günde −500) | 1 | 0 | 50 |

Seviyeye ulaşma dakikaları, dikkatli oyuncu için:

| Seviye | Önce (dk) | Sonra (dk) |
|---|---|---|
| 2 | — | 4 |
| 3 | — | 10 |
| 5 | — | 24 |
| 6 | 12 | 36 |
| 7 | — | 56 |
| 10 | ≈50 | 6 günde yok |

"Önce" satırları değerlendirmedeki ölçümden. Orada yalnız seviye 6 ve 10'un zamanı not edilmişti.

## Hâlâ çözülmeyen (sıradaki iş: "parayı şehre bağla")

- **Para birikiyor:** Dikkatli oyuncu 6. günde yine ~91 bin nakitle duruyor ve harcayacak yeri yok. Araç sayısı depo kapasitesinde (6) takılıyor.
- **İşler fazla erken bitiyor:** Dikkatli oyuncunun işlerinin %95'i erken bitiyor. Bunun nedeni süre hesabının orta kamyon hızına göre yapılması; minibüs daha hızlı. Erken teslim ödülü (%15) neredeyse her işte alınıyor.
- **Zarar ettiren teklif yok:** Minibüsle taşınınca hiçbir teklif zarar ettirmiyor. Risk; yanlış araç, süre ve itibardan geliyor.

## Testler (çalıştırılan)

**Birim testleri (Vitest): 367/367.**

Yeni test dosyası `tests/balance311.test.ts` (9 test; biri eski kayıt geçişi). Ölçüm botu `tests/helpers/balanceBot.ts`. Testler şunları kontrol ediyor:
- Dikkatsiz oyuncu, dikkatli oyuncunun %70'inden az kazanır.
- Dikkatsiz oyuncu ≥5 iş kaçırır ve itibarı 40'ın altına düşer; dikkatli oyuncu en çok 2 iş kaçırır.
- Pasif oyuncu her gün para kaybeder ama 4 günde batmaz.
- Tırla az yük uzak yolda zarar eder, minibüsle kâr eder.
- İlk 12 dakikada en çok seviye 4.
- Seviye 5'e 20 dakikadan, seviye 7'ye 45 dakikadan önce çıkılmaz.

Güncellenen test: `economy36` artık depo gideri olarak sabit 120 yerine ayar dosyasındaki değeri kullanıyor.

**E2E (Chromium + SwiftShader; gerçek cihaz testi değildir):**

| Test | Sonuç |
|---|---|
| economy_v36 | 38/38 |
| bolum1_success | 63/63 |
| v20_actions | 46/46 |
| v311_overlap | 28/28 |

**Test kısayolları (İŞARETLİ):** Bot oyunun kendi simülasyonunu kullanır ama arayüzü kullanmaz. Her 10 oyun dakikasında bir karar verir, yani bir insandan daha sık bakar. Dikkatli bot, arayüzün gösterdiği kâr ve süre tahminine bakar.

## Durum

| Konu | Kodda var | Emülasyonda test edildi | Cihazda doğrulandı |
|---|---|---|---|
| Denge | ✔ | ✔ (simülasyon + e2e) | ✘ |
| Gerçek oyuncu hissi | — | ✘ | ✘ |

## DEVİR_KAYDI #12

Sonraki iş:
1. **Parayı şehre bağla:** Teklif sayısı nüfusla artsın; birikmiş para depo, yol ve mahalle büyütmeye gitsin.
2. **Erken teslim payı:** Süre hesabı, gönderilecek aracın hızına göre yapılsın.
3. **Gerçek oyuncu testi:** 3–5 kişiye telefonda oynatmak.


---

# 3.11b Parayı şehre bağla + erken teslim (09.11.2026)

Sırayla uygulanan roller: Tasarımcı → Geliştirici → Test.

## Sorun (ölçüldü)

Şehir kuran oyuncu, hiç inşaat yapmayana göre fakir kalıyordu. 6. günde şehir kuran 5–48 bin lirada, kurmayan 91 bin lirada duruyordu.

Sebep: konut kurmak sadece para yakıyordu.
- Bir konut 900 TL tutuyor, günde en çok 168 TL vergi getiriyordu.
- Araçlar inşaat malzemesi taşımaya bağlanıyordu.
- İş teklifleri şehirden bağımsızdı.

## Ne değişti

**Teklif akışı nüfusa bağlı** (`balance.ts` içindeki `CITY_DEMAND` ve `contracts.ts` içindeki `offerFlow`):

| | Nüfus 0 | Her 30 nüfusta | Nüfus ≈290 ve üstü |
|---|---|---|---|
| Açık teklif sınırı | 2 | +1 | 10 (en çok) |
| Yeni teklif aralığı | 60 sn (2 oyun saati) | kısalır | 14 sn (en kısa) |

- **Konut vergisi:** Kişi başı günlük 12 → 20 TL. Konut 3–5 günde kendini öder.
- **Arayüz:** Teklifler sekmesinin en üstünde bir satır var: "Nüfus 95: en çok 5 açık teklif, yaklaşık 1 sa 30 dk arayla yeni teklif · nüfus 120 olunca bir teklif daha".
- **Erken teslim:** Ölçü artık sürenin yarısı değil, işin **par süresi**: en hızlı aracın (minibüs) beklemeden yapacağı ideal süre. Bu süreden hızlı biten iş erken sayılır ve %15 ödül alır; sınırın en çoğu yine sürenin yarısıdır.
  - İş kartında "Erken teslim (+%15)" süresi görünüyor.
  - Eski kayıtlarda par süresi olmayan işler için sürenin %40'ı kullanılıyor.
  - Eski kuralda, kısa işlerde 4 saatlik asgari süre yüzünden her teslimat erken sayılıyordu.

## Ölçüm (denge botu, yatırımlar hariç günlük işletme geliri)

| Rastgele oyun | Şehir yok, 6–8. gün | Şehir kuruyor, 6–8. gün | Nüfus |
|---|---|---|---|
| 1 | 11.164 | 21.539 | 343 |
| 2 | 8.650 | 16.515 | 329 |
| 3 | 11.661 | 21.720 | 368 |

Bu ölçüm erken teslim değişikliğinden önce alındı. O değişiklik ödül sayısını azalttığı için iki gelir de biraz düşmüş olabilir.

**Şehrin getirisi geç geliyor.** Şehir kuran botun kasası yaklaşık 12. güne kadar kurmayanın altında kalıyor, çünkü parasını konuta ve depoya yatırıyor. Ondan sonra günlük gelir yaklaşık 1,5–1,9 kat.

**Karar karşılaştırması** (iki oyuncu da şehir kurar, 2–4. gün işletme geliri):

| Rastgele oyun | Dikkatsiz | Dikkatli | Dikkatsizin kaçırdığı iş |
|---|---|---|---|
| 1 | 5.328 | 13.214 | 9 |
| 2 | 4.098 | 17.872 | 9 |
| 3 | 4.986 | 15.018 | 6 |

**Erken teslim oranı** (dikkatli + şehir kuran bot): %60–73. Eski kuralda %90'ın üstündeydi.

## Testler (çalıştırılan)

**Birim testleri (Vitest): 370/370.** `balance311.test.ts` yeni testler içeriyor:
- Şehir kuran oyuncunun 6–8. gün işletme geliri, kurmayandan %30 fazla.
- Nüfus teklif akışını büyütür ve üst sınırda durur.
- Erken teslim oranı %15 ile %80 arasında.

Değişen testler:
- Dikkatsiz/dikkatli karşılaştırması artık iki oyuncunun da şehir kurduğu oyunda, işletme geliriyle yapılıyor. Eşik: dikkatsiz, dikkatlinin %75'inden az kazanır.
- `v17` vergi testi, değeri ayar dosyasından okuyor.

**Ölçüm botu** (`tests/helpers/balanceBot.ts`) yeni bir oyuncu tipi kazandı: `builder` (kurucu). Bu bot kasada fazla para varsa konut kuruyor, şantiyelere malzeme taşıyor ve depoyu büyütüyor.

**E2E** (Chromium + SwiftShader, 844×390; gerçek cihaz değildir):

| Test | Sonuç |
|---|---|
| `v311_city` (yeni) | 14/14 |
| `economy_v36` | 38/38 |
| `bolum1_success` | 63/63 |
| `v311_overlap` | 28/28 |

`v311_overlap` testinde değişiklik: şehirsiz başlangıçta teklif az olduğu için, uzak görünümde "haritada yazı var" ön şartı 2'den 1'e indi.

**Test kısayolları (İŞARETLİ):**
- `v311_city`: nüfus sayımı test için 95'e sabitlenir; rehber kapatılır.
- Ölçüm botu her 10 oyun dakikasında bir karar verir; ilk bulduğu boş yere konut kurar, market kurmaz.

## Bölüm 1 hızı (`chapter.test` "tempo" ölçümü)

İki yol da bitiyor ve süreler değişmedi:
- **Sözleşmeli yol:** Köprü 11,2. dakikada açılıyor.
- **Sözleşmesiz yol:** Köprü 16,6. dakikada açılıyor, kasada ₺517 kalıyor.

## Unity

Bu değişiklikler web/telefon sürümünde. Unity'ye taşınmadı.

Unity'deki metin listesinin (Dil) dört yeni anahtarı da alması gerekiyor:
- `contracts.cityFlow`
- `contracts.cityNext`
- `contracts.cityMax`
- `contracts.earlyTarget`

## DEVİR_KAYDI #13

Commitler:
- 9a43548 — şehir teklif akışı
- 11b1ab5 — erken teslim (par süresi + iş kartı)
- 210747a — e2e ve belgeler

Sonraki adımlar:
- Gerçek telefonda deneme ve Android derlemesi (yayın eşiği 2).
- Play Console kişisel hesabı açılınca kapalı test hazırlığı.
- Unity'ye aynı denge ayarlarını taşımak.
