# Cargo District — ana belge indeksi (tek yetkili dizin)

Bu dosya projenin **tek indeksidir**. Ürün talimatı kullanıcının ana brifidir (proje dışında, tek kalır). Aşağıdaki kayıtlar
kodla birlikte güncellenir. Bir bilgi zaten başka bir belgede varsa burada yalnız bağlantı verilir; fiyat/formül tekrar yazılmaz.

## Tek yetkili kaynaklar
| Konu | Yetkili kaynak |
|---|---|
| Sürüm adı / build | `package.json` `version` + `release.json` `build` (`node scripts/version-sync.mjs --check`) |
| Denge, fiyat, ekonomi formülleri | `src/config/balance.ts`, `src/config/city.ts` (belgeler sayı kopyalamaz) |
| Mağaza ürün kapsamı | `src/config/products.json` + `src/config/catalog.ts` (fiyatsız; fiyat mağazadan) |
| Kayıt şeması ve geçişler | `src/sim/save.ts` (`SAVE_VERSION`), geçiş testleri `tests/save*.test.ts` |
| Ürün sözlüğü / metinler | `src/i18n/tr.ts` (kaynak), `src/i18n/en.ts` |
| Tasarım sistemi (renk, yazı) | `src/ui/coast.css` (Akdeniz paleti), `src/ui/toy.css` (rehber/oyuncak bileşenleri) |
| Varlık lisansları | `docs/LICENSES.md` |
| Ajan kuralları, komutlar, devir şablonu | `AGENTS.md` |
| Test matrisi (bu dönem) | aşağıdaki QA satırları + `tests/` |
| Sürüm notları | `docs/sprints/` (3.24.0'dan itibaren), daha eskiler `docs/V*_*.md`, `docs/SPRINT*.md` |

**Belge–kod farkı (kayıtlı):** `docs/ROADMAP.md` v1.8 tarihlidir; "hava kargo"yu uygulanmamış sayar, oysa kodda
(`src/ui/Operations.tsx`, `src/sim/logistics.ts`) bir hava bağlantısı/uçuş akışı vardır. Yol haritası PDF'i bu pakette verilmedi.
`dist-single/` içindeki eski derleme kaynak sayılmaz; her teslimde yeniden üretilir.

## Kayıtlar
| Kimlik | Başlık | Durum | Bağımlılık | Sürüm | Modül | Kanıt | Son doğrulama |
|---|---|---|---|---|---|---|---|
| PRD-324 | Kıyıdan kuruluş: depo → yol → ilk sevkiyat → makbuz | uygulandı · tarayıcıda gözlendi | — | 3.24.0 | sim/founding, game, ui, render | `sprints/SP-A_3.24.0_KURULUS.md` | 03.12.2026 |
| UI-04 | Şehir HUD: kuruluş sırasında tek görev çipi | uygulandı · tarayıcıda gözlendi | SYS-KURULUS | 3.24.0 | `ui/Hud.tsx` FoundingChip | `kanit/3.24.0/compare_a_start.png` | 03.12.2026 |
| UI-05 | İlk yol rehberi: köşe balonu, hazır başlangıç ucu, maliyet, onay/iptal | uygulandı · tarayıcıda gözlendi | SYS-YOL | 3.24.0 | `ui/Guide.tsx`, `game.focusFounding` | `kanit/3.24.0/14_road_plan.png` | 03.12.2026 |
| UI-25 | İlk depo yerleşimi: kıyıda önerilen yer, giriş oku, bağlantı önizlemesi | uygulandı · otomatik test geçti | SYS-KURULUS | 3.24.0 | `sim/founding.suggestFoundingDepot` | `tests/coastFounding324.test.ts` | 03.12.2026 |
| UI-26 | Sevkiyat makbuzu: brüt / bonus / masraf / net + sıradaki yatırım | uygulandı · tarayıcıda gözlendi | SYS-MAKBUZ | 3.24.0 | `ui/FirstReceipt.tsx` | `kanit/3.24.0/19_receipt.png` | 03.12.2026 |
| SYS-KURULUS | Kuruluş önerisi: giriş bölge yolu ucuyla aynı satır/sütunda, arası boş ve sahipli | uygulandı · otomatik test geçti | — | 3.24.0 | `sim/founding.ts`, `sim/city.suggestPlacement` | 6 seed testi | 03.12.2026 |
| SYS-YOL | L güzergâhında geçersiz köşe → geçerli köşe kendiliğinden | uygulandı · otomatik test geçti | — | 3.24.0 | `sim/city.preferredRoadFlip` | `tests/coastFounding324.test.ts` | 03.12.2026 |
| SYS-MAKBUZ | Makbuz kayıtlı sonuçtan, araç dönüşü bitince bir kez | uygulandı · otomatik test geçti | — | 3.24.0 | `sim/receipt.ts`, `game.tickReceipt` | birim + e2e | 03.12.2026 |
| ART-KIYI-W | Kuruluş kıyısı (aynalı Coast + deniz gölgelendiricisi `cdMirror`), iskele köyü | uygulandı · tarayıcıda gözlendi | — | 3.24.0 | `render/worldRenderer.buildWestCoast`, `render/seaShader.ts`, `render/water.makeSea` | `kanit/3.24.0/compare_c_far.png` | 03.12.2026 |
| ART-DEPO-MED | Akdeniz depo modeli (taş gövde, kiremit çatı, lacivert kepenk, yeşil panjur) | uygulandı · tarayıcıda gözlendi | — | 3.24.0 | `render/depotMed.ts` | `kanit/3.24.0/depot_near.png` | 03.12.2026 |
| SAVE-324 | Şema değişmedi; yeni şehirde `chapter.flags` içine `coast324` | otomatik test geçti | — | 3.24.0 | `sim/sim.newGameFounding` | eski şehirde bayrak yok testi | 03.12.2026 |
| BUG-324-01 | Rehber balonunun "Öğreticiyi geç" bağlantısı "Ata" düğmesini örtüyordu (dokunuş rehberi kapatıyordu) | düzeltildi · tarayıcıda gözlendi | — | 3.24.0 | `ui/Guide.tsx` | elementFromPoint ölçümü | 03.12.2026 |
| BUG-324-02 | Önerilen depo parsel köşesinde; iki L güzergâhı da geçersiz olabiliyordu (seed 99, 20260) | düzeltildi · otomatik test geçti | — | 3.24.0 | `sim/founding.ts` | 6 seed | 03.12.2026 |
| BUG-324-03 | Kuruluşta görev çipi "İlk yolunu yap" derken rehber "Depoyu yerleştir" diyordu | düzeltildi | — | 3.24.0 | `ui/Hud.tsx` | önce/sonra görüntü | 03.12.2026 |
| BUG-324-04 | Oyun içi pencere/çekmece başlıkları lacivert zeminde koyu yazı (okunmuyor) | düzeltildi · hesaplanan renk ölçüldü | — | 3.24.0 | `ui/toy.css` | rgb(255,245,220) | 03.12.2026 |
| BUG-324-05 | İlk makbuz dönüş masrafı yazılmadan açılıyordu (+$84 → +$71) | düzeltildi | — | 3.24.0 | `game.tickReceipt` | e2e | 03.12.2026 |
| QA-324-E2E | Eski e2e paketleri (guide_v38 6/24 kontrol, ui_blocking, save_slots) 3.23.0'da da aynı yerde kalıyor | açık (QA borcu) | — | 3.23.0→ | `tests/e2e/*.py` | `sprints/SP-A_3.24.0_KURULUS.md` §Test | 03.12.2026 |
| PERF-324-01 | Deniz gölgelendiricisi ekranı kapladığında SwiftShader'da ~12 FPS (3.23 doğu limanında da aynı) | açık · cihazda ölçülmedi | iPhone 11 | 3.24.0 | `render/seaShader.ts` | perf ölçümü | 03.12.2026 |

## 3.25.0 · Aşama B
- SYS-IZ-325 · `src/sim/journey.ts › shipmentTrace` — tek sevkiyat kimliği, sefer n/N, adım durumu, stok yetersizliği. Test: `tests/livingDepot325.test.ts`.
- UI-10/11/12 · `ShipmentTrace` (LivingDistrict.tsx) → Sözleşmeler/Aktif, bina-araç bilgisi; `DepotControl` rampa satırı.
- BUG-325-01 · şantiyede araç boşken "malzeme yolda" → `siteInbound` + `siteActivityText`.
- BUG-325-02 · rehber balonu açık panelin üstüne biniyordu → Guide.tsx panel boşluğu.
- Kayıt: `docs/sprints/SP-B_3.25.0_YASAYAN_DEPO.md`, kanıt `docs/kanit/3.25.0/`.

## 3.26.0 · Aşama C
- SYS-MAHALLE-326 · `src/sim/neighborhood.ts` (cityMetrics, parcelMetrics, land.since). SAVE-326: isteğe bağlı `land.since`, sanitize + geri alma. Test: `tests/neighborhood326.test.ts`.
- UI-06/18 · `BuildUI.tsx › ParcelImpact` (Arazi kartı).
- BUG-326-01 · rehber balonu arazi kartıyla çakışma.
- Kayıt: `docs/sprints/SP-C_3.26.0_BUYUYEN_SEHIR.md`, kanıt `docs/kanit/3.26.0/`.

## 3.27.0 · Aşama D
- SYS-HAVAKARA-327 · `src/sim/logistics.ts › airVsLand`; UI-15 `Operations.tsx › AirVsLand`. Test: `tests/regional327.test.ts` (kara→depo→hava aktarması, ara kayıt, tek ödeme).
- UI-16 Liman: işlevsel zincir yok → açıkça "görsel" etiketi; ertelendi.
- Kayıt: `docs/sprints/SP-D_3.27.0_BOLGESEL.md`, kanıt `docs/kanit/3.27.0/`.

## 3.28.0 · Aşama E
- QA-328-SES · `tests/atmosphere328.test.ts` (tek başlatma, askı birikimi, anında sessiz). Kanıt: `docs/kanit/3.28.0/E_grid.png`. Kayıt: `docs/sprints/SP-E_3.28.0_ATMOSFER.md`.

## 3.29.0 · Aşama F
- `src/game/adShield.ts` (ilk oturum reklam kalkanı), `tests/storeShield329.test.ts`; dokunma hedefleri ≥44 (toy.css); mağaza test etiketi kontrastı. Kayıt: `docs/sprints/SP-F_3.29.0_MAGAZA_MOBIL.md`, özet `docs/sprints/FINAL_3.24-3.29.md`.

## 3.30.0 · Aşama G
- SYS-LIMAN-330 · `src/sim/port.ts` (openPort, stageToQuay, sail, tickPort, sanitizePort); UI-16 `PortPanel.tsx` (Operasyonlar › Liman). Test: `tests/port330.test.ts`.
- PERF-330 · düşük kalitede sade batı denizi (`worldRenderer.buildWestCoast › liteSeaGeometry`).
- Kayıt: `docs/sprints/SP-G_3.30.0_LIMAN.md`, kanıt `docs/kanit/3.30.0/`.

## 3.31.0 · Anlatıcı Artie Sterling
- UI-NARRATOR-331 · `src/ui/Guide.tsx › Narrator, GuideIntro (comms-card), NewsCard`; SYS-NEWS-331 `src/sim/narratorNews.ts`. Test: `tests/narrator331.test.ts`.
- Görseller: `src/assets/narrator/` (≈27 KB). Kayıt: `docs/sprints/SP-H_3.31.0_ANLATICI.md`, kanıt `docs/kanit/3.31.0/`.

## 3.32.0 · Tarla ve arazi görünümü
- VIS-TARLA-332 · `worldRenderer.fieldTone`, `FIELD_TONES`; çayır lekeleri, harita dışı tarlalar, park zemini. Kayıt: `docs/sprints/SP-I_3.32.0_TARLA.md`, kanıt `docs/kanit/3.32.0/`.

## 3.33.0 · Oyuncu tarlaları
- SYS-FIELD-333 · `src/sim/fields.ts` (plantField, tickFields, placeSampleField, stripAutoFields), çizim `src/render/fieldsView.ts`, UI `BuildUI.tsx › FieldBar` (İnşa › Tarım). Test: `tests/fields333.test.ts`. Kayıt: `docs/sprints/SP-J_3.33.0_TARLA_OYUNCU.md`, kanıt `docs/kanit/3.33.0/`.

## 3.34.0 · Arayüz düzeni (UI-1)
- UI-INBOX-334 `Hud.tsx › Inbox`, `game.toggleInbox`; üst çubuk tek hız düğmesi; dikey inşa çubuğu; operasyon paneli iç kaydırma + dikey kamera; Artie dikey genişlik. Kayıt: `docs/sprints/SP-K_3.34.0_ARAYUZ.md`, kanıt `docs/kanit/3.34.0/`, betik `tools/kanit/ui_tour.cjs`.
- UI-SELCARD-335 `src/game/selectionCard.ts` (birincil/ikincil ayrımı, tek satır durum), `ActionMenu.tsx` bağlamsal kart, her bina önce kartla açılır (`game.select`). Kayıt: `docs/sprints/SP-L_3.35.0_UI2_SECIM_KARTI.md`, kanıt `docs/kanit/3.35.0/`, betik `tools/kanit/ui2_card.cjs`, test `tests/selcard335.test.ts`.
- FIX-GUIDE-3351 `Guide.tsx › targetVisible` (halka/ok yalnız görünen hedefte, balonun kendi düğmesine yok; teslimatta hız düğmesi yalnız duraklatılmışken) · FIX-CLOUD-3351 `weather.ts` gölge buluta bağlı. Kayıt: `docs/sprints/SP-L2_3.35.1_REHBER_OKU_BULUT.md`, kanıt `docs/kanit/3.35.1/`.

## 3.36.0 · SOS-1 paylaşım ve fotoğraf modu
- SOS-SHARE-336 `src/game/shareCard.ts › dailyShareText` (sonucu açık etmeyen emoji özeti), `DailyRoute.tsx › ShareResult`, `game.shareDaily`. SOS-PHOTO-336 `src/render/photoFrame.ts` (çerçeve yerleşimi ve çizimi), `renderer.capturePhoto / setLabelsHidden`, `game.startPhoto … endPhoto`, `src/ui/PhotoMode.tsx`, giriş duraklat menüsü. Kayıt: `docs/sprints/SP-M_3.36.0_SOS1_PAYLASIM_FOTO.md`, kanıt `docs/kanit/3.36.0/`, betik `tools/kanit/sos1_photo_share.cjs`, test `tests/sos1_336.test.ts`.
- Araç istemi: `docs/araclar/GPT_PROMPT_CD_STUDIO.md` (CD Studio: varlık/mekanik kataloğu, gruplama, dosya yükleme; ayrı geliştirilecek).

- [Rakip analizi ve geliştirme paketi (2026-12-07)](arastirma/RAKIP_ANALIZI_VE_GELISTIRME_PAKETI.md) · veri seti: `arastirma/CargoDistrict_Rakip_Analizi.xlsx` · sayfa: `arastirma/rapor.html`
