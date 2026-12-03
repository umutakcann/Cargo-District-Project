# SP-F · 3.29.0 (build 39) · Aşama F — Mağaza ve mobil aday
03.12.2026 · kayıt şeması değişmedi · gerçek mağaza, hesap, ödeme, sertifika, reklam kimliği **kullanılmadı ve uydurulmadı**.

## Yapılanlar
| Konu | Sonuç | Durum sözcüğü |
|---|---|---|
| Satın alma durumları (başarı, iptal, bekleyen, ağ hatası, çift geri çağrı, çift dokunma, sahip olunan, iade, geri yükleme, çevrimdışı, elle düzenlenmiş önbellek) | mevcut `tests/purchases.test.ts` bu turda yeniden geçti (sahte mağaza servisiyle) | emülasyonda test edildi |
| Haklar şehir kaydından türemez | yeni test: kayda `entitlements/noAds/purchases` eklenip sağlama toplamı düzeltilse de yüklenir ama hak servisi kaydı okumaz | emülasyonda test edildi |
| İlk yol, ilk sevkiyat ve makbuz üzerine reklam yok | yeni `src/game/adShield.ts`: öğretici atlanmış olsa bile kuruluş, ilk teslimat ve makbuz sırasında geçiş reklamı engellenir | kodda var + birim test |
| Mağaza test etiketi | "Tarayıcı demosu: bu mağaza sahtedir…" kontrastı düşüktü (açık turuncu/krem) → koyu kahve/açık sarı, ≈8:1 | tarayıcıda gözlendi |
| Dokunma hedefleri ≥44 px | oyun ekranında 13 düğme 36–42 px idi (hız, kamera, görev "Göster", üst çubuk, "Öğreticiyi geç") → hepsi ≥44; 667×375 ve 896×414'te 44 altı düğme 0, yatay taşma yok | tarayıcıda gözlendi |
| Dikey ekran | "Yatay ekranda daha rahat · Dikeyde devam et" uyarısı (3.23 tasarımı) | tarayıcıda gözlendi |
| Fiziksel cihaz (iPhone 11), gerçek mağaza sandbox, AdMob test kimliği | **yapılmadı** — cihaz ve hesap yok | harici bağımlı |

## Performans (aynı betik `tools/kanit/perf.cjs`, 896×414, SwiftShader yazılım GPU — cihaz değil)
| Sürüm | Menü hazır | FPS | En kötü kare | Çizim çağrısı | Üçgen | HTML |
|---|---|---|---|---|---|---|
| 3.23.0 | 1.94 s | 28.2 | 48 ms | 45 | 112 k | 6,900 kB |
| 3.29.0 | 1.90 s | 13.4 | 108 ms | 109 | 151 k | 6,929 kB |
Düşüş, başlangıçta artık görünen deniz gölgelendiricisinden (3.23'te aynı deniz liman görünümünde de 12.5 FPS). Gerçek GPU'da ölçülmedi → **PERF-324-01 açık, en önemli risk.**

## Test
typecheck temiz · vitest **65 dosya / 456 test geçti** · build 3.29.0 (39).

## Devir kaydı
Roller sırayla tek oturumda; A→F tamamlandı. Sonraki iş: `DEVAM.md`.
