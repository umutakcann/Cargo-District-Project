# SP-L2 · 3.35.1 (build 46) · Telefon geri bildirimi: işlevsiz rehber oku ve haritadaki kararma
07.12.2026

## İstek
Telefonda (3.35.0, iPhone, dikey) iki ekran görüntüsüyle: "şu işlevsiz oku ve haritadaki kararmayı da düzelt".

## Kök nedenler
| Belirti (cihazda gözlendi) | Neden (kodda) |
|---|---|
| Kuruluş 2/2: haritanın ortasından Artie balonuna dönen ok | Adımın hedefi balonun kendi "İlk yolu çiz" düğmesiydi; halka ve ok balonun içindeki düğmeyi gösteriyordu. |
| Teslimat 4/4: metin minibüsü anlatırken ok hız düğmelerini gösteriyor | Adım her durumda `.topbar .speed` hedefliyordu, metin bundan söz etmiyordu. |
| Haritada koyu, bulanık lekeler (bulutlu havada) | Bulut **gölgeleri** her yakınlıkta %8–24 ile çiziliyordu. Bulut katmanının kendisi ise dikey ekranda hiç görünmüyor. Sonuçta haritada sebepsiz koyu lekeler kalıyordu. |

## Düzeltmeler
- `src/ui/Guide.tsx`:
  - Rehber, kendi balonundaki bir düğmeye halka ya da ok çizmez.
  - Halka ve ok yalnız gerçekten görünen hedefe çizilir: hedefin merkezi ekranda olmalı ve oyunun başka bir öğesinin altında kalmamalı. Rehberin kendi katmanı bu denetimde sayılmaz.
  - Teslimat adımında hız düğmesi yalnız oyun duraklatılmışken gösterilir, yeni bir metinle: "Oyun duraklatıldı. Minibüsün yola çıkması için ▶ düğmesine dokun…" (TR/EN).
- `src/render/weather.ts`: bulut gölgesi bulut katmanının görünürlüğüne bağlandı; en çok ~%14. Gölge yalnız bulutlar görünürken düşer: yatay ekranda en uzak yakınlıkta.

## Kanıt (tarayıcıda gözlendi; Chromium 414×896)
- `docs/kanit/3.35.1/rehber_oku_oncesi_sonrasi.png` ve `rehber_oku_3.35.0.json` / `rehber_oku_3.35.1.json`:
  - kuruluş 2/2: ok var → yok;
  - teslimat, oyun çalışırken: ok var → yok;
  - teslimat, oyun duraklatılmışken: ok ▶ düğmesinde, metin bunu açıklıyor;
  - "Sözleşmeler'e dokun" adımında halka korunuyor.
- `docs/kanit/3.35.1/bulut_golgesi_oncesi_sonrasi.png`: bulutlu havada gölge opaklığı 0,21 → 0 (dikey; üç yakınlıkta ölçüldü).
- Betikler: `tools/kanit/guide_arrow.cjs`, `tools/kanit/cloud_shadow.cjs`.

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 07.12.2026 · 3.35.1 (build 46) · kayıt biçimi v15 (değişmedi) |
| İstek | Telefonda görülen işlevsiz rehber oku ve harita kararmasını düzelt. |
| Uygulanan roller | orchestrator → geliştirici → test → reality-checker; ayrı ajan çalıştırılmadı |
| Değişen dosyalar | `src/ui/Guide.tsx` (hedef görünürlüğü, teslimat adımı) · `src/render/weather.ts` (gölge buluta bağlı) · `src/i18n/tr.ts`, `en.ts` (`guide.resumePaused`) · `tests/weatherClouds.test.ts` (yeni beklenti: oyun yakınlığında gölge yok) · `tools/kanit/guide_arrow.cjs`, `cloud_shadow.cjs` · sürüm dosyaları |
| Gerçekten çalıştırılan testler | `npx tsc --noEmit` → temiz · `npx vitest run` → 69 dosya / 479 test · iki kanıt betiği 3.35.0 ve 3.35.1'de → konsol hatası 0 |
| Çalıştırılmayanlar | Telefonda yeniden deneme (kullanıcı yapacak). Python e2e (QA-324-E2E nedeniyle kurulumda kalıyor; değişmedi). |
| Test kısayolları | Bulut kanıtında hava `weather.forced` ile bulutluya zorlandı. Rehber kanıtında öğretici balonları `__cd` ile kapatıldı; teklif kabulü ve araç ataması oyun API'siyle yapıldı ve zaman `sim.step` ile ileri sarıldı. |
| Durum | Belirtiler cihazda gözlendi (kullanıcı). Düzeltme kodda var ve tarayıcıda gözlendi; cihazda doğrulanmadı. |
| Açık riskler | Bulutlar yalnız yatay ekranda uzak yakınlıkta görünüyor; dikeyde hava artık yalnız gökyüzü rengi ve yağmurla hissediliyor. Teslimat 4/4'te Artie balonu dikeyde alt çubuğun üstüne biniyor (ayrı iş). |
| Sonraki iş | SOS-1 (Günün Rotası paylaşım kartı + fotoğraf modu). |
