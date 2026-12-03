# SP-B · 3.25.0 (build 35) · Aşama B — Yaşayan depo
03.12.2026 · kayıt şeması değişmedi (iz, mevcut sözleşme/araç alanlarından okunur) · temel: 3.24.0 (A)

## Oyuncu eskiden ne yapamıyordu → şimdi ne yapabiliyor → nereden dener?
| Eskiden | Şimdi | Nereden |
|---|---|---|
| Araç kapasitesini aşan işte (16 birim / minibüs 10) yalnız "teslim 10/16" çubuğu vardı; kaçıncı seferde olunduğu, araçta ne olduğu görünmüyordu | Her taşınan sözleşmede **tek sevkiyat kimliği** (#C3) ve 6 adımlı iz: Stok → Ayırma → Araç → Yükleme → Yolda → Boşaltma; **Sefer 1/2 · Araçta 10 birim**, ardından **Sefer 2/2 · Araç boş → bu sefer 6, sonra 0** | Sözleşmeler → Aktif; bina/araç bilgisi; Şirket → Yaşayan mahalle |
| Kaynakta stok yetmezse araç neden beklediği yazılmadan bekliyordu | Stok adımı kırmızı: "Kaynakta X birim var, bu sefer için Y gerekiyor — araç stok bekler." | Aynı kart |
| Şantiyede araç henüz boş giderken "malzeme yolda" yazıyordu | Araç boşsa "araç malzemeyi almaya gidiyor (araçta henüz yük yok)"; yalnız yük varken "malzeme yolda — araçta N birim" | Şantiye bilgi paneli |
| Depo operasyon ekranındaki rampa satırı hangi işin kaçıncı seferi olduğunu söylemiyordu | Rampa satırında "#C7 · Sefer 2/2 · sonra kalan N" | Depo → Operasyon → Rampalar |
| Rehber balonu açık Sözleşmeler panelinin üstüne biniyordu | Hedefsiz rehber balonu panelin sağındaki boşluğa daralır | Herhangi bir panel açıkken |

Raf/forklift/rampa/kapı/yükseltme sahnesi 3.23.0'da zaten vardı (`OperationsScene`, raf doluluğu stoktan). Bu aşamada sahneye dokunulmadı; eksik olan "tek yükü izleme" bilgisi eklendi.

## Kabul tablosu
| Madde | Uygulandı | Otomatik test | Tarayıcıda gözlendi | Fiziksel cihaz | Ertelendi |
|---|---|---|---|---|---|
| 16 birim / kapasite 10 → 10 sonra 6, tek kimlik | ✔ (sim zaten destekliyordu) | ✔ 2 seed, yükler `[10,6]` | ✔ B1/B2 | ✘ | — |
| Ara kayıttan sürdürme (2. sefer yoldayken kaydet/yükle) | ✔ | ✔ | — | ✘ | — |
| "Yolda" yalnız araçta yük varken | ✔ | ✔ (iz + şantiye) | ✔ B2 "Araç boş" | ✘ | — |
| Stok yetersizliği nedeni | ✔ | ✔ | — | ✘ | — |
| Depo rampasında sevkiyat/sefer satırı | ✔ kodda var | — | ✘ (ilk iş depoya uğramıyor; depo çıkışlı iş pazar kurulunca oluşur → C) | ✘ | C'de gözlenecek |
| Rehber balonu panelle çakışmaz | ✔ | — | ✔ B1 | ✘ | — |

## Test
- `npm run typecheck` temiz · `npx vitest run` **61 dosya / 446 test geçti** (yeni `tests/livingDepot325.test.ts`: 4).
- `version-sync --check` 3.25.0 (35) · `build:single` başarılı.
- Tarayıcı: `tools/kanit/trace_shot.cjs` (Chromium/SwiftShader 896×414, dokunmatik emülasyon, dpr 2) → 16/16 teslim, 0 sayfa hatası.
- **Fikstür/kısayol (açıkça):** ilk sözleşmenin miktarı 16'ya çekildi ve kaynakta 16 birim sağlandı (ödeme ve kasa değiştirilmedi); yol ucu `toolTap`; görüntü anlarında oyun duraklatıldı; hız 4×.

## Riskler
- Depo çıkışlı (raftan sevkiyat) akışın tarayıcı gözlemi yok (yukarıda).
- Sefer sayısı aracın kapasitesinden türetilir; yolda araç değişirse (yeniden atama) sefer numarası yeni kapasiteye göre yeniden hesaplanır.

## Devir kaydı (AGENTS.md)
Ayrı ajan çalıştırılamadı; roller (orchestrator → sim → ui → qa → reality-checker) sırayla tek oturumda uygulandı.
Kalan: Aşama C · Büyüyen şehir — yeni mahalleyi bağla, önce/sonra veri ve harita; bu sırada depo çıkışlı sevkiyatın rampa izini gözle.
