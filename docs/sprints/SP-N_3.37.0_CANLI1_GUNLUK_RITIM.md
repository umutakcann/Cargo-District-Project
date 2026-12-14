# SP-N · 3.37.0 · CANLI-1 Günlük ritim

Kaynak: `docs/arastirma/RAKIP_ANALIZI_VE_GELISTIRME_PAKETI.md` §4.3 (F010, F089, F090).

## Yapılanlar
1. **Gün serisi + haftalık mola günü (F089)** — `src/game/dailyRoute.ts` `dailyStreakInfo`.
   Haftada (pazartesi–pazar, UTC gün hesabı) bir boş gün seriyi kırmaz, seriye de eklenmez; ard arda iki boş gün kırar.
   Seri yalnız cihazdaki Günün Rotası kayıtlarından türetilir (ayrı sayaç yok); bozuk kayıt → boş seri.
   Günün Rotası giriş ve sonuç pencerelerinde "Bu haftanın mola hakkı: var/kullanıldı" satırı.
2. **Haftalık tema (F090)** — `src/game/weekTheme.ts`. Hasat / Mutfak / Pazar Haftası sırayla döner;
   tema ürününün yeni sözleşme teklifleri ×1,2 öder (`Sim.weekBoost`, `contracts.generateContract`).
   Kayda yazılmaz (SAVE_VERSION 15 değişmedi); Günün Rotası'nda kapalı. Rastgele sayı sırası değişmez.
   Sözleşmeler panelinde tema bandı ve açık tekliflerde "Tema +%20" etiketi. Süresi dolan ödül yok.
3. **"Sen yokken" özeti reklamsız (F010)** — `src/ui/Economy36.tsx` `OfflineDialog`: reklamla katlama düğmesi
   kaldırıldı; süre ve çalışan hat sayısı listelenir; tek eylem "Topla".
   `offline_double` ödüllü reklam yerleşimi kodda duruyor ama hiçbir ekrandan açılmıyor.

## Kapsam dışı bırakılan
- **Koleksiyon set ödülü:** koleksiyonlar mağaza haklarına bağlı; haklar kayıttan türemez kuralına dokunmamak için
  bu turda yapılmadı. Ayrı tasarım gerekir.

## Unity'ye aktarılacaklar
- `Sim.weekBoost` alanı + `Contracts.GenerateContract` ödeme çarpanı (null iken karşılaştırma testleri aynı kalır).
- `DailyRoute.StreakInfo` (mola günü kuralı) + `WeekTheme` (aynı hafta hesabı: pazartesi = UTC gün − ((gün+3) mod 7)).
- Unity `UiRoot` çevrimdışı penceresinden "Reklamla 2×" düğmesi kaldırılmalı; tema bandı sözleşme sayfasına.

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 14.12.2026 · 3.37.0 (build 48) · kayıt biçimi v15 (değişmedi) |
| İstek | "Oyunu bu ortamda biraz daha geliştirelim" → yol haritasındaki sıradaki modül CANLI-1 |
| Uygulanan roller | orkestratör → geliştirici → test → gerçeklik denetimi sırayla tek ajanda; ayrı ajan çalıştırılmadı |
| Değişen dosyalar | `src/game/dailyRoute.ts` (mola günü), `src/game/weekTheme.ts` (yeni), `src/sim/sim.ts` (weekBoost), `src/sim/contracts.ts` (ödeme çarpanı), `src/game/game.ts` (tema bağlama, dailyInfo), `src/ui/ContractsPanel.tsx` (bant + etiket), `src/ui/DailyRoute.tsx` (mola satırı), `src/ui/Economy36.tsx` (reklamsız özet), `src/ui/styles.css`, `src/i18n/tr.ts`/`en.ts`, `tests/canli1.test.ts` (yeni, 8 test), `tests/daily312.test.ts` (seri kuralı güncellendi), `package.json`/`release.json` (3.37.0 / 48) |
| Gerçekten çalıştırılan testler | `npm run typecheck` → 0 hata · `npx vitest run` → 496 geçti / 4 atlandı (72 dosya) · `npm run build:single` → tamam · `node tools/kanit/canli1.cjs` (1280×720) → tema bandı 1, reklam düğmesi 0, özet 1, mola satırı 1, Günün Rotası'nda tema null, konsol hatası 0 |
| Çalıştırılmayanlar | Unity derlemesi ve C# karşılaştırma testleri (bu turda C# değişmedi); telefon/cihaz denemesi yok |
| Test kısayolları | Kanıt betiği "Sen yokken" penceresini `offline.pending=420` ile zorla açar; gerçek oyunda çalışan hat yoksa teklif oluşmaz |
| Durum | kodda var · tarayıcıda gözlendi (masaüstü Chromium); cihazda doğrulanmadı |
| Açık riskler | Tema etiketi açık teklifin oluşturulduğu haftayı bilmez (ürün eşleşmesine bakar); hafta dönümünde eski teklifte etiket yanlış görünebilir. Seri kuralı değiştiği için eski "boşlukta kopar" testi güncellendi |
| Sonraki iş | Unity'ye aktarım (yukarıdaki liste) · koleksiyon set ödülü tasarımı · UI-3 sözleşme/filo kartları |
