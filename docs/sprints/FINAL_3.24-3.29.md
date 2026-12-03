# Cargo District 3.24 → 3.29 · tek sayfa özet
Başlangıç: 3.23.0 ZIP (433 test). Son: **3.29.0 (build 39)**, 65 dosya / 456 test, typecheck temiz, tek HTML 6.9 MB. Her aşama ayrı commit + HTML + kayıt (`docs/sprints/SP-*`), kanıt `docs/kanit/<sürüm>/`.

## Oyuncu ne fark eder?
1. **Akdeniz kıyısından başlar** (3.24): yeni şehir kıyı, iskele, köy ve vinçle açılır; depo iskelenin yanına önerilir, tek düz yol $280, minibüs gerçek yükle çıkar, dönünce **makbuz** (brüt/bonus/gider/net) ve sıradaki yatırım seçimi.
2. **Tek yükü izler** (3.25): "#C3 · Sefer 1/2 · Araçta 10" — 16 birim 10+6 iki seferde; araç boşken "yolda" denmez.
3. **Mahallenin etkisini görür** (3.26): parsel kartında satın almadan önce/şimdi: nüfus, ev, vergi.
4. **Uçak mı kamyon mu karar verir** (3.27): gerçek sözleşme tahminiyle karşılaştırma; liman henüz görsel olduğu açıkça yazar.
5. **Gece/gündüz, kalite, ses** (3.28): kanıt ve ses yaşam döngüsü testleri.
6. **Telefona uygun dokunma, mağaza test etiketi, reklam kalkanı** (3.29).

## Kabul tablosu
| Madde | Uygulandı | Otomatik test | Tarayıcıda gözlendi | Cihazda doğrulandı | Harici bağımlı | Ertelendi |
|---|---|---|---|---|---|---|
| A · kıyıdan kuruluş → depo → yol → sevkiyat → makbuz | ✔ | ✔ | ✔ (~70 sn betikli koşu) | ✘ | — | insan ölçümü (3 dk hedefi) |
| B · tek sevkiyat kimliği, 10→6, ara kayıt | ✔ | ✔ | ✔ | ✘ | — | depo çıkışlı rampa izi gözlemi |
| C · yeni mahalle önce/sonra (veri + harita) | ✔ | ✔ | ✔ | ✘ | — | — |
| D · kara hattı + aktarmalı (kara→depo→hava) | ✔ | ✔ | kart ✔ | ✘ | — | **liman zinciri** |
| E · gün/gece × kalite, duraklatma, ses | ✔ | ✔ (ses: sahte bağlam) | ✔ | ✘ | — | gece pencere ışıkları |
| F · satın alma durumları, haklar kayıttan bağımsız, reklam kalkanı, ≥44 px | ✔ | ✔ | ✔ | ✘ | mağaza sandbox, AdMob test, App Store/Play | — |

## Riskler (önem sırası)
1. **PERF-324-01:** kıyı başlangıcında deniz gölgelendiricisi görünür; yazılım GPU'da 28 → 13 FPS. iPhone 11'de ölçülmeli; gerekirse düşük kalitede sade deniz.
2. Liman (gemi) zinciri yok; iskele yalnız görsel, gelir yazmaz.
3. Eski Python e2e paketleri (guide_v38, ui_blocking, save_slots) 3.19'dan beri bayat; 3.23.0'da da aynı yerlerde kırık.
4. Fiziksel cihaz, gerçek mağaza ve reklam kontrolleri yapılmadı.

## Kullanılan test kısayolları
Haritada yol ucu `game.toolTap`; parsel seçimi `ui.tool.selected`; animasyonlu düğmelere `force` dokunuş; 4× hız; görüntü anında duraklatma; Aşama B'de sözleşme miktarı 16'ya çekildi, Aşama D'de seviye 2 ve stok 20 fikstürü; Aşama E'de `previewHour` ve arayüz gizleme. Kasaya para eklenmedi.
