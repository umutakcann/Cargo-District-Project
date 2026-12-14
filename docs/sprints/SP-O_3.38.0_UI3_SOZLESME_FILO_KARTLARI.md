# SP-O · 3.38.0 · UI-3 Sözleşme ve filo kartları

Kaynak: `docs/arastirma/RAKIP_ANALIZI_VE_GELISTIRME_PAKETI.md` §4.4 (F054, F055, F056, F071).

## Yapılanlar
1. **Tek sayı satırı (F056)** — her sözleşme kartında bir satır: net kâr (açık işte önerilen araçla tahmin, atanmış işte atama
   tahmini, biten işte gerçekleşen), yanında süre ve mesafe. Ödeme / ceza / süre / mesafe / erken hedef ayrıntısı "Ayrıntı" altında katlı.
   İç sevkiyatta (ödemesi yok) kâr yazılmaz. Mantık: `src/game/cardView.ts` `contractNet`.
2. **Kısa / uzun iş etiketi (F071)** — süre ≤ 4 oyun saati: "Kısa iş".
3. **Birincil eylem sağda sabit** — açık teklifte "Kabul et" kartın sağ alt köşesinde; atama listesinde her aracın "Ata" düğmesi satırın sağında (önceden de öyleydi).
4. **Süzgeç çipleri (F054)** — Açık ve Aktif sekmelerinde: ürün (listede birden çok ürün varsa), Yakın / Uzak (24 hücre sınırı), Kârlı.
   Seçili çipe yeniden dokunmak süzgeci kaldırır; sonuç boşsa "Süzgeci kaldır" düğmeli boş durum. Çipler 44 px yüksekliğinde.
5. **Filo: durum çipleri + çoklu seçim + toplu atama (F055)** — Hepsi / Boşta / İşte / Hatta; "Seç" ile onay kutuları
   (hatta veya işte olan araç seçilemez), "Boştakileri seç", "Bekleyen işlere ata". Plan `planBatchAssign`: kabul edilmiş, aracı olmayan işler
   en acilden başlanarak sıralanır; her işe seçili araçlardan atanabilen ve tahmini kârı en yüksek olan verilir. Atama oyunun
   kendi `assign` yolundan geçer (rehber, ses, kayıt aynı).

## Değişmeyenler
- Simülasyon kuralları ve kayıt biçimi (v15). Rehberin kullandığı `contract-accept` ve `assign-btn` seçicileri aynı.

## Unity'ye aktarılacaklar
- `CardView` saf işlevleri (contractNet, filterContracts, jobLength, planBatchAssign, vehicleGroup) — C# Game katmanına.
- `UiRoot` sözleşme kartı: tek net satırı + katlı ayrıntı + çip satırı; filo sayfası: çipler, seçim modu, toplu atama düğmesi.

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 14.12.2026 · 3.38.0 (build 49) · kayıt biçimi v15 (değişmedi) |
| İstek | "Hadi başla" → yol haritasındaki sıradaki modül UI-3 |
| Uygulanan roller | orkestratör → geliştirici → test → gerçeklik denetimi sırayla tek ajanda; ayrı ajan çalıştırılmadı |
| Değişen dosyalar | `src/game/cardView.ts` (yeni: net, süzgeç, toplu atama planı), `src/game/game.ts` (`batchAssign`), `src/ui/ContractsPanel.tsx` (çipler, net satırı, katlı ayrıntı, sağda kabul), `src/ui/FleetPanel.tsx` (çipler, seçim, toplu atama), `src/ui/styles.css`, `src/i18n/tr.ts`/`en.ts`, `tests/ui3.test.ts` (yeni, 6 test), `tools/kanit/ui3.cjs` (kanıt betiği), `package.json`/`release.json` (3.38.0 / 49) |
| Gerçekten çalıştırılan testler | `npm run typecheck` → 0 hata · `npx vitest run` → 502 geçti / 4 atlandı (73 dosya) · `npm run build:single` → tamam · `node tools/kanit/ui3.cjs` 1280×720 ve 390×844 → süzgeç satırı 1, net satırı 3, "Yakın" süzgeci 3→0 (boş durum), toplu atama 0→2, konsol hatası 0 |
| Çalıştırılmayanlar | Unity derlemesi ve C# testleri (bu turda C# değişmedi); cihaz denemesi yok |
| Test kısayolları | Kanıt betiği Günün Rotası şehrini kullanır; nakit 200.000, seviye 6, 3 minibüs anında hazır, 8×400 simülasyon adımı ve gelen tekliflerin hepsi kabul edilir |
| Durum | kodda var · tarayıcıda gözlendi (masaüstü Chromium, yatay ve dikey); cihazda doğrulanmadı |
| Kabul ölçütleri | 50 sözleşmede süzgeç < 100 ms: birim testte ölçüldü (`tests/ui3.test.ts`) · kart başına tek sayı satırı: var · çoklu seçim + toplu ata: var |
| Açık riskler | Önerilen araç yoksa (süre hiçbir araca yetmiyor) net satırında sayı görünmez, yalnız süre/mesafe. "Kârlı" süzgeci bu işleri gizler. Kanıt sahnesinde bazı işler süre yetmediği için atanamadı (oyunun kendi kuralı) |
| Sonraki iş | Unity'ye aktarım (yukarıdaki liste) · IKON-1 ikon ve sembol sistemi |
