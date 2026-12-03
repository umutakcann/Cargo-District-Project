# 3.11 Telefon sürümü düzeltmeleri

Kullanıcı bildirimi (telefon ekran görüntüleri):
- Haritadaki yazılar üst üste biniyor.
- Depodaki araçlar ışınlanıyor.
- Deniz hâlâ iyi görünmüyor.
- Verdiğim dosyalar telefonda hiç kullanılmamış.

Sırayla uygulanan roller: Tasarımcı → Geliştirici → Test.

## 1. Üst üste binen yazılar (`renderer.ts`, `ActionMenu.tsx`, `toy.css`)

**Öncelik sırası.** Her bina adı ve durum çipine bir öncelik verilir. En önemliden başlayarak:
1. Seçili bina
2. Uyarı ya da şantiye çipi
3. Kendi binan
4. Aktif iş
5. Diğerleri

**Yerleşim kuralı.** Yazılar bu sırayla yerleşir. Daha önemli bir yazıya ya da arayüze denk gelen yazı gizlenir. Kontrol edilen arayüz parçaları: görev kartı, ray, kamera düğmeleri, eylem menüsü, rehber balonu. Seçili binanın adı hiç gizlenmez.

**Durum çipi.** Çip artık bina adının hemen üstüne oturur. Eski sabit −34 px kayma kaldırıldı.

**Eylem menüsü.** Menü ve "neden kapalı" açıklaması iki yerin üstüne binmez:
- Necmi Usta'nın rehber balonu ya da öğretici kutusu,
- seçili binanın adı.

Sığmazsa sırayla binanın üstü, altı ve yanı denenir.

## 2. Depoda ışınlanan araçlar (`OperationsScene.ts`; haritada `renderer.ts`)

**Depo içi sahne:**
- Her araç kendi 3B modeline kalıcı bağlanır. Önceden listenin sırası değişince modeller yer değiştiriyordu; asıl ışınlanma buydu.
- Yeni gelen araç apron önündeki giriş yolundan sürerek girer.
- Ayrılan araç dışarı sürer, sonra kaybolur.
- Forklift, iş bitince ya da yeni iş başlayınca hedefe sabit hızla sürer (en çok 2,6 birim/sn). İşçiler de yerine yürüyerek döner.
- Sahne ilk açıldığında her şey doğrudan yerinde durur; araçlar girişten sürmez.

**Şehir haritası.** Depoda boşta bekleyen araç kendi park yerini korur. Biri çıkınca diğerleri bir yerden ötekine kaymaz.

## 3. Deniz ve nehir (`lakeWater.ts`, `seaShader.ts`, `water.ts`)

Unity'deki `CargoDistrict/Su` gölgelendiricisi web'e taşındı. Kaynak fikir kullanıcının Blender göl suyu (Waterforthemoon "Lake Water"). Su artık şu öğelerle çiziliyor:
- zamanla akan iki katman hücre ağı (ışık ağı),
- gürültüden kabartma normali,
- turkuaz sığ/derin geçiş.

**Nehir.** Çizgili akış dokusu kaldırıldı; nehir artık hareketli turkuaz su.

**Deniz:**
- Turkuaz bant genişletildi (derinleşme ~18 birim).
- Açıkta koyu lacivert yerine derin camgöbeği.
- Kıyıda belirgin, açıkta hafif ışık ağı.
- Köpük ve parıltı aynen korundu.

## 4. Kullanıcının dosyaları telefonda

**Araç paketi (`fbx.zip`).** 6 sivil araç eklendi: klasik, minivan, muscle, pickup, spor ve polis.
- Dönüşüm: Blender (bpy 4.2) ile GLB'ye çevrildi. Paket renk paleti (`Texture/Color.png`) bağlanıp `tools/prepare-car.mjs` ile köşe rengine pişirildi.
- Trafik 9 modelden seçiyor; polis aracı yaklaşık 1/9 oranında.
- Otoparklarda polis aracı yok.
- Çizim maliyeti: model başına tek çizim çağrısı (12 trafik aracı → 9 çizim).
- Kullanılmayanlar: uçak, askerî araç ve canavar kamyon. Şehre uymuyorlar.

**Garaj (`garage.glb`).** Depo salonu artık kullanıcının kırmızı tuğla garajı.
- Yalnız dış kabuk kullanıldı: duvar, çatı, kapılar, pencereler ve havalandırma.
- İç donanım (lift, alet kutuları, varil, ofis eşyası) çıkarıldı. Bunlar dışarıdan görünmüyordu ve üçgen bütçesini yiyordu.
- FAB dönüşümü dokuları düşürmüş. Renksiz parçalara düz renk verildi: tuğla, açık gri kapı, krem ofis ve koyu çatı.
- Sonuç ≈2.240 üçgen.
- Model çözülemezse eski kutu salona dönülür.
- Rampa, kamyon cepleri, tabela ve avlu aynen yerinde.

**Çeviri betikleri:** `docs/kaynak_311/fbx2glb.py`, `docs/kaynak_311/garage_shell.py`. Orijinal dosyalar değiştirilmedi ve pakete konmadı.

**Henüz telefona taşınmayanlar:**
- Akdeniz renk paleti (Unity'deki `MedPalette`).
- İnşaat paketi: küçültülmüş alt küme için onay bekliyor.
- IBuilding49 ve kiraz ağacı: telefon için fazla ağır.

## Testler (çalıştırılan)

**Birim testleri (Vitest): 358/358.** Yeni dosya `tests/opsNoTeleport311.test.ts` (5 test):
- Forklift sıçramaz.
- Yeni araç gelince mevcut model yer değiştirmez; yeni araç dışarıdan girer.
- İlk açılışta araçlar yerinde.
- Ayrılan araç sürerek çıkar.
- İşçiler yürür.

Güncellenen testler:

| Test | Değişiklik |
|---|---|
| `waterMotion` | kanal artık göl suyu saati |
| `ambientCars` | model başına tek çizim, 9 model |
| `vehicleDetail` | yeni araç adları |
| `parking` | araç modeli tipi |
| `depotYard` | garaj ≤ 3000 üçgen sınıfında |

**E2E (Chromium + SwiftShader, telefon yatay 844×390; fiziksel cihaz testi değildir):**

| Suite | Sonuç |
|---|---|
| `v311_overlap` (yeni) | 28/28 |
| `v310` | 50/50 |
| `v20_actions` | 46/46 |
| `ui_blocking` | 25/25 |
| `guide_v38` | 24/24 |
| `truck_forklift` | 13/13 |
| `depot_district` | 8/8 |
| `water_motion` | 24 geçti, 0 kaldı |

`water_motion` 10 dakikalık süre sınırında kesildi; yazılım GPU'su yavaş. Son birkaç kontrol çalışmadı.

`v311_overlap` şunları ölçer:
- 3 yakınlıkta, TR ve EN dillerinde görünür harita yazıları birbirine ya da arayüze binmiyor.
- Eylem menüsü rehber balonuna ve seçili binanın adına binmiyor.

**Test kısayolları (İŞARETLİ):**
- Oyun duraklatılır.
- Kamera doğrudan uzaklaştırılır.
- İki iş doğrudan kabul edilir (çipler görünsün diye).
- Rehber giriş penceresi kapatılır.
- Birim testlerinde araç konumları elle kurulur (fixture).

## Durum kelimeleri

| Konu | Kodda var | Emülasyonda test edildi | Cihazda doğrulandı |
|---|---|---|---|
| Yazı çakışması | ✔ | ✔ (844×390) | ✘ |
| Depo ışınlanması | ✔ | ✔ (birim) | ✘ |
| Su | ✔ | ✔ (ekran görüntüsü + water_motion) | ✘ |
| Araçlar / garaj | ✔ | ✔ (ekran görüntüsü + testler) | ✘ |

Yayın: artifact sürümü 1793915868-fcfd.

## DEVİR_KAYDI #11

Commitler:
- 74289a6 — yazılar
- 5cfd63f — ışınlanma
- a270219 — su
- a9d65a9 — araç ve garaj

Sonraki adımlar:
- Akdeniz paletini telefona taşımak.
- Unity'de aynı yazı-çakışma önlemini denetlemek; Unity'de bu turda ayrıca bakılmadı.
- İnşaat paketi için onay.
