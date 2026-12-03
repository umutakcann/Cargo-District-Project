# Cargo District 3.1.0 (build 14) — global oyunlarla kıyas ve güncelleme
22.10.2026 · kayıt biçimi v11 (değişmedi)

Kıyas oyunları: **Transport Fever 2** (lojistik/taşımacılık), **Pocket City 2** (mobil şehir kurma), **SimCity BuildIt**
(mobil şehir kurma, canlı hizmet). Özellik bilgisi mağaza/ürün sayfalarından alındı (kaynaklar sonda); Cargo District
sütunu bu deponun kodundan okundu. "Var" = kodda var ve testli; ses, görsel kalite ve his için gerçek cihaz denemesi yok.

## Kısaca (sade dille)
- **Ne yaptık?** Oyunu üç büyük mobil/PC oyunuyla grafik, oyun mantığı ve ses açısından yan yana koyduk; en büyük açık
  sesteydi (her şey bilgisayarın ürettiği bip sesleriydi). Bu turda sesi gerçek kayıtlarla ve yere göre değişen çevre
  sesiyle yeniledik, kavşaklara trafik lambası ve dur levhası ekledik.
- **Oyuncu ne fark eder?** Butonlar gerçek tık sesiyle çalar; kıyıya yaklaşınca deniz, parka yaklaşınca kuş, gece cırcır
  böceği duyulur; ayarlarda ayrı "Çevre sesi" kaydırıcısı var; müzik kendini tekrar etmez. Kavşaklarda lambalar görünür.
- **Ne değişmedi?** Kayıtlar, binalar, görevler ve sevkiyat aynı. Trafik lambaları şimdilik yalnız görsel (araçlar ışıkta durmaz).

## 1. Kıyas tablosu

| Alan | Transport Fever 2 | Pocket City 2 | SimCity BuildIt | Cargo District 3.1 | Fark / öncelik |
|---|---|---|---|---|---|
| **Grafik: arazi** | Düzenlenebilir, boyanabilir arazi, 3 iklim | Mevsimler | Bölgesel mimari stiller (ada, fiyort…) | Düz harita; kıyı + kanal + göl | **Büyük eksik**: yükselti/tepe yok |
| **Grafik: gün/gece, hava** | — (sayfada yok) | Gün-gece döngüsü, mevsim | — | Gün-gece, yağmur, canlı deniz (2.9) | Mevsim yok |
| **Grafik: araç/model çeşitliliği** | 200+ gerçekçi araç | — | Tren, tramvay | Tır/forklift/sedan/SUV/hatchback Tripo; panelvan ve orta kamyon prosedürel | Panelvan/kamyon modeli eksik |
| **Yapılar: bina stilleri** | Konut/ticaret/sanayi | Özel binalar, bölge stili, ev döşeme | Bölgesel/simge binalar | Prosedürel binalar; depo avlusu Kenney (3.0) | Bina modeli çeşitliliği az |
| **Yapılar: sokak donanımı** | — | Trafik lambası, otobüs durağı | Geniş caddeler (avenue) | Lamba, yaya geçidi, otopark; **3.1: trafik lambası + dur levhası** | Otobüs durağı, levha çeşidi yok |
| **Mantık: üretim zinciri** | 10+ ekonomik zincir | — | Malzeme üretimi/ticaret | Çiftlik→işleme→market, inşaat malzemesi, dönüş yükü, hava kargo, dağıtım hatları | Zincir sayısı az (≈3–4) |
| **Mantık: trafik** | Araç bazlı | Trafik istatistikleri | Cadde yükseltmesi | Yol hücresi yükü, saatlik yoğunluk, kapasite aşımında yavaşlama | Benzer düzey; kavşak sinyal etkisi yok (yalnız görsel) |
| **Mantık: olaylar/afet** | — | Afetler (hortum) | Afet, canavar, sezon etkinlikleri | Şehir haberleri, hedefler, bölümler | Afet/sezon etkinliği yok |
| **Mantık: sosyal/çok oyunculu** | — | Gerçek zamanlı ortak şehir | Kulüpler, kulüp savaşları, takas | Yok | Kapsam dışı (sunucu gerekir) |
| **Ses: müzik** | 2 ek film müziği (Deluxe) | — | — | 3.1: üretken müzik, 3 akor dizisi, gündüz/gece dokusu | Kayıtlı (bestelenmiş) müzik yok |
| **Ses: efekt** | Seslendirme (EN/DE) | — | — | 3.1: Kenney kayıtlı arayüz/geri bildirim sesleri; inşaat, depo, motor sentezi | Araç tipine özel motor kaydı yok |
| **Ses: çevre** | — | — | — | 3.1: konuma göre deniz, yeşil alanda kuş, gece cırcır; ayrı ses düzeyi | Liman/gemi düdüğü, yağmur sesi yok |

Not: Mağaza sayfaları ses tasarımını ayrıntılı anlatmıyor; ses satırlarında kıyas oyunlarının boş hücreleri "bilgi yok" demektir, "yok" değil.

## 2. Bu turda yapılanlar (yapıldı, emülasyonda test edildi)

### Ses sistemi
Önceki durum: bütün sesler kodla üretilen bip/akor sentezleriydi; müzik 4 akorluk tek döngüydü (16 sn'de bir aynen tekrar);
çevre sesi tek tip uğultuydu.
- **Kayıtlı efektler**: dokunma, açılma, onay, hata, kasa, inşa, bırakma ve seviye atlama artık Kenney (CC0) kayıtları
  (Interface Sounds + Music Jingles "Steel"). `tools/prepare-audio.py` ile mono 22 kHz 16 bit **ham PCM** olarak gömülür:
  Ogg Vorbis eski iOS Safari'de çözülemediği, MP3/AAC başa sessizlik eklediği için. Tarayıcı çözücüsü gerekmez; kayıt
  yüklenemezse eski sentez sesler yedektir. Art arda tıklar ±%4 ton farkıyla çalar (makine tekrarı duyulmasın). Boyut 162 KB.
- **Konuma bağlı çevre sesi**: kamera kıyıya yaklaştıkça deniz (iki yavaş dalga salınımıyla kabarıp çekilen süzülmüş gürültü),
  kamera çevresinde yeşil alan oranına göre gündüz kuş cıvıltısı, gece cırcır böceği. Depo içi açıkken şehir çevresi kısılır.
- **Ayrı "Çevre sesi" ayarı** (Ayarlar → Müzik/Efektler'in altında). Varsayılan 0,6; eski kayıtlı ayarlar varsayılanla açılır.
  Test bir hata buldu ve düzeltildi: ayar değişince yeni düzey uygulanmıyordu.
- **Üretken müzik**: 3 akor dizisi (8 ölçüde bir değişir), bas, pentatonik melodi rastgele ritimle, gündüz hafif tempo,
  gece daha seyrek ve tempo yok.

### Yapılar: kavşak donanımı (öncelik 1: yol düzeni)
- Kenney City Kit Roads trafik lambası (212 üçgen) dört yönlü kavşakların **kaldırım köşelerine**, dur levhası (104 üçgen)
  üç yönlü kavşaklara. Başlangıç şehrinde 48 lamba + 9 levha, iki çizim çağrısı (örnekli). Yol değişince yeniden kurulur.
- Kural: iki komşusu yol, aradaki çapraz hücre yol olmayan köşe. İki şeritli geniş yolların ortasına direk düşmez
  (ilk denemede düşüyordu; görüntüde fark edildi, kural değişti, birim testi eklendi).
- Yalnız görsel: trafik simülasyonu kavşak sinyaline göre durmaz (bilerek; ayrı iş).

## 3. Testler
- `npx vitest run` → 32 dosya, **290/290** (yeni `tests/junctions.test.ts`: direkler kaldırım bandında ve gerçek köşede,
  çakışmıyor, düz geniş yolda direk yok).
- `audio_scape` e2e 6/6: 8 kayıt belleğe yazıldı; dokunuş kayıtlı sesle çaldı; kıyıda deniz kazancı 0,32, şehir merkezinde 0;
  çevre düzeyi 0 → kanal sessiz; arka planda AudioContext askıya alındı. **Ses duyulmadı**; Web Audio düğüm değerleri okundu.
- Değişen dosyalara göre seçilen 12 e2e paketi: **397/397** (ui_blocking 25, boot_resilience 12, truck_forklift 13, ui_v20 132, bolum1_success 63, bolum2_success 66,
  phase1_city 26, touch_regression 26, camera_gestures 12, parking_lots 8, depot_district 8, audio_scape 6;
  `docs/e2e-summary-3.1.0.json`). Değişikliğin dokunmadığı 8 paket (su, koleksiyon, kayıt vb.) bu turda çalıştırılmadı.
- Test kısayolu: audio_scape'te arka plana geçiş `visibilityState` taklidiyle tetiklendi.

## 4. Sıradaki öncelikler (etki / maliyet)
1. **Panelvan ve orta kamyon modelleri** (Tripo'dan; depo görüntüsünün en görünür eksiği).
2. **Arazi yükseltisi** harita dışı halkada (tepeler, dağ yolu) — oynanışa dokunmadan referans görsellere en çok yaklaştıran adım.
3. **Bina modelleri**: gönderdiğin dokulu iki Tripo apartman + Kenney ticari binalardan uyumlu seçilenler, bina seviye sistemine bağlı.
4. **Ses**: yağmur sesi (hava sistemine bağlı), liman/gemi düdüğü, araç tipine göre motor rengi.
5. **Mantık**: kavşak sinyalinin trafiğe etkisi; yeni üretim zinciri (ör. liman → depo konteyner); mevsim/etkinlik sistemi.
6. Kapsam dışı (sunucu gerekir): çok oyunculu kulüp/takas.

## Kaynaklar
- [Transport Fever 2: Console Edition — PlayStation](https://playstation.com/en-us/games/transport-fever-2)
- [Pocket City 2 — App Store](https://apps.apple.com/us/app/pocket-city-2/id1533709428)
- [SimCity BuildIt — App Store](https://apps.apple.com/us/app/simcity-buildit/id913292932)

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 22.10.2026 · 3.1.0 (build 14) · kayıt biçimi v11 |
| İstek | Eksikleri global oyunlarla grafik, yapı, mantık ve ses açısından kıyasla; oyunu güncelle |
| Uygulanan roller | cd-orchestrator → cd-game-designer → cd-technical-artist → cd-engineer → cd-mobile-a11y → cd-test-engineer → cd-release → cd-reality-checker, sırayla tek oturumda; **ayrı ajan çalıştırılmadı** |
| Değişen dosyalar | `src/audio/AudioEngine.ts` (kayıtlı efekt, çevre sesi, üretken müzik); `tools/prepare-audio.py`, `src/assets/audio/sfx.json`; `src/services/SettingsService.ts`, `src/ui/Overlays.tsx`, i18n (çevre sesi ayarı); `src/game/game.ts` (sahne bilgisi); `src/render/junctions.ts`, `worldRenderer.ts`, `importedProps.ts`, `src/assets/props/k_traffic_light.json`, `k_stop_sign.json` (kavşak donanımı); `tests/junctions.test.ts`, `tests/e2e/audio_scape.py`, `scripts/e2e.mjs`; sürüm dosyaları |
| Gerçekten çalıştırılan testler | typecheck; vitest 290/290; version-sync tutarlı; e2e 12 paket 397/397 |
| Çalıştırılmayanlar | 8 e2e paketi (değişiklik dokunmuyor); gerçek cihaz; sesin kulakla dinlenmesi |
| Test kısayolları | audio_scape'te arka plana geçiş `visibilityState` taklidi; eski akış paketlerinde `_dismiss_cards.js` |
| Durum | emülasyonda test edildi (cihazda doğrulanmadı) |
| Açık riskler | ses düzeyleri/karışım kulakla ayarlanmadı; trafik lambası trafiği etkilemiyor |
| Sonraki iş | bölüm 4 sırası: panelvan/orta kamyon modeli, arazi yükseltisi, bina modelleri |
