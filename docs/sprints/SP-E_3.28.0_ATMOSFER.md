# SP-E · 3.28.0 (build 38) · Aşama E — Atmosfer ve içerik
03.12.2026 · kayıt şeması değişmedi · oyun kodunda davranış değişikliği yok; bu aşama mevcut atmosfer sistemlerinin kanıtı ve ses yaşam döngüsü testleridir.

## Çıkış ölçütü: aynı sahnenin gün/gece ve düşük/yüksek kalite örnekleri; duraklatma ve ses kontrolü
| Madde | Durum | Kanıt |
|---|---|---|
| Aynı kamera, gündüz (13:00) / gece (22:00), düşük / yüksek kalite | tarayıcıda gözlendi | `docs/kanit/3.28.0/E_grid.png` (sol gündüz, sağ gece; üst düşük, alt yüksek). Gece düzeyi 0.00 → 1.00 |
| Duraklatmada oyun süresi (dolayısıyla teslimat/inşaat) akmaz | tarayıcıda gözlendi | 3 sn bekleme: oyun saati 3.6 → 3.6; devam edince ilerledi |
| Ses kapatma ayarı anında uygulanır | otomatik test + tarayıcı | müzik/efekt/ortam hedef sesi ayar anında 0; ayarlar 0/0/0 |
| Arka plandan dönüşte ikinci ses döngüsü başlamaz | otomatik test | `unlock` 3 kez → tek bağlam, tek müzik zamanlayıcı |
| Arka plan + reklam askıları birikir | otomatik test | ikisi de kalkınca tek `resume` |
| Telefonda arka plana geçiş | **fiziksel cihaz yok** | ölçülmedi |

## Performans gözlemi (SwiftShader yazılım GPU'su, 896×414 @ dpr 2 — **cihaz ölçümü değildir**)
| Kalite | Çizim çağrısı | FPS (yazılım) |
|---|---|---|
| Düşük | 176 | 8.3 |
| Yüksek | 373 | 2.9 |
Yalnız göreli karşılaştırma içindir; PERF-324-01 (iPhone 11 ölçümü) açık kalır.

## Test
vitest **64 dosya / 454 test geçti** (yeni `tests/atmosphere328.test.ts`: 3, sahte Web Audio bağlamıyla — gerçek ses çıkışı değil). typecheck temiz. Tarayıcı `tools/kanit/atmos_shot.cjs`, 0 sayfa hatası.
**Kısayollar (açıkça):** saat `renderer.previewHour` ile yalnız görüntüde değiştirildi (simülasyon saati değişmedi); karşılaştırma görüntülerinde arayüz katmanı CSS ile gizlendi; kalite `updateSettings` ile değiştirildi.

## Riskler / ertelenen
- Gece sahnesinde kıyı köyü pencere ışıkları belirgin değil (yalnız genel karartma). Görsel iyileştirme ertelendi.
- Bölümler ve uzun hedefler 3.23.0 içeriğiyle aynı; yeni içerik eklenmedi.

## Devir kaydı
Roller sırayla tek oturumda. Kalan: **Aşama F · Mağaza ve mobil aday** — test servisiyle satın alma durumları; fiziksel cihaz ve gerçek mağaza kayıtları ayrı.
