# 3.6.0 — Kargo Jam kaldırıldı · yeni ekonomi modeli (çevrimdışı hat geliri, günlük siparişler, kredi)

Tarih: 01.11.2026 · build 20 · kayıt biçimi **v12** (v11'den otomatik geçiş).

## Basitçe ne değişti

- **Kargo Jam yok.** Oyun yeniden doğrudan şehir/lojistik oyunuyla açılır. Ayrı bulmaca modu, 200 bölüm, mahalle
  ekranı ve üç Jam reklam yeri koddan çıkarıldı. Telefonda 3.5'ten kalan `cd.mode` / `cd.jam.v1` verisi silinmedi,
  sadece okunmuyor. Şehir kayıtları hiç etkilenmedi.
- **Sen yokken hatların kazanır.** Oyunu kapatıp en az 10 dakika sonra döndüğünde "Sen yokken" penceresi çıkar.
  Tutar, son oyun günlerinde market/eğlence/geri dönüşüm/şehir gelirinden kalan netin küçük bir payıdır. En çok 8 saat
  sayılır. İstersen reklam izleyip ikiye katlarsın; izlemezsen ya da reklam yarıda kalırsa normal tutar yine verilir.
- **Her gün 3 sipariş.** Sözleşmeler › Açık sekmesinin en üstünde. "4 sözleşme teslim et", "hatlarınla 6 sefer yap"
  gibi kısa hedefler. Bitince "Topla". Üçü de bitince seri bonusu; her gün üst üste yaparsan bonus büyür (7 güne kadar).
- **İflas yerine banka.** Şirket › Finans'ta kredi çekebilirsin (%10 faiz, 8 günlük taksit). Nakit iki gün üst üste
  eksi kalırsa oyun bitmez: banka açığı kapatan acil kredi verir (%20 faiz). Sadece borç limitin çok üstüne çıkarsa
  şirket iflas eder.

## Tasarım notu (cd-game-designer)

### 1) Çevrimdışı hat geliri — `src/sim/offline.ts`, `OFFLINE`

| Kural | Değer | Gerekçe |
|---|---|---|
| Pasif net (gün sonu) | market_sales + fun_tickets + recycling + city_tax + wholesale(−) − aktif hat araçlarının günlük gideri | Oyuncunun **kurduğu düzenin** sözleşme kabul etmeden ürettiği net. Sözleşme ödemesi sayılmaz. |
| Ortalama | EMA, yeni gün ağırlığı 0.5 | 1–2 günde oyuncunun düzenine uyar |
| Saatlik oran | ortalama × 0.25 | |
| Tavan | 8 gerçek saat → en çok **2 günlük pasif net** | Aynı 8 saat oyunda ≈ 40 oyun günü eder; çevrimdışı ≈ %5. Aktif oyunu geçmez. |
| Asgari süre | 10 dk | Kısa geçişlerde pencere çıkmaz |
| Koşul | en az bir aktif ve çalışan hat (running / waitingStock / destFull / backhaul) | "Hat geliri" adı dürüst kalsın |
| Reklam | ×2, isteğe bağlı, tek seferlik rewardId | Reklam başarısızsa ×1 verilir (teklif kaybolmaz) |

Ölçüm (birim akış testi, gerçek hat + gerçek simülasyon, 3 oyun günü): pasif ortalama ≈ 3.019/gün → saatte ≈ 755,
8 saatte ≈ 6.000 (reklamla 12.000). Karşılaştırma: kamyon 19.000, başlangıç nakdi 8.000.

Bilinen basitleştirme: hat araçlarının mesafe gideri (`distance`) sözleşmelerle aynı kalemde tutulduğu için pasif nete
düşülmüyor. Oran zaten düşük (%25/saat) tutuldu; gerçek oyuncu verisiyle yeniden ayarlanmalı.

Takılma/çözüm: hat yoksa Finans'taki "Çevrimdışı hat geliri" satırı "en az bir çalışan dağıtım hattı gerekir" der;
ilk tam oyun günü dolmadıysa "bir tam oyun günü çalışınca hesaplanır" der.

Güvenlik: saat kaynağı oyun katmanı (simülasyon gerçek saate bakmaz). Teklif kayda yazılır (`pending`): yeniden yüklemek
ikinci kez üretmez, ard arda dönüşler 8 saat tavanını büyütmez, saat geri alınırsa hiçbir şey verilmez. Oyundayken her
kayıtta ve arka plana geçişte "son görülme" güncellenir.

### 2) Günlük sipariş panosu — `src/sim/orders.ts`, `ORDERS`

| Tür | Hedef | Ödül (seviye 1) | Açılma |
|---|---|---|---|
| deliver: sözleşme teslim et | 3–6 | 600 + 40 XP | baştan |
| early: erken teslimat | 2–3 | 700 + 50 XP | baştan |
| line_trips: hat seferi | 4–8 | 600 + 40 XP | en az bir hat |
| sales: market/eğlence satışı | max(800, pasif ort. × %60) | 700 + 50 XP | oyuncunun marketi/eğlence merkezi |
| express: ekspres sözleşme | 1–2 | 900 + 60 XP | seviye 3 |

- Gün = cihazın yerel takvim günü. Siparişler gün + şehir tohumundan seçilir (aynı gün aynı şehirde aynı).
- Hedef seviyeyle aralığın üst ucuna yaklaşır; ödül × (1 + 0,15·(seviye−1)).
- Gün başına en çok 3; açık tür sayısı azsa (yeni oyun) 2 sipariş.
- İlerleme siparişin açıldığı andaki sayaçtan sayılır (sipariş öncesi işler sayılmaz).
- Seri bonusu: 800 + 200 × min(seri, 7). Seri ardışık günde artar, gün atlanırsa 1'den başlar.
- Gün dönünce tamamlanmış ama toplanmamış ödül kendiliğinden verilir (oyuncu cezalandırılmaz).
- Takvim geri alınırsa mevcut siparişler korunur, yeni sipariş üretilmez.

Takılma/çözüm: türler yalnız oyuncunun yapabildiği işlerden seçilir; hat yoksa hat siparişi, marketi yoksa satış siparişi gelmez.
HUD'daki Sözleşmeler rozeti toplanmaya hazır sipariş varken "2✓" gösterir.

### 3) Banka kredisi (iflas yerine) — `src/sim/loan.ts`, `LOAN`

| Kural | Değer |
|---|---|
| Limit | max(5.000, nakit dışı varlık × 0,5), en çok 40.000; 1.000'e aşağı yuvarlanır |
| Seçenekler | limitin %25 / %50 / %100'ü; tek açık borç |
| Faiz | %10, çekilirken borca yazılır |
| Taksit | borç ÷ 8, her gün sonu (giderlerden sonra, nakit kontrolünden önce) |
| Muhasebe | anapara girişi/ödemesi **kâr/gider sayılmaz** (defterde ayrı satır); yalnız ödenen faiz payı gider |
| Erken kapatma | kalan anapara ödenir, kalan faiz silinir |
| Eksi nakit | 1. gün uyarı (+ "Banka" kısayolu) · 2. gün acil kredi: açık + 2.000 (500'e yukarı), faiz %20, borca eklenir |
| İflas | yalnız toplam borç limit × 1,5'i aşacaksa (eski kural, nadir) |
| Şirket değeri | borç düşülerek (kredi "şirket değeri" hedefini şişirmez) |

## Kayıt

- v12: `offline`, `orders`, `loan` alanları. v11 ve öncesi açılır; alanlar boş başlar, bozuk değerler sıfırlanır
  (`sanitize*`). Kazanılmış para, ilerleme ve sahiplik değişmez.
- 3.5'te iflas etmiş (bankrupt) eski kayıt iflas durumunda kalır; geriye dönük kurtarma yapılmadı.

## Devir kaydı

| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 01.11.2026 · 3.6.0 (build 20) · kayıt v12 |
| İstek | Kargo Jam'i kaldır; ekonomi modeline çevrimdışı hat geliri, günlük sipariş panosu ve iflas yerine kredi ekle |
| Uygulanan roller | orchestrator → game-designer → engineer → test-engineer → mobile-a11y → reality-checker; **tek oturumda sırayla uygulandı, ayrı ajan çalıştırılmadı** |
| Kaldırılan | `src/puzzle/**`, `src/ui/jam/**`, `src/assets/jam-levels.json`, `tools/gen-levels.ts`, `tests/jamRules.test.ts`, `tests/e2e/jam_v1.py`, 53 `jam.*` metni (tr/en), 3 Jam reklam yeri, Klasik menüdeki "Kargo Jam'e dön" |
| Yeni dosyalar | `src/sim/offline.ts`, `src/sim/orders.ts`, `src/sim/loan.ts`, `src/ui/Economy36.tsx`, `tests/economy36.test.ts`, `tests/economy36_flow.test.ts`, `tests/e2e/economy_v36.py`, bu belge |
| Değişen dosyalar | `src/main.tsx` (tek mod) · `src/config/balance.ts` (OFFLINE, ORDERS, LOAN) · `src/sim/sim.ts` (SAVE_VERSION 12, yeni alanlar, şirket değeri − borç) · `src/sim/economy.ts` (taksit, ortalama, acil kredi, satış sayacı) · `src/sim/save.ts` (v12) · `src/sim/types.ts` · `src/sim/contracts.ts`, `src/sim/lines.ts` (sayaçlar) · `src/game/game.ts` (dönüş akışı, sipariş yenileme, kredi/ödül eylemleri) · `src/ui/{ContractsPanel,CompanyPanel,Hud,Overlays,MainMenu}.tsx` · `src/ui/styles.css` · `src/services/ads/AdService.ts` (`offline_double`) · `src/services/AnalyticsService.ts` (4 yerel olay) · `src/i18n/tr.ts`, `en.ts` (60 metin) · `tests/depotWorks.test.ts` (sabit 11 → `SAVE_VERSION`) · `scripts/e2e.mjs` |
| Gerçekten çalıştırılan testler | `npx vitest run` → **339/339** (40 dosya; 3.5'e göre −7 Jam testi, +14 yeni) · `tsc --noEmit` → hatasız · `npm run build`, `build:single` → başarılı · `version-sync --check` → 3.6.0 (20) tutarlı · e2e 1. çalıştırma (`--changed`, 18 paket): 17 paket tam geçti (ui_blocking 25/25, boot_resilience 12/12, truck_forklift 13/13, v20_actions 46/46, ui_v20 132/132, bolum1_success 63/63, bolum2_success 66/66, paket1_v18 25/25, paket1_acceptance 32/32, touch_regression 26/26, rotation_scenarios 21/21, mobile_stability 16/16, mobile_v19 14/14, camera_gestures 12/12, save_slots 20/20, audio_scape 6/6, **economy_v36 38/38**), living_city **22/23** · 2. çalıştırma (3.6.0 son derleme): economy_v36 38/38, boot_resilience 12/12 (özet `docs/e2e-summary-3.6.0.json`) |
| living_city 22/23 | Kalan madde: "yükledikten sonra araç konumu aynı" — araç yüklemeden sonraki ilk karelerde 0,48 hücre ilerliyor (sınır 0,05). **3.5.0'ın kendi HTML'i ile aynı test bu ortamda aynı biçimde kaldı** (0,48 hücre); yani bu değişiklikten gelmiyor, testin zamanlamasına bağlı. Düzeltilmedi (görev dışı) → sonraki iş |
| Çalıştırılmayanlar | Değişikliğin dokunmadığı 7 e2e paketi (water_motion, v20_life, phase1_city, collections_v19, parking_lots, depot_district, world_v34) · gerçek cihaz testi (cihaz yok) |
| Test kısayolları | Birim: hat durumu ve gün ortalaması bazı testlerde doğrudan yazıldı; nakit doğrudan eksiye çekildi; sipariş sayaçları doğrudan artırıldı. Akış testi: inşaat anında biter, depo stoğu doğrudan verilir/tazelenir. e2e: aynı sayaç/hat/ortalama kısayolları, "son görülme" 3 saat geri alınır, gün sonu `sim.step` döngüsüyle getirilir, sahte reklam |
| Durum | kodda var · emülasyonda test edildi · **cihazda doğrulanmadı** · mağazaya gönderilmedi |
| Açık riskler | Değerler gerçek oyuncuyla denenmedi · telefonda dikey ekranda şehir oyunu yine "yan çevir" kartı gösterir (Jam dikeydi) · 4 yeni analitik olayı yalnız cihazdaki tamponda (uzak listeye eklenmedi) · iflas etmiş eski kayıtlar kurtarılmıyor |
| Sonraki iş | 1) Telefonda deneme 2) Değer ayarı (çevrimdışı oran, sipariş hedefleri) gerçek oyuncu verisiyle 3) Gerçek reklam akışında `offline_double` 4) Bildirim: "siparişlerin yenilendi / hatların 8 saati doldurdu" 5) Telefonda dikey oynanış kararı 6) living_city yükleme testinin zamanlamasını düzelt (yüklemeden hemen sonra duraklat veya sınırı süreye bağla) |
