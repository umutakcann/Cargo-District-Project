# 3.11 — Akdeniz görünümü, her nesne ayrı ve dokunulabilir, hareketli su

## Kullanıcı istekleri
- Oyun, referans görsellerdeki Akdeniz kıyı kasabası ve 5 numaralı giriş ekranı gibi görünsün.
- "Her nesne tıklanabilir olmalı, değiştirebileyim; hepsini tek nesne yapma, her nesne ayrı." Hem mobilde hem Unity'de.
- Gönderilen kaynaklar kullanılsın: arabalar, havuz/göl suyu, garaj, inşaat paketi, bina, ağaç.

## Web (mobil)
- **Giriş ekranı: gece limanı.**
  - Lacivert cam paneller, turkuaz vurgu, liman silüeti logo.
  - Slogan: "Şehrini kur. Dünyaya bağlan."
  - Arka planda gün batımında şehir ve liman kadrajı.
- **Şehrin kendi dekoru tek tek dokunulabilir:** ağaç, ev, dükkân, lamba, bank, konteyner …
  - Dokununca nesne kartı açılır: ad ve görünüm numarası.
  - Düğmeler: "Görünümü değiştir" (6 görünüm, döngü), "Kaldır", "Geri getir".
  - Seçili nesnenin etrafında turkuaz çerçeve çıkar.
  - Düzenlemeler kayda geçer: `state.cityEdits`, isteğe bağlı alan; yeni oyunda yok.
  - Yalnız görüntüdür; simülasyon, yol ve bina yerleşimi etkilenmez.
  - Çizim örnekli (instanced) kalır: her dekorun bütün parçaları (gövde, çatı, kapı …) bir sıra numarasına bağlanır. Performans korunur, nesneler yine ayrı ayrı seçilir.
  - Düşük grafikte seyreltilen küçük dekor çizilmediği için dokunulamaz.
  - Kod: `src/sim/cityEdits.ts`, `worldRenderer.applyDecorEdits / decorAtHit`, `renderer.pick`, `CityLayer.tsx › ObjectCard`.

## Unity (ayrıntı: Assets/CargoDistrict/DEVIR_KAYDI.md #9, #10)
- **Görünüm:**
  - Akdeniz paleti.
  - Sıcak ışık ve renk ayarı.
  - Boş arsalarda zeytinlik.
- **Her nesne ayrı:**
  - Nesneler ayrı GameObject: 1399 dekor + 154 zeytin ağacı + binalar + araçlar. Hepsinde CityObject bileşeni ve çarpışma kutusu var.
  - Dokununca nesne kartı açılır.
  - Tür başına model yuvası (binalar için "bina:<tür>").
- **Hareketli su:** Su.shader. Kullanıcının Blender göl suyundaki Voronoi parıltı fikrinden yeniden yazıldı. Nehirde akış; denizde dalga, derinlik ve kıyı köpüğü.
- **Araçlar:** Kullanıcının low-poly araba paketi.
  - Panelvan, orta kamyon ve park etmiş arabalar bu modelleri kullanıyor.
  - Pakette tır yok; tır kod ile çizilen kutu araç olarak kaldı.
- **Depo:** Kullanıcının garaj modeli (dokular eşlendi, 512 piksele indirildi).

## Testler
- **Vitest:** 353/353. Yeni: `tests/cityEdits311.test.ts`.
- **E2E (Chromium yazılım GPU):**
  - v310 50/50 (yeni: şehrin ağacına dokun → kart → görünüm, kaldır, geri getir).
  - ui_v20 132/132, guide_v38 24/24, ui_blocking 25/25, save_slots 20/20, bolum1_success 63/63, touch_regression 26/26, economy_v36 38/38.
- **Unity EditMode:** 35/35.

## Durum
Kodda var / emülasyonda ve Unity editörde test edildi. Cihazda doğrulanmadı.
