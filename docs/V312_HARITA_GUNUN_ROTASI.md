# 3.12 — Yeni harita düzeni, Günün Rotası, gün sonu raporu

Kaynak: `Cargo_District_Veri_Havuzu.xlsx` öncelik listesi (tek bakışta okunur harita, günlük ortak meydan okuma, "neden para kaybettim" raporu).
Roller sırayla: tasarım → uygulama → test → gerçeklik denetimi.

## 1. Harita düzeni 3 (yalnız yeni oyunlar)

| Ne | Nasıl |
|---|---|
| Nehir | Köprü çevresi düz, diğer yerlerde 0–3 hücre doğuya kıvrılır (`riverMeander`, `sim/world.ts`). Kıvrımın batı kıyısında kalan doğu hücreleri sazlık (kalıcı engel): Nehir Mahallesi'ne köprüsüz geçilemez. |
| Şehir dışı | Orman kütleleri, 4×3 renkli tarlalar (`crop` dekoru), çit/ağaç sınırları (`countryside`, `sim/decor.ts`). Hepsi kaldırılabilir; inşaatı engellemez. |
| Şehir içi | Park etmiş araba olasılığı ×0,4; tamamı asfalt otopark düzeni yok; ana bulvarlarda ağaç sırası. |
| Müşteriler | İş türüne göre renkli zemin (`PAD`, `render/worldRenderer.ts`). |
| Değişmeyen | Yollar, müşteri binalarının yeri, görevler. Eski kayıtlar düzen 1/2 ile açılır (`save.ts`). |

## 2. Günün Rotası

- `game/dailyRoute.ts` (saf mantık), `ui/DailyRoute.tsx`, `game.ts` (`startDaily`, `beginDaily`, `tickDaily`).
- Tohum = tarih anahtarının (YYYY-AA-GG, cihaz saati) FNV-1a özeti; aynı gün aynı şehir.
- Süre 1 oyun günü; gün kapanışı (günlük giderler) işlendikten sonra biter.
- Puan = kâr + teslimat × 100 − başarısız iş × 150 (en az 0).
- Kayıt yuvasına yazmaz. Kişisel en iyi + gün serisi `cd.daily` anahtarında.
- **YOK:** küresel skor tablosu (sunucu gerekir). Cihaz saati değiştirilerek başka günün şehri açılabilir; sunucusuz sürümde kabul edildi.

## 3. Gün sonu raporu

Gün özeti kartına en büyük 2 gelir + 2 gider kalemi ve tek cümlelik neden eklendi (`dayReport`, `sim/economy.ts`).
Öncelik: başarısız iş > teslimat yok > yatırım günü > sabit gider > boşta filo > erken teslim yok > iyi gün.

## Testler (gerçekten çalıştırılan)

| Test | Sonuç |
|---|---|
| `tsc --noEmit` | temiz |
| vitest (tümü) | 386/386 (49 dosya); yeni: `map312` 7, `daily312` 6, `dayReport312` 3 |
| e2e `v312_daily` (yeni, TR+EN) | 22/22 |
| e2e `phase1_city` | 26/26 |
| e2e `bolum1_success` | 63/63 |
| e2e `guide_v38` | 24/24 |
| e2e `v311_overlap` / `v311_city` | 28/28 · 14/14 |
| e2e `save_slots` | 20/20 |
| e2e `economy_v36` | 38/38 (gün raporu eklendikten sonra) |

E2E: Chromium + SwiftShader, 844×390. **Gerçek cihaz testi değildir.**

**ÇALIŞTIRILMAYAN:** `--changed` planındaki 23 paketin kalanı (water_motion, world_v34, parking_lots, bolum2_success, ui_v20, touch_regression, rotation_scenarios, mobile_stability, mobile_v19, camera_gestures, audio_scape, ui_blocking, v20_actions, v310, boot_resilience ilk turda 12/12 geçti). `water_motion` 15 dakikada bitmedi, durduruldu; neden bilinmiyor (yük mü, yeni nehir mi ayrılmadı).
İlk paralel turda `phase1_city` ve `bolum1_success` ekran görüntüsü zaman aşımına düştü; tek başına yeniden çalıştırılınca geçti (3 tarayıcı aynı anda yazılım GPU'da).

**İŞARETLİ kısayollar:** `v312_daily` gün sonu için saati bitişin 1 sn öncesine atlatır ve kasaya +2000 yazar.

**Performans (emülasyon, başlangıç görünümü):** üçgen düşük kalite 313.881 → 316.994, orta 544.700 → 594.621; çizim çağrısı 229 → 242 / 443 → 469. Cihazda ölçülmedi.

## Durum sözcükleri

- Kodda var: harita düzeni 3, Günün Rotası, gün sonu raporu.
- Emülasyonda test edildi: yukarıdaki tablo.
- Cihazda doğrulandı: **hiçbiri**.
- Unity: **alınmadı**.

## DEVİR_KAYDI #15

Commitler: `3.12 map layout 3`, `3.12 Daily Route`, `3.12 day report`.

Sonraki adımlar:
1. Kalan e2e paketleri (özellikle `water_motion`, `bolum2_success`) tek tek çalıştırmak.
2. Günün Rotası'nı gerçek oyunla denemek: 12 dakikada puan anlamlı mı, başlangıç parası yeterli mi.
3. İlk 15 dakika yeniden kurgusu (3 dk içinde ilk teslimat).
4. Küresel skor tablosu (sunucu kararı gerekir).
5. Unity'ye taşıma.
