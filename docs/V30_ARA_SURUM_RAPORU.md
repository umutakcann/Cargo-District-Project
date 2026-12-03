# Cargo District 3.0.0 (build 13) — ara sürüm: depo mahallesi + varlık envanteri
22.10.2026 · kayıt biçimi v11 (değişmedi; eski kayıtlar aynen açılır)

Durum sözcükleri: **yapıldı** · **kodda var** · **emülasyonda test edildi** (Chromium + SwiftShader yazılım GPU'su,
844×390 @2x telefon görüntü alanı emülasyonu) · **cihazda doğrulandı** (bu turda hiçbir şey).

## 1. Envanter (39 ZIP, gerçekten açılarak)

Yöntem: her ZIP ayrı klasöre açıldı; 3B paketlerde her GLB'nin JSON başlığı okundu (üçgen, malzeme, kaplama dosyası ve
çözünürlüğü, animasyon/iskelet, sınır kutusu). Aynı modelin FBX/OBJ/STL/DAE kopyaları ayrı varlık sayılmadı (GLB esas).
Model başına satırlar: `docs/v30-kenney-modeller.csv` (1.925 model; sınır kutusu düğüm dönüşü hesaba katılmadan kaba).
Lisans dosyalarının 39'u da `docs/lisanslar/kenney/<paket>/` altında korunuyor.

- 37 paket `License.txt` içinde **CC0** (kamu malı; ticari kullanım serbest, atıf zorunlu değil).
- `isometric-roads` ve `isometric-roads-water`: CC0 metni yok; `readme.txt` "kişisel ve ticari projelerde kullanabilirsiniz,
  atıf zorunlu değil" diyor. İkisi de 2B olduğu için kullanılmadı; lisans belirsizliği yayın paketini etkilemiyor.
- Eksik kaplama dosyası: hiçbir 3B pakette yok (tüm GLB'lerin `Textures/colormap.png` vb. dış dosyaları mevcut).
- Ölçek: Kenney kitleri kendi içinde tutarlı ama kitler arası farklı (ör. City Kit Roads lamba 0,6 birim, Retro Urban palet
  1 birim). Oyuna alınırken her model için oyun boyu ayrıca verildi (bölüm 4).

| Paket | Tür | Varlık | Biçim | Üçgen (min–max, ort.) | Kaplama | Eksik kaplama | Animasyon | Ölçek / taban | Lisans | Karar |
|---|---|---|---|---|---|---|---|---|---|---|
| background-elements-remastered | 2B görsel | 162 | png,svg,swf,xml,zip | - | (20, 43)…(2168, 2142) | 0 | - | - | CC0 — `License.txt` | **KULLANILMADI**: 2B platform oyunu arka planları |
| blaster-kit_2.1 | 3B | 40 | fbx,glb,obj | 12–882 (ort 340) | 512x512 | 0 | 3 animasyonlu, 0 iskeletli | en büyük boyut ≤ 1.39 birim; taban y -0.30…0.00 | CC0 — `License.txt` | **KULLANILMADI**: silah modelleri; oyunla ilgisiz |
| blocky-characters_20 | 3B | 18 | fbx,glb,obj | 72–72 (ort 72) | 1024x1024 | 0 | 18 animasyonlu, 0 iskeletli | en büyük boyut ≤ 2.70 birim; taban y 0.00…0.00 | CC0 — `License.txt` | **KULLANILMADI**: blok (Minecraft benzeri) karakterler; stil uyumsuz |
| building-kit | 3B | 79 | fbx,glb,obj | 10–446 (ort 105) | 512x512 | 0 | 8 animasyonlu, 0 iskeletli | en büyük boyut ≤ 4.00 birim; taban y -0.57…0.09 | CC0 — `License.txt` | **ADAY (aşama 4)**: modüler duvar/çatı; aynı not |
| car-kit | 3B | 50 | fbx,glb,obj | 28–3124 (ort 1304) | 512x512 | 0 | 0 animasyonlu, 0 iskeletli | en büyük boyut ≤ 3.45 birim; taban y -0.44…0.00 | CC0 — `License.txt` | **KULLANILMADI**: oyuncak oranlı araçlar; Tripo sedan/SUV/tır ile yan yana ölçek ve ayrıntı uyumsuz (bkz. bölüm 3) |
| city-kit-commercial_2.1 | 3B | 41 | fbx,glb,obj | 40–5246 (ort 1089) | 512x512 | 0 | 0 animasyonlu, 0 iskeletli | en büyük boyut ≤ 5.47 birim; taban y -0.00…0.00 | CC0 — `License.txt` | **ADAY (aşama 4)**: ticari bina; kalın hatlı, koyu cephe: mevcut şehirle uyumu bina bina denenecek |
| city-kit-industrial_2.0 | 3B | 37 | fbx,glb,obj | 88–2422 (ort 956) | 512x512 | 0 | 0 animasyonlu, 0 iskeletli | en büyük boyut ≤ 2.48 birim; taban y -0.00…0.00 | CC0 — `License.txt` | **KULLANILDI**: shipping-container-a/b/c → şehir deposu avlusundaki eski kutu konteynerler |
| city-kit-roads | 3B | 95 | fbx,glb,obj | 12–1636 (ort 180) | 512x512 | 0 | 0 animasyonlu, 0 iskeletli | en büyük boyut ≤ 3.00 birim; taban y -0.07…0.44 | CC0 — `License.txt` | **KULLANILDI**: light-square-double → depo ön köşesi sokak lambası. Sonraki aşama (öncelik 1): trafik lambası, levha, inşaat bariyeri/konisi |
| coaster-kit | 3B | 183 | fbx,glb,obj | 8–2276 (ort 414) | 512x512 | 0 | 0 animasyonlu, 0 iskeletli | en büyük boyut ≤ 4.50 birim; taban y -1.55…0.04 | CC0 — `License.txt` | **ADAY (lunapark aşaması)**: referanstaki lunapark iskelesi için; bu aşamada yok |
| fantasy-ui-borders | 2B görsel | 282 | png,svg | - | (48, 48)…(918, 515) | 0 | - | - | CC0 — `License.txt` | **KULLANILMADI**: fantastik arayüz çerçeveleri; mevcut arayüz diliyle çelişir |
| food-kit | 3B | 200 | fbx,glb,obj | 12–1376 (ort 172) | 512x512 | 0 | 0 animasyonlu, 0 iskeletli | en büyük boyut ≤ 1.52 birim; taban y -0.08…0.01 | CC0 — `License.txt` | **KULLANILMADI**: yiyecek modelleri; şehir ölçeğinde görünmez |
| furniture-kit | 3B | 140 | fbx,glb,obj,stl | 12–992 (ort 190) | - | 0 | 0 animasyonlu, 0 iskeletli | en büyük boyut ≤ 2.41 birim; taban y -0.40…0.06 | CC0 — `License.txt` | **KULLANILMADI**: iç mekân mobilyası; kuşbakışı şehirde görünmez |
| hexagon-kit | 3B | 72 | fbx,glb,obj | 20–1208 (ort 242) | 512x512 | 0 | 3 animasyonlu, 0 iskeletli | en büyük boyut ≤ 1.21 birim; taban y -0.00…0.00 | CC0 — `License.txt` | **KULLANILMADI**: altıgen masa oyunu karoları; harita kare ızgara |
| interface-sounds | ses | 100 | ogg | - | - | 0 | - | - | CC0 — `License.txt` | **ADAY (ses aşaması)**: arayüz sesleri; oyunun ses ayarlarıyla bağlanmalı |
| isometric-landscape | 2B görsel | 130 | png,xml | - | (132, 83)…(1024, 2048) | 0 | - | - | CC0 — `License.txt` | **KULLANILMADI**: 2B izometrik görsel; oyun 3B |
| isometric-miniature-bases | 2B görsel | 323 | png,zip | - | (256, 512)…(918, 515) | 0 | - | - | CC0 — `License.txt` | **KULLANILMADI**: 2B izometrik görsel; oyun 3B |
| isometric-miniature-dungeon | 2B görsel | 747 | png,zip | - | (256, 512)…(918, 515) | 0 | - | - | CC0 — `License.txt` | **KULLANILMADI**: 2B zindan görselleri |
| isometric-miniature-farm | 2B görsel | 459 | png,zip | - | (256, 512)…(918, 515) | 0 | - | - | CC0 — `License.txt` | **KULLANILMADI**: 2B izometrik görsel; oyun 3B |
| isometric-roads-water | 2B görsel | 42 | ai,jpg,png,svg,swf | - | (100, 58)…(100, 80) | 0 | - | - | ticari serbest (readme) — `readme.txt` | **KULLANILMADI**: 2B yol/su karoları; oyun 3B |
| isometric-roads | 2B görsel | 96 | ai,jpg,png,svg,swf | - | (11, 32)…(100, 80) | 0 | - | - | ticari serbest (readme) — `readme.txt` | **KULLANILMADI**: 2B yol karoları; oyun 3B |
| isometric-vehicles | 2B görsel | 553 | png,xml | - | (17, 22)…(918, 515) | 0 | - | - | CC0 — `License.txt` | **KULLANILMADI**: 2B araç görselleri; oyun 3B |
| kenney-fonts | yazı tipi | 12 | ttf | - | - | 0 | - | - | CC0 — `License.txt` | **KULLANILMADI**: oyunun kendi yazı tipleri var |
| mini-characters | 3B | 26 | fbx,glb,obj | 48–1040 (ort 505) | 512x512 | 0 | 12 animasyonlu, 12 iskeletli | en büyük boyut ≤ 1.10 birim; taban y -0.05…0.00 | CC0 — `License.txt` | **ADAY (aşama 3)**: yaya; iskeletli animasyon var. Mevcut yaya figürleriyle ölçek denemesi gerekir |
| mini-forest_1.0 | 3B | 22 | fbx,glb,obj | 58–847 (ort 300) | 512x512 | 0 | 1 animasyonlu, 1 iskeletli | en büyük boyut ≤ 2.28 birim; taban y -0.50…0.00 | CC0 — `License.txt` | **KULLANILMADI**: fantastik okçu/orman sahnesi parçaları |
| mini-market | 3B | 20 | fbx,glb,obj | 24–892 (ort 294) | 512x512 | 0 | 3 animasyonlu, 1 iskeletli | en büyük boyut ≤ 1.09 birim; taban y -0.00…0.00 | CC0 — `License.txt` | **KULLANILMADI (şimdilik)**: market içi raf/kasa; market iç sahnesi yok |
| modular-buildings | 3B | 108 | fbx,glb,obj | 12–524 (ort 64) | 512x512 | 0 | 0 animasyonlu, 0 iskeletli | en büyük boyut ≤ 3.76 birim; taban y -0.06…0.00 | CC0 — `License.txt` | **ADAY (aşama 4)**: modüler cephe parçaları; bina üretimine bağlamak büyük iş |
| music-jingles | ses | 86 | ogg | - | - | 0 | - | - | CC0 — `License.txt` | **ADAY (ses aşaması)**: görev/seviye kısa müzikleri |
| nature-kit | 3B | 329 | fbx,glb,obj,stl | 2–720 (ort 110) | - | 0 | 0 animasyonlu, 0 iskeletli | en büyük boyut ≤ 2.08 birim; taban y -0.10…0.10 | CC0 — `License.txt` | **ADAY (aşama 3)**: çalı/kaya/çit; dokusuz düz renk, düşük üçgen. Ağaçları mevcut ağaçlardan daha oyuncak: yalnız çalı/çit |
| pico-8-city | 2B görsel | 364 | png,tmx,tsx | - | (8, 8)…(918, 515) | 0 | - | - | CC0 — `License.txt` | **KULLANILMADI**: 8 bit piksel şehir; stil uyumsuz |
| prototype-textures | 2B görsel | 80 | png,svg,swf | - | (918, 515)…(1024, 1024) | 0 | - | - | CC0 — `License.txt` | **KULLANILMADI**: geliştirme/prototip dokuları |
| racing-kit | 3B | 112 | fbx,glb,obj,stl | 2–1430 (ort 219) | - | 0 | 0 animasyonlu, 0 iskeletli | en büyük boyut ≤ 5.00 birim; taban y -0.04…0.38 | CC0 — `License.txt` | **KULLANILMADI**: yarış pisti parçaları |
| retro-urban-kit | 3B | 124 | fbx,glb,obj | 2–124 (ort 29) | 128x128,64x64 | 0 | 0 animasyonlu, 0 iskeletli | en büyük boyut ≤ 2.00 birim; taban y 0.00…0.00 | CC0 — `License.txt` | **KULLANILDI**: pallet → avlu/depo içi paletler; detail-dumpster-closed → avlu çöp konteyneri. Sonraki: bank, bariyer, park ağacı, iskele |
| rpg-audio | ses | 52 | ogg | - | - | 0 | - | - | CC0 — `License.txt` | **KULLANILMADI**: RPG (kılıç, kapı, ayak sesi) sesleri |
| smoke-particles | 2B görsel | 79 | png | - | (337, 378)…(918, 515) | 0 | - | - | CC0 — `license.txt` | **ADAY**: fabrika bacası dumanı için doku; mevcut duman sistemiyle sonra |
| survival-kit | 3B | 80 | fbx,glb,obj | 28–758 (ort 158) | 512x512 | 0 | 1 animasyonlu, 0 iskeletli | en büyük boyut ≤ 1.79 birim; taban y -0.11…0.00 | CC0 — `License.txt` | **KULLANILDI**: box → koli (mukavva tonuna çekildi, mevcut kolilerle aynı aile); barrel → varil |
| train-kit | 3B | 103 | fbx,glb,obj | 36–1944 (ort 732) | 512x512 | 0 | 0 animasyonlu, 0 iskeletli | en büyük boyut ≤ 4.49 birim; taban y -1.51…0.00 | CC0 — `License.txt` | **ADAY (liman aşaması)**: konteyner vagonları liman/rıhtım için |
| ui-audio | ses | 52 | ogg | - | - | 0 | - | - | CC0 — `License.txt` | **ADAY (ses aşaması)**: arayüz tık/geçiş sesleri |
| watercraft-pack | 3B | 46 | fbx,glb,obj | 40–2796 (ort 468) | 512x512 | 0 | 0 animasyonlu, 0 iskeletli | en büyük boyut ≤ 21.28 birim; taban y -0.30…0.00 | CC0 — `License.txt` | **ADAY (kıyı aşaması)**: römorkör/balıkçı/yelkenli denizde canlılık için; türevler hazırlandı, bu sürümde eklenmedi |
| mobile-controls-1 | 2B görsel | 948 | png,svg,xml | - | (58, 64)…(918, 515) | 0 | - | - | CC0 — `License.txt` | **KULLANILMADI**: sanal joystick/tuş görselleri; oyun dokunmatik harita kontrolü kullanıyor |

## 2. Görsel seçim

Hedef: oyuncak/Lego görünümü olmayan, ayrıntısı okunan şehir. Kenney 3B kitleri genel olarak kalın hatlı, düz renkli,
oyuncak oranlı bir stile sahip. Bu yüzden:
- **Araçlarda Kenney kullanılmadı.** Car Kit araçları Tripo sedan/SUV/tır yanında iri tekerli ve kaba durur
  (aynı karede ölçek ve ayrıntı uyumu yok). Filo ve park araçları Tripo türevleriyle kalıyor.
- **Küçük, işlevli eşyalar alındı**: konteyner, palet, koli, varil, çöp konteyneri, sokak lambası. Şehir ölçeğinde
  (zoom 5'te bir depo ≈80 piksel) bunların oranı Tripo araçlarıyla çelişmiyor; avluyu "kutu" görüntüsünden çıkarıyor.
- **Koli rengi**: Survival Kit kolisi doygun turuncuydu; depo içindeki mevcut kolilerle aynı aileye girmesi için
  aydınlık farkı korunarak mukavva tonuna çekildi (`--paint=kraft`).
- Binalar (Commercial/Industrial) sonraki aşamaya bırakıldı: koyu, kalın kenarlı cepheler mevcut binalardan belirgin
  biçimde farklı; tek tek denenmeden şehre karıştırılmayacak.

## 3. Yapılanlar — ilk bölge: Merkez Depo mahallesi (yapıldı, emülasyonda test edildi)

Daha önce (2.9) tamamlanan ve bu bölgede de geçerli olanlar: işlevsiz yeşil alandaki kutu arabalar yerine Tripo
sedan/SUV/hatchback; renkli küpler yerine yol bağlantılı, çizgili, giriş-çıkışlı otoparklar; forkliftin zemine gömülmesi
(gerçek zemin üst yüzü ve teker yarıçapı). Bunlar bu turda değişmedi; testleri yeniden geçti.

### Şehir deposu (`buildDepot`, `depotYard`)
- Salon iki yanda avlu şeridi bırakacak kadar daraltıldı (W−0,62): **sol şerit** Kenney sevkiyat konteynerleri
  (seviye arttıkça istif), **sağ şerit** palet + koli istifleri ve variller, arka köşede çöp konteyneri.
- Rampa önünde **kamyon cepleri**: asfalt + kapılar arasında sarı çizgiler. Burada hiçbir dekor yok; filo araçları
  depoda bu ceplerde bekliyor (ekran görüntüsünde iki panelvan). Lambalar ön köşelerde, girişin dışında.
- **Şehir forklifti**: depo içi sahnedeki Tripo forkliftin ≈900 üçgenlik şehir türevi (önceden sarı kutu). Rampa üstünde,
  hazırlama paleti ile kapılar arasında çalışır. **Gerçek duruma bağlı**: depoda rampayı kullanan araç (`dockUsers`) yokken
  hazırlama paletinin önünde boş bekler; varken gidişte yüklü, dönüşte boş taşır; duraklatmada ve azaltılmış harekette durur.
  (Önceki sürümde her zaman yüklü ve sürekli gidip geliyordu.)
- Durağan avlu parçaları `mergeStatic` ile tek çizime birleşir; forklift ayrı kalır.
- Model çözülemezse depo eski kutu avluya döner; oyun akışı, seçim ve yükseltme etkilenmez.

### Depo içi (`OperationsScene`)
- Ön çalışma alanına **hazırlama alanı**: iki palet + koli istifi, üç varil. Konumlar forklift güzergâhı (x −1,9 koridoru
  ve z 2,35 hattı, bütün rampalar ve iki yön), forklift bekleme noktası, raflar, paketleme bandı, masa ve iki yaya yürüyüş
  yolu ile kesişmez; birim testi her koşulu sayısal olarak doğrular.
- Mevcut raflar, kapılar, forklift yük/çatal hareketi ve kamyon yanaşması değişmedi.

### Teknik
- `tools/prepare-prop.mjs`: GLB (gömülü veya dış dokulu) ya da oyunun kendi türev ağı (.json) → köşe rengi pişirme
  (Kenney paleti için tek piksel örnekleme), ön yön/boy normalizasyonu, taban y=0, renk korunarak sadeleştirme,
  iki ayrıntı düzeyi. Dokusuz Tripo modelleri için şekle dayalı boyama kuralları (palmiye, fener, gemi, forklift, kraft).
- `src/render/importedProps.ts`: geometri **ilk kullanımda** çözülür ve paylaşılır; tek ortak malzeme.
  Not: oyun tek dosyalık HTML olduğu için bütün veriler dosyanın içinde; "ağdan sonradan yükleme" yok, dolayısıyla ağ
  hatası/yeniden deneme durumu da yok. Çözme hatası yakalanır ve eski görünüme dönülür.
- Renk uzayı: kaplama renkleri sRGB'den doğrusala çevrilerek köşe rengine yazılır (araç türevleriyle aynı yol).

| Model | Kaynak | Kaynak üçgen | Oyunda | Oyun boyu |
|---|---|---|---|---|
| forklift_city | Tripo forklift (oyunun türevi) | 17.973 | 892 | boy 0,24 |
| container_a/b/c | City Kit Industrial | 402 | 402 | boy 0,6 (Z boyunca) |
| pallet | Retro Urban Kit | 84 | 84 | 0,22 (şehir) / 0,78 (depo içi) |
| crate | Survival Kit `box` (kraft) | 124 | 124 | 0,09 (şehir) / 0,30 (depo içi) |
| barrel | Survival Kit | 412 | 412 | yükseklik 0,12 / 0,42 |
| dumpster | Retro Urban Kit | 22 | 22 | boy 0,24 |
| lamp | City Kit Roads `light-square-double` | 88 | 88 | yükseklik 0,62 |

## 4. Gönderdiğin Tripo modelleri (bu ara sürümde oyunda değil)
- Apartman 4 adet: `_2` ve `_3` dokulu ve en iyi ikisi; `_0`/`_1` dokusuz (düz gri) ve tabanlarında plaka var.
  Binalar öncelik 4; bina sistemine (seviye, seçim, yükseltme) bağlanınca eklenecek.
- Palmiye 4 adet: klasik / uzun yapraklı / uzun palmiye kullanılabilir; "kısa palmiye"nin ince yaprakları
  sadeleştirmede dağılıyor. Hepsi dokusuz: gövde/yaprak rengi kuralla verildi.
- Deniz feneri: iyi; renk bantları kuralla verildi.
- "Ship-to-shore crane" adlı dosya aslında **raylı mobil vinç**; rıhtım (STS) portal vinci değil. Limanda mevcut portal
  vinçlerin yerine uymuyor; doğru model için Tripo'da yeniden üretmek gerekir.
- Konteyner gemisi: dokusuz ve ince; gövde/köprü/konteyner renkleri kuralla verildi.
- Bu kıyı/liman türevleri hazırlandı ama kullanıcı önceliği (yol → depo → sokak → bina) gereği bu sürüme konmadı.

## 5. Ölçümler (bilgi amaçlı; yazılım GPU'su, gerçek cihaz değil)
Ortam: Linux bulut konteyneri, Chromium (Playwright headless) + SwiftShader, 844×390 @2x mobil emülasyon, yüksek grafik,
kamera depo üstünde oyuncunun inebildiği en yakın zoom (5).

| | 2.9.0 | 3.0.0 ara |
|---|---|---|
| Menü görünene kadar | 2,09 sn | 2,08 sn |
| Yeni oyun → ilk kareler | 1,38 sn | 1,55 sn |
| JS yığını (Chromium) | 44 MB | 35 MB |
| Çizim çağrısı (depo görünümü) | 366 | 356 |
| Üçgen (depo görünümü) | 352.158 | 360.058 |
| HTML boyutu | 3,37 MiB | 3,42 MiB |
| Kare/sn (SwiftShader) | 0,2 | 0,2 |

Kare hızı ve yığın ölçümleri yazılım GPU'sunda gürültülü; telefon performansı hakkında bilgi vermez. FPS iddiası yok.

## 6. Testler
- `npm run typecheck` → hata yok · `npx vitest run` → 31 dosya, **286/286** (yeni `tests/depotYard.test.ts` 8 test:
  her model çözülür ve y=0'a oturur; 4 depo boyutu/seviyesinde avlu eşyaları parsel içinde, zeminde, kamyon ceplerinde
  yalnız lamba direkleri; şehir forklifti boş başlar; depo içi hazırlama alanı forklift/yaya/raf/bant/masa ile kesişmez
  ve zemine oturur).
- E2E (değişen dosyalara göre seçilen + oynanış akışları; `docs/e2e-summary-3.0.0-ara.json`): boot_resilience 12/12,
  truck_forklift 13/13, camera_gestures 12/12, **depot_district 8/8** (yeni), v20_actions 46/46 (seçme/yükseltme/eylemler),
  bolum1_success 63/63 (sevkiyat akışı), mobile_v19 14/14 (kayıtlar) → **168/168**.
- Bu ara sürümde 19 paketlik `--all` koşusu **yapılmadı**; değişikliklerin dokunmadığı paketler (otopark, su, koleksiyon,
  bölüm 2 vb.) 2.9.0'da geçmişti.
- Test kısayolları: depot_district'te rampadaki araç `dockUsers` fixture'ıyla taklit edilir (sevkiyatın kendisi
  truck_forklift ve bolum1'de gerçek akışla); yakın inceleme görüntüleri oyuncunun inemediği zoom'da (1,9) alındı;
  eski akış paketlerinde `_dismiss_cards.js` (2.0.1'den beri).

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 22.10.2026 · 3.0.0 (build 13) ara sürüm · kayıt biçimi v11 |
| İstek | 39 Kenney ZIP envanteri, uyumlu olanların seçimi, ilk bölge (depo mahallesi) entegrasyonu, ara sürüm |
| Uygulanan roller | cd-orchestrator → cd-technical-artist → cd-engineer → cd-performance → cd-test-engineer → cd-release → cd-reality-checker, sırayla tek oturumda; **ayrı ajan çalıştırılmadı** |
| Değişen dosyalar | `tools/prepare-prop.mjs` (yeni türev aracı); `src/render/importedProps.ts` (yeni); `src/assets/props/*.json` (9 türev); `src/render/models.ts` (depo avlusu); `src/render/renderer.ts` (forklift durum bağlantısı); `src/render/OperationsScene.ts` (hazırlama alanı); `tests/depotYard.test.ts`, `tests/e2e/depot_district.py`, `scripts/e2e.mjs`; `docs/lisanslar/kenney/*` (39 lisans), `docs/v30-kenney-modeller.csv`; sürüm dosyaları |
| Gerçekten çalıştırılan testler | bölüm 6 |
| Çalıştırılmayanlar | `--all` e2e (bu ara sürümde seçili 7 paket); gerçek cihaz |
| Test kısayolları | bölüm 6 |
| Durum | emülasyonda test edildi (cihazda doğrulanmadı) |
| Açık riskler | telefon GPU maliyeti ölçülmedi; zoom 5'te avlu ayrıntısı küçük |
| Sonraki iş | öncelik 1: City Kit Roads trafik lambası/levha/bariyer + kaldırım mobilyası şehir geneline; sonra bina ve kıyı aşamaları |


## 7. Kalan sorunlar
- Gerçek telefonda performans ve görünüm denenmedi.
- Oyuncunun en yakın zoom'unda (5) avlu eşyaları küçük; ayrıntılar yakın inceleme görüntüsünde (test kısayoluyla zoom 1,9) okunuyor.
- Öncelik 1 (yol, kaldırım) için City Kit Roads trafik lambası/levha/bariyerleri ve öncelik 3 (ağaç, çit, sokak
  mobilyası) bu ara sürümde yalnız depo çevresinde; şehrin geri kalanına yayılmadı.
- Binalar (öncelik 4), kıyı/liman, ses paketleri sonraki aşamalarda.

## Ek: türevleri yeniden üretme komutları
`K` = açılmış Kenney klasörü. Dosya adlarındaki boşluk için tırnak kullanın.
```
node tools/prepare-prop.mjs forklift_city src/assets/forklift.json --paint=forklift --front=-x --norm=length --tris=900 --far=900
node tools/prepare-prop.mjs k_container_a "$K/kenney_city-kit-industrial_2.0/Models/GLB format/shipping-container-a.glb" --nearest --norm=length --front=+z --tris=402 --far=402   # b, c aynı
node tools/prepare-prop.mjs k_pallet "$K/kenney_retro-urban-kit/Models/GLB format/pallet.glb" --norm=length --tris=200 --far=200
node tools/prepare-prop.mjs k_box "$K/kenney_survival-kit/Models/GLB format/box.glb" --nearest --norm=length --tris=200 --far=200 --paint=kraft
node tools/prepare-prop.mjs k_barrel "$K/kenney_survival-kit/Models/GLB format/barrel.glb" --nearest --norm=height --tris=420 --far=150
node tools/prepare-prop.mjs k_lamp "$K/kenney_city-kit-roads/Models/GLB format/light-square-double.glb" --nearest --norm=height --tris=200 --far=200
node tools/prepare-prop.mjs k_dumpster "$K/kenney_retro-urban-kit/Models/GLB format/detail-dumpster-closed.glb" --norm=length --tris=200 --far=200
```
