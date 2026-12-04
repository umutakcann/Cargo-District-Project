# SP-G · 3.30.0 (build 40) · Aşama G — Liman zinciri ve sade deniz
04.12.2026 · kayıt şeması sürümü değişmedi (15); yeni **isteğe bağlı** alan `state.port` · gerçek hesap, ödeme, mağaza, cihaz **kullanılmadı**.
Roller sırayla tek oturumda uygulandı (orchestrator → sim → ui → render → qa → reality-checker); ayrı ajan çalıştırılmadı.

## Yapılanlar
| Konu | Sonuç | Durum sözcüğü |
|---|---|---|
| Liman zinciri (UI-16) | `src/sim/port.ts`: depo serbest stoğu → kamyon (10 birim, süre depo–kıyı mesafesine göre) → rıhtım deposu (en çok 120) → gemi (20–60 birim, sefer ücreti $90, 300 s) → dönüşte **bir kez** ödeme (birim değeri ×1.6). Rıhtımda 60 birim birikince isteğe bağlı otomatik kalkış. | kodda var + birim test |
| Açma koşulları | yalnız kıyı şehri (`coast324`), sahip olunan ve yola bağlı depo, seviye 2, oyun içi $2.400. Rezerve stok rıhtıma gönderilmez. | birim test |
| Kayıt | `state.port` isteğe bağlı; yüklemede onarılır (bozuk ürün/miktar, gelecekteki zaman, ödenmiş sefer atılır). Eski kayıtlarda alan yok → hiçbir şey değişmez. Kamyon yoldayken ve gemi denizdeyken kaydet/yükle testi. | birim test |
| Operasyonlar › **Liman** sekmesi | `src/ui/PortPanel.tsx`: üç adım (kamyon / rıhtım / gemi), ilerleme çubukları, beklenen gelir, engel nedeni, sefer sayısı ve gelir. Hava/kara kartındaki "liman yalnız görsel" notu kaldırıldı. | tarayıcıda gözlendi |
| Dünya görünümü | rıhtımda kargo gemisi (vinç yanında), rıhtımdaki yük yığını (10 birim = 1 kasa), seferde gemi batıya açılır ve döner. | tarayıcıda gözlendi |
| Sade deniz (düşük kalite) | `buildWestCoast`: düşük kalitede batı denizi gölgelendirici yerine köşe renkli tek düzlem (sığ→derin); rıhtım önünden başlar. | tarayıcıda gözlendi |
| Dokunma hedefleri | Liman paneli 667×375 ve 896×414'te 44 px altı kontrol 0 | tarayıcıda gözlendi |
| Fiziksel cihaz | **yapılmadı** — kullanıcı telefonda deneyecek | harici bağımlı |

## Tarayıcı kanıtı (`tools/kanit/port_shot.cjs`, gerçek düğmelerle)
Kuruluş → depo → yol → Liman sekmesi → *Limanı aç* → 2× *rıhtıma gönder* → 20 birim rıhtımda → *Gemiyi şimdi kaldır* → dönüş:
`voyages 1 · revenue $192 · nakit farkı +$102 (= 192 − 90 sefer ücreti)` · konsol hatası 0.
**Test kısayolları (açıkça):** seviye 2'ye çekildi, nakit ≥$4.000 ve depoda 30 ham gıda verildi; süre `sim.step` döngüsüyle ilerletildi; oyun duraklatılmış halde çekildi.
Görseller: `docs/kanit/3.30.0/` (G0 sade deniz, G1–G3 panel, G4 rıhtımda gemi + yük, G5 kalkış, G6 denizde, G7 ödendi, G9 telefon boyutu).

## Performans (`tools/kanit/perf.cjs`, 896×414, SwiftShader — cihaz değil; oyun burada otomatik **düşük** kaliteyi seçiyor)
| Sürüm | FPS | En kötü kare | Çizim çağrısı | Üçgen |
|---|---|---|---|---|
| 3.29.0 | 13.4 | 108 ms | 109 | 151 k |
| 3.30.0 | 17.6 | 77 ms | 109 | 150 k |
PERF-324-01 hâlâ **açık**: gerçek telefonda ölçülmedi.

## Ekonomi notu (uydurma yok, oyunun kendi sabitleri)
Hava: 20 birim, ×2.2, ücret $60, 150 s. Gemi: en çok 60 birim, ×1.6, ücret $90, 300 s. Birim başına hava kazançlı; gemi aynı sürede daha çok stok taşır (300 s'de 60'a karşı 40 birim).

## Test
typecheck temiz · vitest **66 dosya / 459 test geçti** (yeni `tests/port330.test.ts`: 2 tohumla tam zincir kamyon→depo→rıhtım→gemi→ödeme, ara kayıtlar; yalnız kıyı, rezerve stok, bozuk kayıt onarımı, eski kayıt).

## Devir kaydı
- Yeni: `src/sim/port.ts`, `src/ui/PortPanel.tsx`, `tests/port330.test.ts`, `tools/kanit/port_shot.cjs`, `tools/kanit/port_mobile.cjs`.
- Değişen: `sim.ts` (tickPort), `save.ts` (sanitizePort), `types.ts` (port?), `Operations.tsx` (Liman sekmesi), `game.ts` (görünüm 'port'), `renderer.ts` + `worldRenderer.ts` (gemi, yük, sade deniz), `icons.tsx` + `handIcons.generated.ts` (yalnız `Ship` eklendi; diğer ikonların çizimi korunsun diye üretici yeniden çalıştırılmadı), `styles.css`, i18n.
- Açık riskler: PERF-324-01 (cihaz), liman tek depoya bağlı (ikinci liman yok), gemi rotası görsel (sim'de konum yok), bayat Python e2e, gece köy ışıkları.
