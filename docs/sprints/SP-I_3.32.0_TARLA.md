# SP-I · 3.32.0 (build 42) · Tarla ve arazi görünümü
04.12.2026 · yalnız çizim değişti (`src/render/worldRenderer.ts`); harita üretimi, kayıt ve oynanış aynı.

## Kullanıcı bildirimi
"Tarlalar çok kötü duruyor, hepsinin rengi farklı ve zemin birbirine giriyor; ağaçlar kalabilir."

## Bulgular
| Sorun | Neden |
|---|---|
| Yamalı bohça | Kır tarlaları her 4×3 hücrelik blokta 7 renkten (sarı, kahve, iki yeşil, altın…) rastgele birini alıyordu; sıra yönü de blok blok değişiyordu. 2×2 tarlalar ve harita dışı tarlalar ayrı 5'li paletle. |
| Zemin iç içe | Harita dışı tarlalar çakışma denetimi olmadan rastgele konumdaydı (aynı yükseklikte üst üste → titreme). Çayır lekeleri (ø 1.4–2.8) aynı yükseklikte birbirine ve tarla/yol kenarına taşıyordu. |
| Koyu kareler | Yapılaşmamış park blokları 0x6cae47 (zeminden belirgin koyu ve doygun). |

## Yapılanlar
- Tek tarla paleti: zemin yeşiliyle uyumlu üç yakın ton (olgun buğday 0xd3c274, adaçayı 0xb7c46e, taze ekin 0x9dbd60), ±3 % parlaklık.
- Ton ve sıra yönü **8×6 hücrelik bölge** başına → birkaç büyük, kesintisiz tarla. Sıralar zeminden yalnız %12 koyu.
- Harita dışı tarlalar ızgaraya oturur ve birbirine binmez; aynı paleti kullanır.
- Çayır lekeleri: yalnız çevresi boş çayırsa, zemine yakın tonda, küçük ve birbirine 3 hücreden yakın değil.
- Park blok zemini 0x80b452.
- Ağaçlar, çitler ve harita verisi değişmedi.

## Kanıt (tarayıcıda gözlendi; `tools/kanit/fields_shot.cjs`)
`docs/kanit/3.32.0/oncesi_sonrasi.png` (uzak), `oncesi_sonrasi_yakin.png` (yakın), düşük kalite ve şehir görünümü. Konsol hatası 0.
Performans (aynı betik, SwiftShader, otomatik düşük kalite): 17.6 → 18.3 FPS, üçgen 150 k → 146 k (çayır lekeleri azaldı). Cihaz değil.

## Test
typecheck temiz · vitest 67 dosya / 461 test geçti (çizim değişikliği; birim testi yok).

## Devir kaydı
Açık: tarla bölge sınırlarında ekin sıraları yön değiştirebilir (bölge 8×6, sim'in 4×3 tarla ızgarası değişmedi); istenirse sim tarafında bölgelere çit/yol sınırı eklenebilir (harita üretimini değiştirir).
