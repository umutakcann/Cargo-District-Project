# Cargo District · ComfyUI istem listesi

Her nesnede **Pozitif** kutusu tam istemdir (ortak stil dahil). **Negatif** istem hepsinde aynı — bir kez yapıştırman yeter:

```
text, letters, numbers, logo, brand, watermark, signature, people, multiple objects, cropped, cut off, background scene, ground plane, heavy shadow, photorealistic, noise, grain, blurry, lowres, deformed, extra wheels, floating parts, transparent glass interior, fisheye, top-down, side view only
```

Başlangıç: 1024×1024 (tır/gemi/AVM için 1344×768), 25–30 adım, SDXL için CFG 5–7 / Flux için guidance 3–4, batch 4, seed'i nesne başına kaydet.
Sıra numaraları önerilen üretim sırasıdır (ilk 9: ilk akşam). P1 → P2 → P3. Ayrıntılı kurallar: `CargoDistrict_ComfyUI_Model_Listesi.pdf`.

## P1

### 01. Merkez Depo · seviye 1 · `bld_depot_1`
Alan 2×2 · üçgen 2–4k · bugün: kodla + GLB kabuk · Uygulama ikonu C ile aynı dil. Kapı açık/kapalı iki varyant iyi olur.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small logistics warehouse, cream walls, blue corrugated metal roof, one large roll-up loading door, small loading dock with ramp, stacked cardboard boxes
```

### 02. Minibüs / panelvan (van) · `veh_van`
Alan 1 araç · üçgen 1.5–3k · bugün: kodla çizili · +X ön yön, taban Y=0. Kapasite 10 — en küçük araç; üçünün boy farkı okunmalı.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small delivery panel van, cream body, petrol blue cab accents, short rounded hood, sliding side door, rear double doors, four chunky wheels
```

### 03. Orta kamyon (medium) · `veh_medium`
Alan 1 araç · üçgen 2–4k · bugün: kodla çizili · Kapasite 25. Kasa ayrı düğüm (yük göstergesi için).

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, medium box truck, cream cargo box, petrol blue cab, rounded cab roof, rear roll-up door, dual rear wheels
```

### 04. Bahçeli ev · `city_house_garden`
Alan 2×2 · üçgen 0.8–1.5k · bugün: kodla · 3 renk/çatı varyantı.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small mediterranean house, white plaster walls, terracotta tile roof, blue shutters, small garden fence
```

### 05. Market · `bld_market`
Alan 2×2 · üçgen 1.5–3k · bugün: kodla · İşlenmiş gıda tüketir.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small neighborhood grocery store, striped awning, fruit and vegetable crates out front, big shop window (no text)
```

### 06. Çiftlik · `bld_farm`
Alan 4×4 · üçgen 3–5k · bugün: kodla · Ham gıda üreticisi. Tarla dokusu ayrı (bkz. E).

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, cozy farm compound, red barn with white trim, round grain silo, wooden fence, small vegetable crates
```

### 07. Buğday tarlası karesi · `crop_wheat`
Alan 1×1 · üçgen 300–800 · bugün: kodla · Döşenebilir; büyüme 3 aşama (filiz/yarı/olgun).

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, square patch of golden wheat field, dense stylized stalks, soil edges
```

### 08. Zeytin ağacı · `nat_olive_tree`
Alan 1×1 · üçgen 200–500 · bugün: kodla · 3 boy varyantı.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, stylized olive tree, twisted trunk, round silver-green canopy
```

### 09. Palet + koliler · `prop_pallet`
Alan — · üçgen 100–300 · bugün: GLB var · Palet ve yük ayrı düğüm.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, wooden pallet stacked with kraft cardboard boxes, plain tape, no labels
```

### 10. Tır (çekici + dorse) · `veh_truck`
Alan 1 araç · üçgen 3–5k · bugün: GLB var (semiTruck) · Çekici ve dorse ayrı düğüm. Mevcut modeli değiştirmek isteğe bağlı.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, semi truck tractor with long cargo trailer, cream trailer, petrol blue tractor cab, simple details, many chunky wheels
```

### 11. Fabrika (ticari ürün) · `bld_factory`
Alan 3×3 · üçgen 3–5k · bugün: kodla · Ticari ürün (mavi) üreticisi.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small friendly factory, sawtooth roof, blue walls, one short brick chimney, loading bay with boxes
```

### 12. İşleme tesisi (gıda) · `bld_processor`
Alan 3×3 · üçgen 3–5k · bugün: kodla · Ham gıda → işlenmiş gıda.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small food processing plant, cream walls, orange accents, two short stainless tanks, conveyor hatch, small loading bay
```

### 13. Mısır tarlası karesi · `crop_corn`
Alan 1×1 · üçgen 400–900 · bugün: kodla · 3 aşama.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, square patch of corn field, tall green stalks with yellow cobs, soil edges
```

### 14. Ayçiçeği tarlası karesi · `crop_sunflower`
Alan 1×1 · üçgen 400–900 · bugün: kodla · 3 aşama.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, square patch of sunflower field, bright yellow heads facing the same direction
```

## P2

### 15. Forklift (depo) · `veh_forklift`
Alan — · üçgen 1.5–3k · bugün: GLB var · Mast taşıyıcısı ayrı düğüm, dikey Y pivot (WAREHOUSE_ASSET_HANDOFF.md).

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, compact warehouse forklift, yellow safety body, dark mast with two forks, small overhead guard cage, seated driver seat (empty)
```

### 16. Kargo uçağı · `veh_plane`
Alan — · üçgen 3–5k · bugün: kodla çizili · Hava kargo hattı. Yazı/logo yok.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, chunky cargo airplane, cream fuselage with turquoise stripe, high wings, two small jet engines under the wings, wide rear cargo ramp
```

### 17. Traktör (tarla) · `veh_tractor`
Alan 1 araç · üçgen 1.5–3k · bugün: kodla çizili · Tarla ekim/hasat animasyonunda kullanılır.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small farm tractor, red-orange body, big rear wheels, small front wheels, rounded cab with roof, short exhaust pipe
```

### 18. Merkez Depo · seviye 2 · `bld_depot_2`
Alan 2×2 · üçgen 3–5k · bugün: kodla · Kapasite yükseltmesi.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, medium logistics warehouse, two roll-up loading doors, extended loading dock, rooftop skylights, pallets with boxes outside
```

### 19. Otel (premium) · `bld_hotel`
Alan 3×2 · üçgen 3–5k · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, boutique seaside hotel, terracotta roof, white plaster walls, small balconies with plants, blue shutters, palm in a pot by the door
```

### 20. Alışveriş merkezi · `bld_mall`
Alan 4×3 · üçgen 4–6k · bugün: kodla · Ticari ürün tüketir. Tabela yazısı yok.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, compact shopping mall, glass entrance canopy, cream facade, turquoise accents, small rooftop parking
```

### 21. Yapı malzemesi tesisi · `bld_materials`
Alan 3×3 · üçgen 3–5k · bugün: kodla · Malzeme (kahve) üreticisi.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, building materials yard, brick kiln with chimney, stacked bricks and timber planks, small gantry crane
```

### 22. Klinik · `svc_clinic`
Alan 2×2 · üçgen 1.5–3k · bugün: kodla · Kızıl haç kullanılmaz (koruma altında).

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small health clinic, white walls, teal trim, simple green leaf emblem above the door, entrance canopy
```

### 23. İtfaiye · `svc_fire`
Alan 2×2 · üçgen 2–3k · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small fire station, red brick, two big garage doors, small hose tower
```

### 24. Park · `svc_park`
Alan 2×2 · üçgen 1–2k · bugün: kodla · Zemin dahil (tek parça).

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small city park, round trees, curved path, wooden bench, flower beds, small pond
```

### 25. Karakol · `svc_police`
Alan 2×2 · üçgen 1.5–3k · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small police station, navy blue and white walls, flat roof, blue lamp above the door
```

### 26. Okul · `svc_school`
Alan 3×2 · üçgen 2–4k · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small two-story school building, yellow walls, terracotta roof, small bell tower, small playground
```

### 27. Apartman · `city_apartment`
Alan 2×2 · üçgen 1.5–3k · bugün: GLB var (Tripo)

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, four-story mediterranean apartment building, cream walls, terracotta roof, small balconies with simple railings
```

### 28. Köprü (1 kare) · `city_bridge`
Alan 1×1 · üçgen 0.5–1k · bugün: kodla · Döşenebilir parça.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, short stone arch road bridge segment, low parapets
```

### 29. Kafe · `city_cafe`
Alan 1×1 · üçgen 0.6–1.2k · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, tiny seaside cafe, umbrella tables outside, terracotta roof, string lights
```

### 30. Dükkân · `city_shop`
Alan 1×1 · üçgen 0.6–1k · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, tiny corner shop, striped awning, display window (no text), potted plant
```

### 31. İnşaat alanı · `city_site`
Alan 2×2 · üçgen 1–2k · bugün: kodla · İnşaat süresince görünür.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small construction site, scaffolding around a half-built wall, cement mixer, stacked bricks, safety fence
```

### 32. Zeytinlik karesi · `crop_olive`
Alan 1×1 · üçgen 400–900 · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, square olive grove patch, two small olive trees, dry grass and soil
```

### 33. Servi · `nat_cypress`
Alan 1×1 · üçgen 150–400 · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, tall slim cypress tree, dark green, rounded top
```

### 34. Çam · `nat_pine`
Alan 1×1 · üçgen 200–500 · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, stylized umbrella pine tree, flat wide canopy, tall trunk
```

### 35. Konteyner · `prop_container`
Alan — · üçgen 100–250 · bugün: GLB var · 4 renk.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, single shipping container, corrugated sides, plain color, no logos
```

## P3

### 36. Konteyner gemisi · `veh_ship`
Alan — · üçgen 4–6k · bugün: GLB var · Konteynerler ayrı düğüm olursa yük göstergesi yapılabilir.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small stylized container ship, dark navy hull, cream bridge tower at the stern, stacked colorful shipping containers on deck
```

### 37. Römorkör · `veh_tug`
Alan — · üçgen 1–2k · bugün: GLB var (Kenney)

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small harbor tug boat, red hull, cream cabin, black rubber fenders around the hull, short mast
```

### 38. Hava kargo terminali · `bld_air_terminal`
Alan 3×2 · üçgen 4–6k · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small air cargo terminal, curved metal roof, large hangar door, small control tower, cargo containers
```

### 39. Merkez Depo · seviye 3 · `bld_depot_3`
Alan 2×2 · üçgen 4–6k · bugün: kodla · Rampa yükseltmesi.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, large modern distribution center, three loading docks, turquoise accent stripe, rooftop solar panels, small office block on the side
```

### 40. Liman vinci (rıhtım) · `bld_quay_crane`
Alan 2×1 · üçgen 2–4k · bugün: kodla · Boom ve araba ayrı düğüm.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, harbor container gantry crane, turquoise steel frame, tall legs, horizontal boom, hanging spreader
```

### 41. Eğlence merkezi · `svc_fun`
Alan 3×2 · üçgen 3–5k · bugün: kodla · Ticari ürün tüketir.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small amusement center, colorful tent roof, tiny ferris wheel, ticket booth
```

### 42. Nehir Meydanı · `svc_plaza`
Alan 2×2 · üçgen 1.5–3k · bugün: kodla · Bölüm ödülü.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small stone town square, central fountain, lamp posts, benches, potted olive trees
```

### 43. Deniz feneri · `city_lighthouse`
Alan 1×1 · üçgen 1–2k · bugün: GLB var · Yenilemek isteğe bağlı.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, coastal lighthouse, white tower with red bands, small lantern room, stone base
```

### 44. Depo kulübesi · `city_shed`
Alan 1×1 · üçgen 0.3–0.6k · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small wooden storage shed, corrugated roof, single door
```

### 45. Şehir merkezi kulesi · `city_tower`
Alan 2×2 · üçgen 2–3k · bugün: kodla · Simge yapı, tek tane.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, modest downtown office tower, glass and cream stone, stepped roof
```

### 46. Çit bitkisi · `nat_hedge`
Alan 1×1 · üçgen 100–300 · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, short boxy green hedge with rounded edges
```

### 47. Varil · `prop_barrel`
Alan — · üçgen 80–200 · bugün: GLB var

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, metal barrel, rounded rims, plain color
```

### 48. Bank · `prop_bench`
Alan — · üçgen 80–200 · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, simple wooden park bench, dark metal legs
```

### 49. Bayrak direği · `prop_flag`
Alan — · üçgen 60–150 · bugün: kodla · Gerçek ülke bayrağı yok.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, flagpole with a plain turquoise pennant, no emblem
```

### 50. Çeşme · `prop_fountain`
Alan — · üçgen 300–600 · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small round stone fountain, two tiers
```

### 51. Sokak lambası · `prop_lamp`
Alan — · üçgen 80–200 · bugün: GLB var · Gece ışığı için ampul ayrı malzeme.

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, classic street lamp post, dark green, single lantern
```

### 52. Depolama tankı · `prop_tank`
Alan — · üçgen 150–300 · bugün: kodla

```
cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, plain light gray background, no ground, no scenery, small cylindrical storage tank, cream color, ladder on the side
```
