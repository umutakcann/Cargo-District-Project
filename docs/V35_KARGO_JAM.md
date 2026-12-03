# 3.5.0 — Kargo Jam prototipi (yeni ana mod)

Plan belgesi: "Cargo District — Büyüme Araştırması ve Köklü Değişiklik Planı" (Yön B: lojistik bulmaca + şehir meta).
Kullanıcı kararları: Yön B · telefonda dikey, tablet/PC yatay · eski kayıtlar ayrı "Klasik mod" · hemen prototip.

## Ne değişti (basitçe)

- Oyun artık açılınca **Kargo Jam** ile başlar. Menü yok, ilk dokunuşta Bölüm 1 açılır.
- Kurallar:
  - Izgarada renkli koliler durur. Rampaya yolu açık koliye dokunulunca koli taşınır.
  - Rampadaki kamyonla aynı renkteyse kamyona yüklenir, değilse rampadaki boş yuvalara (5 palet) park eder.
  - Kamyon 3 koliyle dolunca gider. Sıradaki kamyon, rampada bekleyen kendi rengindeki kolileri kendiliğinden alır.
  - Rampa dolarsa bölüm kaybedilir.
- Bölümler:
  - 1–3 elle yapıldı, öğretici metinleri var.
  - 4–200 önceden üretildi ve her biri çözücüyle "çözülebilir" diye denetlendi (`src/assets/jam-levels.json`). Zorluk adım adım artar; her 10. bölüm daha zordur.
  - 200'den sonrası oyun içinde üretilir.
- Ödüller:
  - Yıldız: rampada en az koli bekletme ile 3 yıldız.
  - Para: 10 + 5·yıldız.
  - Günlük giriş serisi.
- Güçlendirmeler:
  - Vinç: istediğin koliyi alır (para ya da ödüllü reklam).
  - +2 yuva ile devam (reklam ya da 90 para).
  - Kazanınca parayı ikiye katlama (reklam).
- **Mahalle (meta).** Yıldızlarla 11 proje sırayla açılır: depo → evler → market → park → okul → klinik → itfaiye → otel → meydan → AVM → liman.
  - Binalar oyunun kendi modelleri.
  - Sıradaki arsada şantiye çiti, binanın yarı saydam silueti ve süzülen sarı yıldız var.
  - Açılmamış arsalar düz, kenarlı yeşil parseller.
- **Klasik mod.**
  - Eski şehir kurma oyunu ve kayıtları hiç değişmedi; ana ekrandaki "Klasik mod" bağlantısıyla açılır.
  - Klasik menüde "Kargo Jam'e dön" düğmesi var.
  - Kargo Jam ilerlemesi ayrı anahtarda tutulur (`cd.jam.v1`).

## Yapıldı / test edildi / kalan

| Konu | Durum |
|---|---|
| Kurallar, 200 bölüm, çözücü, kayıt | kodda var · birim testte (`tests/jamRules.test.ts`, 7 test) |
| Dikey oynanış, kazanma, kaybetme, test reklamı ile devam, mahalle inşası, kalıcılık, Klasik mod geçişi, yatay oynanış | emülasyonda test edildi (`tests/e2e/jam_v1.py`, Chromium + SwiftShader; gerçek cihaz değil) |
| Klasik modun bozulmadığı | emülasyonda test edildi (ui_blocking, save_slots, boot_resilience, world_v34, living_city) |
| Grafik (WebGL) olmayan cihaz | test bir açık buldu: Kargo Jam hata kartı göstermiyordu (boot_resilience 7/8). Düzeltildi: grafik yoksa ya da Jam sahnesi başlamazsa Klasik modun hata kartı ("Yeniden dene", "Düşük grafikle dene") açılır → 12/12 |
| Gerçek telefon/tablet | **yapılmadı** — cihazda doğrulanmadı, FPS ölçülmedi |
| Gerçek reklam (AdMob) ve izin (UMP) akışı Kargo Jam için | **kalan** — şimdilik yalnız "Test reklamı (simülasyon)" |
| Analitik olayları (bölüm başladı/bitti, kayıp nedeni, reklam) | **kalan** |
| Yarış etkinliği, günlük görevler, bildirimler | **kalan** (plan belgesinde sıradaki adım) |
| Plan belgesinde açık iki karar: web test kanalı, oyunun adı | **kalan** — kullanıcı kararı |

## Test kısayolları (açıkça)

- e2e'de hangi koliye dokunulacağını **çözücü seçer**. Dokunma, animasyon, kural ve sonuç ekranı gerçektir; "düşünme" kısmı kısaltılmıştır.
- Kaybetme senaryosu için Bölüm 10 doğrudan açılır (`__jam.start(10)`).
- `?debug=1` tek başına verilirse eski e2e paketleri bozulmasın diye Klasik mod açılır; `?mode=jam|classic` modu zorlar.
- `window.__jam` yalnız geliştirme derlemesinde ve `?debug` ile vardır.

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 29.10.2026 · 3.5.0 (build 19) · Klasik kayıt biçimi değişmedi; Kargo Jam kaydı v1 (`cd.jam.v1`) |
| İstek | Oyunu yüksek indirme alabilecek bir yapıya köklü biçimde çevirmek; seçilen Yön B'nin oynanabilir prototipi |
| Uygulanan roller | orchestrator → game-designer → engineer → qa → reality-checker; sırayla tek oturumda uygulandı, **ayrı ajan çalıştırılmadı** |
| Değişen dosyalar | `src/puzzle/rules.ts` (kurallar) · `src/puzzle/levels.ts` (üretici, çözücü, kodlama) · `tools/gen-levels.ts` + `src/assets/jam-levels.json` (200 bölüm) · `src/puzzle/progress.ts` (ayrı kayıt, projeler, günlük ödül) · `src/puzzle/JamScene.ts` (3B bölüm sahnesi, kamera) · `src/puzzle/CityDiorama.ts` (mahalle) · `src/ui/jam/JamApp.tsx` + `jam.css` (arayüz) · `src/main.tsx` (mod seçimi; WebGL yoksa hata kartına düşüş) · `src/ui/MainMenu.tsx` (Kargo Jam'e dön) · `src/services/ads/AdService.ts` (3 yeni ödüllü reklam yeri) · `src/i18n/tr.ts`, `en.ts` (53 metin) · `tests/jamRules.test.ts`, `tests/e2e/jam_v1.py` · `scripts/e2e.mjs` (jam_v1 kaydı) · sürüm dosyaları |
| Gerçekten çalıştırılan testler | `npx vitest run` → 332/332 · `tsc --noEmit` → hatasız · e2e 1. çalıştırma: ui_blocking 25/25, save_slots 20/20, boot_resilience **7/8**, world_v34 18/18, living_city 23/23, jam_v1 16/16 · düzeltmeden sonra 2. çalıştırma: boot_resilience 12/12, jam_v1 16/16, ui_blocking 25/25 (özet `docs/e2e-summary-3.5.0.json`). save_slots/world_v34/living_city düzeltmeden sonra yeniden çalıştırılmadı (düzeltme yalnız WebGL'siz Jam yolunu değiştirir; bu paketler `?debug` ile Klasik moddan açılır) |
| Çalıştırılmayanlar | Diğer 21 e2e paketi (değişiklik onlara dokunmuyor; Klasik mod kodu değişmedi, yalnız MainMenu'ye bir düğme eklendi) · gerçek cihaz testi (cihaz yok) |
| Test kısayolları | yukarıdaki bölüm |
| Durum | kodda var · emülasyonda test edildi · cihazda doğrulanmadı · mağazaya gönderilmedi |
| Açık riskler | Telefonda performans bilinmiyor (bölüm sahnesi ayrı WebGL çizicisi kullanır) · zorluk eğrisi gerçek oyuncuyla denenmedi · reklam yerleri simülasyon |
| Sonraki iş | 1) Telefonda deneme ve FPS ölçümü 2) Analitik olayları 3) Gerçek reklam + izin akışı 4) Yarış etkinliği ve günlük görevler 5) Web test kanalında (ör. CrazyGames) D1 ölçümü |
