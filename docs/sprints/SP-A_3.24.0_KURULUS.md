# SP-A · 3.24.0 (build 34) · Aşama A — Kuruluş
03.12.2026 · kayıt şeması değişmedi (v15, harita düzeni 6) · kaynak: 3.23.0 ZIP

## Oyuncu eskiden ne yapamıyordu → şimdi ne yapabiliyor → nereden dener?
| Eskiden | Şimdi | Nereden |
|---|---|---|
| Ana menüdeki Akdeniz limanını oyunda göremiyordu: yeni şehir kıyıdan ~80 hücre uzakta, düz tarlalar arasında başlıyordu; liman "şehir sınırı dışında" | Yeni şehir **kıyıdan başlar**: başlangıç parselinin batısında deniz, kumsal, taş iskele, Akdeniz evleri, pazar, vinç, demirli tekneler, açıkta gemiler ve fener | Ana menü → Yeni Şehir |
| İlk depo parselin uç köşesine öneriliyordu; bazı tohumlarda iki L güzergâhı da geçersizdi ("Bu arazi senin değil") | Depo iskelenin yanına, girişi bölge yolu ucuna **düz bakacak** şekilde önerilir; yol aracı başlangıç ucunu depo girişine koyar; oyuncu yalnız yol ucuna dokunur, **$280** maliyeti görür, onaylar | Görev çipi "Göster" veya rehberin düğmesi |
| L güzergâhı geçersizse oyuncu "çevir" düğmesini bulmak zorundaydı | Geçersiz köşe yerine geçerli köşe kendiliğinden seçilir (elle çevirme sürer) | Her yol çiziminde |
| Görev çipi "İlk yolunu yap" derken rehber "Depoyu yerleştir" diyordu; rehber balonu harita ortasını örtüyordu | Kuruluş boyunca tek görev: **Kuruluş 1/2 Depoyu yerleştir → 2/2 Depoyu bölge yoluna bağla**; rehber sol üst köşede | HUD |
| "Ata" düğmesine dokunmak, üstüne binen rehberdeki **Öğreticiyi geç** bağlantısına gidiyordu | Rehber balonu hedefin boş tarafına, sığacağı genişlikte yerleşir | Sözleşmeler → Aktif → Ata |
| Kabulden sonra Aktif sekmesine elle geçmek gerekiyordu | Rehberli ilk teslimatta kabul edilen iş Aktif sekmesinde açılır; Ata → panel kapanır, **kamera minibüsü yakından izler**, kasadaki yük plakası görünür | İlk teslimat |
| Kazanç yalnız Sözleşmeler panelinin içinde, dönüş masrafı yazılmadan görünüyordu | Minibüs depoya dönünce **makbuz** açılır: brüt ödeme, erken teslim bonusu, yol masrafı, net katkı; günlük gider ayrıca. Ardından **sıradaki yatırım**: İlk evi kur / Komşu parseli al / Yeni teslimat — gerçek fiyat ve "bütçe yeterli/eksik" | İlk teslimat sonu |
| Depo kırmızı tuğla garaj kutusuydu | Kıyı şehrinde varsayılan depo **Akdeniz deposu**: açık taş, kiremit kırma çatı, lacivert çelik kepenkler, yeşil panjur, rampa (ücretli "modern" görünüm aynen) | Haritada depo |
| Oyun içi pencere başlıkları lacivert üstünde koyu yazıydı | #FFF5DC krem başlık | Tüm paneller |

## Ekran eşlemesi (bu aşamada dokunulanlar)
| Pano / sahne | Mevcut bileşen | Korunan davranış | Görünür değişiklik | Kabul kanıtı |
|---|---|---|---|---|
| Pano 5 · Şehir HUD (04) | `Hud.tsx` | Değerler simülasyondan | Kuruluş çipi; orta alan açık | `compare_a_start.png` |
| Pano 5 · İlk Yol (05) | `Guide.tsx`, `BuildUI.tsx` | Önizleme/onay/iptal; iptal ücretsiz | Hazır başlangıç ucu, köşe rehber, otomatik geçerli köşe | `14_road_plan.png`, birim test |
| Pano 4 · Depo/ilk depo (25) | `founding.ts`, `depotMed.ts` | Yalnız onaylı yere kurulur; başlangıç paketi bir kez | Kıyıda öneri + Akdeniz deposu | `12_depot_ghost.png`, `depot_near.png` |
| Sevkiyat makbuzu (26) | `FirstReceipt.tsx`, `receipt.ts` | Kayıtlı tutarlar | Brüt/bonus/masraf/net ayrı + yatırım seçimi | `19_receipt.png` |
| Pano 1 görsel kimlik | `worldRenderer.buildWestCoast` | Simülasyon/kayıt etkilenmez | Kıyı + iskele köyü | `compare_c_far.png` |
Görsellerdeki sahte sayılar, pano numaraları ve temsili para birimleri oyuna taşınmadı (para birimi oyunun mevcut `$` biçimi).

## Kabul tablosu
| Madde | Uygulandı | Otomatik test | Tarayıcıda gözlendi | Fiziksel cihaz | Harici erişim | Ertelendi |
|---|---|---|---|---|---|---|
| Kıyıdan başlangıç (yalnız yeni şehir) | ✔ | ✔ bayrak testi | ✔ 896×414 | ✘ | — | — |
| Depo önerisi → tek düz yol | ✔ | ✔ 6 seed | ✔ | ✘ | — | — |
| Yol önizle/iptal/onay; maliyet bir kez | ✔ (mevcut + iyileştirme) | ✔ | ✔ | ✘ | — | — |
| Gerçek yükle ilk sefer, ara kayıttan sürme | ✔ | ✔ (yolda kaydet/yükle) | ✔ 10 ham gıda | ✘ | — | — |
| Makbuz brüt≠net, günlük gider iki kez düşülmez | ✔ | ✔ | ✔ | ✘ | — | — |
| Sıradaki yatırım seçimi | ✔ | — | ✔ | ✘ | — | — |
| Akdeniz deposu | ✔ | — | ✔ yakın/arka | ✘ | — | — |
| Dikey açılış, yol çizerken döndürme | mevcut (3.23) | — | bu turda koşulmadı | ✘ | — | B/F'de |

## Test (bu turda gerçekten çalıştırılan)
- `npm run typecheck` → başarılı. `npx vitest run` → **60 dosya / 442 test geçti** (3.23.0 kendi koşumum: 59/433; yeni `tests/coastFounding324.test.ts` 9 test).
- `node scripts/version-sync.mjs --check` → 3.24.0 (34). `npm run build:single` → tek HTML 6,915 kB (3.23.0: 6,900 kB). `git diff --check` temiz.
- Oynanış (Node Playwright, Chromium + SwiftShader, 896×414, dokunmatik emülasyon; **gerçek cihaz değil**): yeni şehir → 3 tanışma balonu → Depoyu yerleştir → Onayla → İlk yolu çiz → (yol ucu) → Onayla → Sözleşmeler → Kabul et → Ata → teslim → makbuz. Sonuç: yol $280, görev ödülü +$300, sefer net +$71 (ödeme $114 + bonus $17 − masraf $60), **duvar saati ~70 sn**, 0 sayfa hatası. Betik: `tools/founding_play.cjs` (proje dışında, devir paketinde).
- **Kısayollar (açıkça):** haritadaki yol ucu noktası `game.toolTap` ile verildi (ışın izleme yerine); teslim sırasında oyunun kendi 4× hız düğmesi kullanıldı; Playwright rehberin animasyonlu düğmesine `force` ile dokundu. Para/zaman hilesi, hazır kayıt yok. İnsanlı, kısayolsuz koşu yapılmadı → 3 dakikalık hedefin insan ölçümü **yok**.
- Python e2e: `guide_v38` 18/24, `ui_blocking` ve `save_slots` hata ile durdu — **3.23.0 temel derlemesinde de aynı yerlerde** (karşılaştırmalı koşu). 3.19 kuruluş akışından beri güncellenmemiş eski beklentiler (ör. hazır depo varsayımı). Bu aşamada düzeltilmedi → QA-324-E2E.
- Performans (aynı kayıt/kamera/kalite, SwiftShader): başlangıç parseli görünümü 3.23.0: 45 çizim / 25.9 FPS; 3.24.0: 109 çizim / 13 FPS (köy birleştirmesinden önce 360). Doğu limanı görünümünde 3.23.0 da 74 çizim / 12.5 FPS → FPS düşüşü deniz gölgelendiricisinin piksel maliyeti; iPhone 11'de ölçülmedi (PERF-324-01).

## Kalan riskler
1. PERF-324-01: deniz gölgelendiricisi + ikinci deniz düzlemi; düşük kalitede sadeleştirme yok. Cihaz ölçümü gerekli.
2. Kıyı yalnız görsel: iskele henüz oynanabilir liman değil (UI-16 Aşama D). Oyuncuya "faaliyet" geliri yazılmaz.
3. Eski e2e paketleri kuruluş akışına göre güncellenmeli.
4. Kumsal kıyı eğrisi parsel dışında harita içine ~0.6 hücre girebilir (yalnız görsel).

## İlk sonraki iş (Aşama B · Yaşayan depo)
UI-10/11/12: tek sevkiyat kimliğini raf → forklift → rampa boyunca izleyen depo içi görünüm; 16 malzeme / kapasite 10 kısmi teslim
senaryosunun e2e'si; ara kayıttan sürme. Başlangıç: `src/ui/DepotControl.tsx`, `src/sim/depotControl.ts`, `src/render/OperationsScene.ts`.
