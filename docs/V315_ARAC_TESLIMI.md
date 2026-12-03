# 3.15 — Araç teslim süresi (kısmi sürüm) · DEVİR_KAYDI #17

## Sade anlatım
Artık araç satın alınca depoya hemen gelmiyor; yolda geçen bir süre var (minibüs ~15 sn, orta kamyon ~40 sn, tır ~90 sn; 1 sn = 2 oyun dakikası). Bu süre dolana kadar araç iş alamaz. Eski kayıtlardaki araçlar etkilenmez, hazır sayılır. Bu, "her şey zaman alsın" isteğinin araç ayağıdır. Süre parayla atlatılamaz.

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 13.11.2026 · 3.15 (kısmi) · kayıt biçimi v12 (değişmedi; yeni alan isteğe bağlı) |
| İstek | "Bütün geliştirmeleri tek seferde yap" — bu teslimde yalnız araç teslim süresi + fabrika/AVM kilidi tamamlandı |
| Uygulanan roller | Sırayla: orchestrator, game-designer, engineer, test-engineer, reality-checker (ayrı ajan çalıştırılmadı) |
| Değişen dosyalar | config/balance.ts (VEHICLE_DELIVERY_SEC; fabrika L2, AVM L3), sim/types.ts (Vehicle.readyAt), sim/fleet.ts, sim/contracts.ts, sim/lines.ts, i18n tr/en (r.vehicleArriving), tests/vehicle_delivery315.test.ts |
| Gerçekten çalıştırılan testler | npx vitest run → 387/387 (yeni test dahil); npx tsc --noEmit → temiz |
| Çalıştırılmayanlar | 14 e2e paketi; cihaz testi; Unity |
| Test kısayolları | tests/vehicle_delivery315.test.ts: para ekleme ve zaman ilerletme (İŞARETLİ) |
| Durum | kodda var; birim testinde doğrulandı; emülasyonda tarayıcı testi yapılmadı; cihazda doğrulanmadı |
| Açık riskler | Eski kayıtta fabrika/AVM seviyesi yetmezse kilitli görünür. Araç "yolda" durumu arayüzde yalnız hata metniyle görünür (görsel işaret yok). |
| Sonraki iş | Başlangıç haritası sadeleştirme (aşağıdaki not), deniz hareketi, çiftlik/köy, ilk 15 dk |

## Neden harita yollarını kaldırmadım
Denedim (düzen 4: batı ve güney bağlantı yolları yok). 71 test kırıldı: batıdaki yol, ilk görevdeki (ilk yolunu yap) başlangıç parseline bağlanıyor. "Sol üstteki 3 geniş yol" ifadesini bununla eşleştiremedim; tahmin edip görevi bozmak yerine geri aldım. Hangi yollar kastedildiğini ekran görüntüsüyle netleştirmek gerekir.

## Ek (13.11.2026): su hareketi
- Değişen: `src/render/water.ts` — gölgelendirici saati 2,4 kat hızlandı (`WATER_TIME_SCALE`), kanal/nehir akış gücü 0,35 → 0,7. Yalnız görsel; ekonomiyi etkilemez.
- **Ölçüm dürüstlüğü:** Playwright (SwiftShader) ile 1,5 sn arayla iki kare karşılaştırdım. Eski ve yeni derlemede fark gürültü içinde (deniz ~5–10, nehir ~17–38); hızlanmanın görünürlüğünü bu yöntemle kanıtlayamadım. İlk "önce" ölçümüm (0,13) aykırı bir değerdi.
- **Olası asıl neden:** "Hareketi azalt" ayarı varsayılan olarak telefonun/tarayıcının `prefers-reduced-motion` ayarından geliyor (`SettingsService.ts`). Açıksa su tamamen duruyor (AGENTS kural 4: bu ayara uyulur). Ayar: Ayarlar → Hareketi azalt.
- Durum: kodda var; emülasyonda ölçümle doğrulanamadı; cihazda doğrulanmadı.

## Ek 2 (13.11.2026): telefon geri bildirimi — ağaçlar, arabalar, titreme
Kullanıcı ekran görüntüsüyle bildirdi: ağaçlar yola giriyor, arabalar ters gidiyor, ağaçlar ve gölgeler titriyor. Ekran görüntüsünde ayrıca sol üstte koyu, çok şeritli geniş bir yol alanı var (hangi nesne olduğunu henüz çözmedim).

| Sorun | Bulgu | Yapılan |
|---|---|---|
| Ağaçlar yola giriyor | Bulvar ağaçları hücrede yola doğru 0,3 kaydırılıyordu; taç yarıçapı ~0,3–0,37 olduğundan yolun kenarına taşıyordu. Üretilen haritada hiçbir ağaç yol hücresinin üstünde değil. | Yeni **harita düzeni 4** (düzen 3 ile aynı harita; yalnız bulvar ağaçları hücre ortasında). Yeni oyunlar düzen 4; eski kayıtlar kendi düzenini korur (kayıttaki dekor indeksleri bozulmasın diye). Test: tests/map312.test.ts |
| Arabalar ters gidiyor | Tarayıcıda 9 sivil arabadan hareket edenlerin 7'si burnu önde ilerliyor, 0'ı geri. Kodda sağ şerit kuralı tutarlı. Oyuncu filosu araçlarını ve dönüşleri ölçmedim. | Kod değiştirilmedi. **Çözülmedi/yeniden üretilemedi.** Hangi yolda/araçta olduğunu gösteren bir ekran görüntüsü gerekli. |
| Ağaç/gölge titremesi | Gölge kamerası sabit; güneş hareket etmiyor. Orta kalitede kenar yumuşatma (antialias) kapalıydı; ince ağaç kenarları kamera hareketinde titreyebilir. | Orta kalitede antialias açıldı. **Telefonda doğrulanmadı; FPS etkisi ölçülmedi** (düşük kalite etkilenmedi). |

Durum: kodda var; birim testleri 388/388; cihazda doğrulanmadı.

## Ek 3 (13.11.2026): sol üstteki geniş koyu yol alanı
- **Neden oluşuyordu (kod okumasıyla bulundu, telefonda yeniden üretilmedi):** Oyun, haritanın kenarındaki her yol hücresinden dışarıya 44 hücrelik asfalt uzatıyordu. Oyuncu (ör. ilk görevde başlangıç arazisine) harita kenarına yol yapınca, kenara bitişik her hücre ayrı bir 44 hücrelik şerit üretiyor ve altı şerit yan yana "otoyol" gibi görünüyordu. Kaydı yükleyince de yeniden çiziliyordu.
- **Yapılan:** `src/render/exteriorRoads.ts` (yeni): yalnız şehrin özgün çıkış yolları (3 adet) dışarı uzanır. `worldRenderer.ts` bunu kullanır. Yalnız görsel; simülasyon ve kayıt değişmedi. Test: tests/exteriorRoads315.test.ts.
- Durum: kodda var; birim testleri 389/389; cihazda doğrulanmadı. Not: kullanıcının "başlangıçta sol üstte 3 geniş yol" ifadesi bununla örtüşmüyor olabilir; başlangıç oyununda yalnız tek hücre genişliğinde 3 çıkış yolu var.
