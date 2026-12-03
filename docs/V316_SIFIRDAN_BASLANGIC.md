# 3.16 — Sıfırdan başlangıç (SimCity BuildIt tarzı lojistik)

## Ne değişti (sade Türkçe)
Yeni oyun artık dolu bir şehirle değil, **1 depo ve 1 araçla** başlıyor. Henüz açılmamış binalar (fabrika, AVM, otel) haritada **hiç görünmüyor**; seviye atladıkça ortaya çıkıyor. Süs öğeleri (ağaç vb.) %40'a düşürüldü, harita boş ve sakin başlıyor. Araç teslimi zaman alıyor (3.15'ten).

## Teknik
- `GameState.smallStart?: boolean` — yalnızca `Sim.newGame()` açar. Eski kayıtlarda yok = klasik davranış.
- `Sim.newGameClassic()` — eski 2 araçlı başlangıç; yalnızca eski dengeyi ölçen testler için.
- renderer.ts: smallStart iken kilitli binaların 3B grubu ve etiketi gizli; decor yoğunluğu ×0.4.

## Testler (gerçekten çalıştırıldı)
- vitest 393/393 (389 + yeni `smallStart316` 4 test: yeni oyun, kilitler, kayıt gidiş-dönüşü, eski kayıt).
- tsc temiz. e2e (Playwright) çalıştırılmadı.
- İŞARETLİ: bazı denge/tempo testleri `newGameClassic` kullanıyor (eski ölçüm için).

## Durum sözcükleri
kodda var; birim testinde doğrulandı; emülasyonda ve cihazda doğrulanmadı; Unity güncellenmedi.

## DEVİR_KAYDI #18
Sonraki adım: "sadece dükkan ve depo" kuralı (PLACEABLE'ı başlangıçta house/market/depot'a daraltma), BuildIt tarzı yükseltme sayaçları, 1. dakikada ilk teslimat akışı. Çiftlik/köy içeriği bekliyor.

## Ek (aynı gün): şehir hâlâ doluydu → düzen 5
Sebep: gökdelen/apartman/depo/otopark gibi yapılar işletme değil **süs öğesiydi**; yalnızca 9 işletmeyi gizlemek yetmedi. Çözüm: yeni oyun **düzen 5** kullanır, süslerden yalnızca doğa (ağaç, tarla, su, çit, patika) kalır. Eski kayıtlar kendi düzenini korur (kullanıcı ekran görüntüsü eski kayıttı: Seviye 1, Görev 4/10).
Testler: vitest 394/394, tsc temiz. Ekran görüntüsüyle (emülasyon, masaüstü Chromium) doğrulandı; telefonda doğrulanmadı.
Kalan: bir-iki küçük yapı ve otopark zemini görünüyor (zemin dokusu / doğu mahalle yapıları); sıradaki adımda temizlenecek.

## Ek 2 (aynı gün): yollar, otopark, su, öğretici, hata
- **Yollar (düzen 5):** 5×5 tam ızgara yerine yalnızca ana depodan ilk açık işletmelere (çiftlik, gıda tesisi, market, malzeme) ve harita kenarı bağlantılarına giden en kısa yollar kalır. Gerisi çimen. Test: yol sayısı klasiğin yarısından az, depo dört işletmeye bağlı.
- **Otopark/bej zemin:** düzen 5'te otopark çizilmez; "boş arsa/fabrika/şehir merkezi" zeminleri çimen olur.
- **Su:** kendi saatiyle akar; duraklatmada durmaz; "azaltılmış hareket" açıkken donmaz, 4 kat yavaşlar. DİKKAT: bu, "azaltılmış harekette su durur" kuralından bilinçli sapmadır (kullanıcı şikâyeti). Ölçüm: duraklatılmış oyunda iki görüntü arası 2965 px değişti (azaltılmış mod, masaüstü Chromium).
- **Öğretici (Ned):** "hücre"→"kare", "panelvan"→"minibüs", "Ev doldu"→"Konut hazır", "atölye" ifadeleri ve devrik cümleler düzeltildi (tr). İngilizce metne dokunulmadı.
- **Hata (oyun oynatınca bulundu):** başlangıç sözleşmelerinden biri kilitli ve yolsuz fabrikadan üretiliyor, ödemesi `Infinity` oluyordu. Artık üretilmez (yeni oyunda kilitli işletmeler de elenir). Regresyon testi eklendi.
- **Test:** vitest 396/396, tsc temiz. Eski dünyayı varsayan testler `Sim.newGameClassic()` (düzen 4, 2 araç) kullanır — İŞARETLİ.
- Cihazda doğrulanmadı; e2e çalıştırılmadı.
