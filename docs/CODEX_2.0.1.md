# Cargo District 2.0.1 — ilk doğrudan geliştirme teslimi

14 Ekim 2026 · build 3 · mevcut kayıt biçimi korunmuştur.

## Uygulanan değişiklikler

- Başarı/ödül kartı görünürken bina işlem menüsü gizlenir, arka plan HUD'u inert olur ve harita işlem çağrıları engellenir. Kapatıldığında seçim korunur. Kartlar diğer pencerelerin arkasında sırada bekler.
- Bildirimler engelleyici pencere açıkken gizlenir. Küçük yatay ekranlarda bildirim alanı daraltılmıştır. Tam bildirim kuyruğu yeniden tasarlanmadı.
- `package-lock.json` ve bağımlılık değişiklikleri bütün 14 e2e paketini seçer. Manifest karşılaştırması JSON alanlarına dayanır; etiket, yerel dosya, alias ve silme durumları kapsanır.
- Git geçmişi olmayan ZIP'te planlayıcı açık hata verir; ilk commit oluşturmanın eski farkı doğrulamadığı açıklanır.
- Modern konutların yan/arka cephelerine cam, çerçeve, güneşlik ve kat sınırı eklendi. Ağaç taçlarının geometrisi yumuşatıldı.
- Park göleti düzensiz kıyı, küçük kayalar ve merkezden kıyıya renk geçişi aldı. Kanal dokusunda kıyı/orta renk ayrımı ve daha ölçülü akış çizgileri eklendi.
- Statik model birleştiricisinin renk özniteliklerini silmesi nedeniyle oluşan siyah gölet düzeltildi.

## Doğrulama

- `npm run typecheck`: başarılı.
- `npm test`: 194/194 geçti.
- `npm run test:planner`: 8/8 geçti.
- `npm run build:single`: başarılı.
- Ajan dosya denetimi: 9 rol; sürüm denetimi: 2.0.1 (3), başarılı.
- Arayüz tarayıcı testi: 25/25 geçti; 844×390, 667×375 ve 1180×820. Kart katmanı, menü gizleme, arka plan engelleme, seçim koruma ve gerçek dokunma akışı.
- Görsel kontrol: üç konut kademesi, market ve park içeren kurulum; iki kamera yönü. Chromium + SwiftShader; fiziksel cihaz değildir.
- Son renk özniteliği düzeltmesinden sonra tür kontrolü, 194 birim testi, 8 planlayıcı testi ve HTML derlemesi yeniden çalıştırıldı. Arayüzdeki 25 kontrol önceki aşamada çalıştırıldı; son değişiklik yalnız model birleştiricideydi.

## Sınırlar ve kalan işler

Bu bir mağaza yayını veya bitmiş görsel yenileme değildir. Konseptlerdeki mahalle yoğunluğu, bütün mimari ailelerin ayrıntı seviyesi, doğal deniz kıyısı, gelişmiş yayalar ve gerçek şantiye güzergâhları bu teslimde tamamlanmadı. Ek ücretli ürün eklenmedi.

Fiziksel telefon, Windows, Android/iOS derlemesi, satın alma, gerçek reklam ve tüm eski e2e paketleri bu çalışmada çalıştırılmadı. FPS/pil/ısınma iddiası yoktur. Kayıt biçimi ve simülasyon ekonomisi değiştirilmedi; yeni uçtan uca eski-kayıt testi yapılmadı.

HTML tarayıcı demosudur; reklam ve mağaza test servisleri kullanır. Bilgisayarda tarayıcıyla açılabilir. iOS dosya önizlemesi oyunu çalıştırmayabilir; native uygulama veya barındırılan web sürümü ayrı teslim gerektirir.

## Test kısayolları

Arayüz testinde oyun duraklatılır, öğreticiler kapatılır ve ödül kartı test amacıyla oluşturulur. Görsel kurulumda para/seviye verilir, inşaatlar anında bitirilir ve bina kademeleri atanır. Bu kurulumlar gerçek oyuncu ilerlemesi veya ekonomi testi değildir.

## Devir kaydı

| Alan | Kayıt |
|---|---|
| İstek | Claude yerine burada geliştirmeye devam etme |
| Roller | Planlama, mühendislik, görsel uygulama ve doğrulama sırayla yürütüldü; ayrı ajan çalıştırılmadı |
| Durum | Kodda var; belirtilen akışlar tarayıcıda test edildi; fiziksel cihazda doğrulanmadı |
| Sonraki iş | Örnek mahallenin çevre yoğunluğu ve kalan mimari aileler; ardından kayıt/yükseltme regresyonu ve gerçek cihaz kontrolü |
