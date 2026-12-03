# SP-C · 3.26.0 (build 36) · Aşama C — Büyüyen şehir
03.12.2026 · **kayıt şeması: isteğe bağlı yeni alan** `state.land.since` (parselin satın alındığı andaki şehir ölçümü). Eski kayıtlar alan olmadan açılır; bozuk girdiler yüklemede atılır. Sürüm numarası (v15) değişmedi.

## Oyuncu eskiden ne yapamıyordu → şimdi ne yapabiliyor → nereden dener?
| Eskiden | Şimdi | Nereden |
|---|---|---|
| Yeni parsel alıp ev kurduktan sonra şehrin ne kazandığını görmenin yolu yoktu; nüfus tek bir sayıydı | Sahip olunan her parselde **"Mahalle: satın almadan önce / şimdi"** kartı: şehir nüfusu, ev, pazarı olan ev, günlük vergi, yoldaki sivil araç — önce, şimdi, fark | İnşa → Arazi → parsele dokun |
| Parselin kendi katkısı ayrı görünmüyordu | "Bu parselde: N ev (kişi), şantiye, depoya bağlı ev, bağlı yol hücresi" | Aynı kart |
| Yola bağlı olmayan ev neden büyümediğini söylemiyordu | "Bazı evler depoya bağlı yolda değil" uyarısı | Aynı kart |
| Satın almayı geri alınca iz kalabilirdi | Geri alma ölçümü de siler; yeniden alınca yeni "önce" yazılır | Geri al düğmesi |

Ev/pazar/hizmet, arazi, yol düzenleme, nüfus ve yaya sistemleri 3.23.0'da zaten vardı; bu aşamada ekonomi kuralı değişmedi, yalnız ölçüm ve gösterim eklendi.

## Kabul tablosu
| Madde | Uygulandı | Otomatik test | Tarayıcıda gözlendi | Fiziksel cihaz | Ertelendi |
|---|---|---|---|---|---|
| Parsel al → "önce" bir kez kaydedilir, ödeme bir kez | ✔ | ✔ | ✔ C1 | ✘ | — |
| Yeni mahalleye yol + ev → nüfus/ev artışı "şimdi"de | ✔ | ✔ (gerçek inşaat ve malzeme teslimi) | bkz. kanıt notu | ✘ | — |
| Kaydet/yükle sonrası "önce" aynı | ✔ | ✔ | — | ✘ | — |
| Geri alma ölçümü siler; eski kayıt açılır, "önce" yok yazar | ✔ | ✔ | — | ✘ | — |
| Bozuk `since` girdisi yüklemeyi bozmaz | ✔ | ✔ | — | ✘ | — |
| Haritada önce/sonra aynı açı | ✔ | — | bkz. kanıt notu | ✘ | — |

## Test
- typecheck temiz · vitest **62 dosya / 448 test geçti** (yeni `tests/neighborhood326.test.ts`: 2).
- Tarayıcı betiği `tools/kanit/hood_shot.cjs` (Chromium/SwiftShader 896×414, dokunmatik emülasyon).
- **Kısayollar (açıkça):** yol uçları `toolTap`; parsel seçimi `ui.tool.selected` ile (dokunma yerine); ev yeri kamera artı işareti betikle gezdirilerek bulundu, onay gerçek düğme; görüntü anında duraklatma, hız 4×; kuruluş rehberi `skipTutorial` ile kapatıldı.

### Kanıt notu (tarayıcı, gerçek inşa akışı)
Yeni şehir → depo → ilk yol → komşu parsel ($2.500) → parsele yol (7 hücre, $280) → ev şantiyesi → minibüs malzeme taşıdı → ev tamamlandı, ilk sakin.
Kart: **nüfus 0 → 1, ev 0 → 1, günlük vergi $0 → $10**, pazarı olan ev 0 (pazar yok; rehber zaten "pazar kur" görevine geçiyor), sivil araç 0 (tek sakin eşiğin altında). Sayfa hatası 0.
Görüntüler (`docs/kanit/3.26.0/`): `C0_map_before` (satın almadan önce, parsel kartı), `C3_map_after` (aynı kamera: yol + ev), `C2_map_after_card` (önce/şimdi kartı).

## Ek düzeltme
- BUG-326-01: hedefsiz rehber balonu arazi/inşa kartının üstüne biniyordu → kart bir yarıdaysa balon öbür yarıya geçer; kart ekranın yarısından uzunsa balon gizlenir, yalnız ustabaşı köşede kalır (Guide.tsx).

## Riskler
- "Önce" şehir geneli ölçümdür; aynı dönemde başka parsellerdeki değişimler de farka girer. Parselin kendi katkısı ayrı satırda.
- Pazar/hizmet erişimi ve yaya yolları 3.23.0 sistemleriyle aynı; bu aşamada yaya davranışı gözlenmedi.

## Devir kaydı
Roller sırayla tek oturumda uygulandı (ayrı ajan yok). Kalan: **Aşama D · Bölgesel lojistik** — en az bir kara hattı + bir aktarmalı (liman veya hava) sevkiyat normal kurallarla tamamlanmalı. Kıyı köyündeki iskele şu an yalnız görsel (A).
