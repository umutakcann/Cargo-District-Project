# 3.10 — Sims 4 dersleri (menü uyarıları, çatı kalkar, isimli sakinler)

Kaynak: `Oyun Notlari 01–03` (The Sims 4 oturumları). Oyuncunun seçtiği üç fikir:

## 1. Menü uyarıları (web + Unity)

Sorun, panel kapalıyken de sol menüdeki düğmede görünür.

| Durum | Düğme | Renk |
|---|---|---|
| Süresinin son %25'ine giren iş | Sözleşmeler | kırmızı + hafif nabız |
| Kabul edilmiş ama araç atanmamış iş | Sözleşmeler | sarı |
| Böyle bir iş varken boşta araç | Filo | sarı |

- Yeni oyunda menü sakin kalır: sıradaki adımı rehber söyler, menü bağırmaz.
- Renk tek başına anlam taşımaz: düğmenin `title` / `aria-description` metni de durumu söyler ("2 araç boşta, iş bekliyor").
- Kod:
  - Web: `src/sim/alerts.ts` (saf fonksiyon), `src/ui/Hud.tsx` (Dock).
  - Unity: `Scripts/Sim/Alerts.cs`, `GameUI.cs` (DockView).

## 2. Seçili binanın çatısı kalkar (web + Unity)

Binaya dokununca:
- Asıl model gizlenir.
- Aynı ayak izinde alçak duvarlı bir kesit çıkar.
- Yarı saydam çatı 0,35 saniyede yukarı kalkıp süzülür. Az hareket ayarında süzülme yoktur.

İçerik binanın türüne göre değişir:

| Tür | İçerik |
|---|---|
| Depo, malzeme tesisi | Raflar ve **gerçek stoktan** renkli kasalar (ürün oranında). Ürün renkleri: ham gıda yeşil, işlenmiş gıda turuncu, ticari mal mavi. |
| Atölye, fabrika, çiftlik | Raflar ve kasalar |
| Market, AVM | Reyonlar ve kasa tezgâhı |
| Ev, otel | Masa, yatak |
| Park, meydan, inşaat alanı | Kesit yok |

Simülasyonu değiştirmez, yalnız görüntüdür.
- Web: `src/render/cutaway.ts`
- Unity: `Scripts/Game/CutawayView.cs`

## 3. "Mahalleye hoş geldin" + sakin istek kartı (şimdilik yalnız web)

- **Sakinler:** Ayşe Teyze (Köşe Market), Kemal Usta (Akdere Gıda Atölyesi), Zeynep Hanım (Liman AVM).
  - Her birinin bir yüzü var: SVG portre ve tek ayırt edici aksesuar (eşarp / kasket / gözlük).
  - Her birinin kendi sesi var; metinler TR ve EN ayrı ayrı yazıldı, çeviri değil.
- **Akış:**
  1. İlk teslimattan sonra etkinlik başlar.
  2. Yarım oyun saati sonra ilk komşu uğrar; ardından her saat bir komşu.
  3. Üçü de tanışınca ₺400 hoş geldin hediyesi verilir (bir kez).
- **Kart:** Sims'in istek kalıbını kullanır.
  - Kartta şunlar var: istek başlığı, (nedeni), ödül, tek esprili cümle ve nasıl yapılacağı ("Akdere Gıda Atölyesi → Köşe Market, 10 birim işlenmiş gıda").
  - Kart açıkken zaman durur. "Üstleniyorum" isteği kabul eder ve Sözleşmeler › Aktif'i açar.
- **İstek = sözleşme:**
  - Normal fiyatın 1,25 katını öder, süresi 4 saat daha uzundur, teklif 24 saat açık kalır.
  - Sözleşme kartında "Ayşe Teyze istiyor" etiketi görünür.
  - Teslim edilince sakin teşekkür eder (isim + kendi sözü) ve dostluk +1 olur.
- **Eşitlik güvencesi:**
  - Etkinliği simülasyonun adım döngüsü değil, oyun katmanı (`game.ts`) yürütür.
  - `state.residents` alanı isteğe bağlıdır; yeni oyunda oluşturulmaz.
  - Böylece web↔Unity simülasyon eşitlik testleri etkilenmez.
- Kod: `src/sim/residents.ts`, `src/ui/Residents.tsx`, `game.ts` (`tickResidents`, `acceptResidentRequest`), `save.ts` (`sanitizeResidents`).

## Testler

- Vitest:
  - `tests/alerts310.test.ts` (4)
  - `tests/cutaway310.test.ts` (2)
  - `tests/residents310.test.ts` (4)
  - Toplam 351/351.
- E2E `tests/e2e/v310.py`: 42/42 (TR + EN).
  - Kısayollar işaretli: saat doğrudan ileri alındı, ilk teslimat yapılmış sayıldı, teşekkür olayı doğrudan yayıldı.
- Unity EditMode: 33/33 (`UyariTests`, `KesitTests`).

## Durum

Kodda var / emülasyonda (Chromium yazılım GPU) ve Unity editörde test edildi. Cihazda doğrulanmadı.
