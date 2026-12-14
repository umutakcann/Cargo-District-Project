# Cargo District · ComfyUI istem listesi (v2 — ayrıntılı, kadraj korumalı)

Her nesnede iki tam istem var: **SDXL** (etiket + vurgu) ve **Flux** (doğal cümle). Modeline uyanı pozitif kutuya olduğu gibi yapıştır.
Boyutu (en-boy) **Empty Latent Image** düğümüne gir — uzun nesneyi kare kutuya sığdırmaya çalışmak yarım görselin ana sebebi.

**Negatif (SDXL)** — hepsinde aynı:

```
(cropped:1.4), (out of frame:1.4), (cut off:1.3), partially visible, close-up, macro, zoomed in, tight framing, object touching the image edges, text, letters, numbers, logo, brand, watermark, signature, people, multiple objects, duplicate, background scene, landscape, ground plane, floor, heavy shadow, photorealistic, noise, grain, blurry, lowres, deformed, extra wheels, floating parts, fisheye, top-down view, side view only
```

Ayarlar: 28–32 adım · SDXL CFG 5–6, dpmpp_2m karras · Flux guidance 3–3.5, euler simple · batch 4 · beğenilen seed'i kaydet.
Hâlâ taşıyorsa: `(zoomed out:1.3)` → `1.5`, `60 percent` → `45 percent`; ya da çıkan görseli *Pad Image for Outpainting* ile her yandan 128–256 px büyütüp doldur.
Sıra numaraları önerilen üretim sırasıdır (ilk 9: ilk akşam). Ayrıntılı kurallar: `CargoDistrict_ComfyUI_Model_Listesi.pdf`.

## P1

### 01. Merkez Depo · seviye 1 · `bld_depot_1` · 1024×1024
Alan 2×2 · üçgen 2–4k · bugün: kodla + GLB kabuk · Uygulama ikonu C ile aynı dil. Kapı açık/kapalı iki varyant iyi olur.

**SDXL**
```
(a single small logistics warehouse:1.3), a single-story rectangular building with cream plaster walls and a blue corrugated metal gable roof, one large gray roll-up loading door on the front facade, half open with warm light inside, a raised concrete loading dock in front of the door with a short ramp and yellow-black safety stripes on the dock edge, two wooden pallets stacked with kraft cardboard boxes beside the dock, a small side door and two small windows with blue frames, a simple wall lamp above the loading door, a square concrete base plate exactly the size of the building footprint, whole building including roof ridge and loading dock visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small logistics warehouse, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a single-story rectangular building with cream plaster walls and a blue corrugated metal gable roof, one large gray roll-up loading door on the front facade, half open with warm light inside, a raised concrete loading dock in front of the door with a short ramp and yellow-black safety stripes on the dock edge, two wooden pallets stacked with kraft cardboard boxes beside the dock, a small side door and two small windows with blue frames, a simple wall lamp above the loading door, and a square concrete base plate exactly the size of the building footprint. Framing: whole building including roof ridge and loading dock visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 02. Minibüs / panelvan (van) · `veh_van` · 1344×768
Alan 1 araç · üçgen 1.5–3k · bugün: kodla çizili · +X ön yön, taban Y=0. Kapasite 10 — en küçük araç; üçünün boy farkı okunmalı.

**SDXL**
```
(a single small delivery panel van:1.3), a compact boxy body with softly rounded corners and a short sloped hood, cream painted body with a petrol blue lower stripe and petrol blue bumpers, a large windshield and two small side windows only at the front cabin, a sliding side door outline on the cargo section and rear double doors, four chunky black rubber wheels with simple gray hubcaps, small round headlights and a simple front grille without any badge, side mirrors and a roof with a slight curve, vehicle facing toward the front-left of the image, whole van from bumper to bumper visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small delivery panel van, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a compact boxy body with softly rounded corners and a short sloped hood, cream painted body with a petrol blue lower stripe and petrol blue bumpers, a large windshield and two small side windows only at the front cabin, a sliding side door outline on the cargo section and rear double doors, four chunky black rubber wheels with simple gray hubcaps, small round headlights and a simple front grille without any badge, and side mirrors and a roof with a slight curve. Framing: vehicle facing toward the front-left of the image, whole van from bumper to bumper visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 03. Orta kamyon (medium) · `veh_medium` · 1344×768
Alan 1 araç · üçgen 2–4k · bugün: kodla çizili · Kapasite 25. Kasa ayrı düğüm (yük göstergesi için).

**SDXL**
```
(a single medium box delivery truck:1.3), a short rounded petrol blue cab and a separate tall cream cargo box behind it, the cargo box about twice as long as the cab and slightly taller than the cab roof, a rear roll-up door with horizontal ribs on the back of the box, single front wheels and dual rear wheels, six chunky black tires in total, a big windshield, round headlights, small orange side marker lights, a dark chassis rail visible under the box between the wheels, no lettering or logo anywhere on the box, truck facing the front-left, the complete truck including the rear door visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single medium box delivery truck, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a short rounded petrol blue cab and a separate tall cream cargo box behind it, the cargo box about twice as long as the cab and slightly taller than the cab roof, a rear roll-up door with horizontal ribs on the back of the box, single front wheels and dual rear wheels, six chunky black tires in total, a big windshield, round headlights, small orange side marker lights, and no lettering or logo anywhere on the box. Framing: a dark chassis rail visible under the box between the wheels; truck facing the front-left, the complete truck including the rear door visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 04. Bahçeli ev · `city_house_garden` · 1024×1024
Alan 2×2 · üçgen 0.8–1.5k · bugün: kodla · 3 renk/çatı varyantı.

**SDXL**
```
(a single small mediterranean house:1.3), a two-story cube-shaped house with white plaster walls, a terracotta tile hip roof with a small chimney, blue wooden shutters on four windows and a blue front door, a small front garden with a low white wall and a gate, a lemon tree and pots of flowers in the garden, a square base plate matching the footprint, whole house and garden visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small mediterranean house, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a two-story cube-shaped house with white plaster walls, a terracotta tile hip roof with a small chimney, blue wooden shutters on four windows and a blue front door, a small front garden with a low white wall and a gate, a lemon tree and pots of flowers in the garden, and a square base plate matching the footprint. Framing: whole house and garden visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 05. Market · `bld_market` · 1024×1024
Alan 2×2 · üçgen 1.5–3k · bugün: kodla · İşlenmiş gıda tüketir.

**SDXL**
```
(a single small neighborhood grocery store:1.3), a one-story corner shop with warm cream walls and a flat roof with a small parapet, a red and white striped fabric awning over the front, a large shop window showing shelves of colorful produce, no text on the glass, wooden crates of red apples, oranges and green vegetables on a stand out front, a glass front door with a small step, a small square paved base plate matching the footprint, whole shop and awning visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small neighborhood grocery store, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a one-story corner shop with warm cream walls and a flat roof with a small parapet, a red and white striped fabric awning over the front, a large shop window showing shelves of colorful produce, no text on the glass, wooden crates of red apples, oranges and green vegetables on a stand out front, a glass front door with a small step, and a small square paved base plate matching the footprint. Framing: whole shop and awning visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 06. Çiftlik · `bld_farm` · 1024×1024
Alan 4×4 · üçgen 3–5k · bugün: kodla · Ham gıda üreticisi. Tarla dokusu ayrı (bkz. E).

**SDXL**
```
(a single cozy farm compound:1.3), a red wooden barn with white trim, white X-shaped door braces and a dark gray gable roof, one round light gray grain silo with a domed top standing next to the barn, a short wooden rail fence running along two sides of a square grassy base plate, a few wooden crates of vegetables and a hay bale near the barn door, a small water trough and a tiny tree in one corner, barn, silo and fence all fully visible on one square grass tile, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single cozy farm compound, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a red wooden barn with white trim, white X-shaped door braces and a dark gray gable roof, one round light gray grain silo with a domed top standing next to the barn, a short wooden rail fence running along two sides of a square grassy base plate, a few wooden crates of vegetables and a hay bale near the barn door, and a small water trough and a tiny tree in one corner. Framing: barn, silo and fence all fully visible on one square grass tile. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 07. Buğday tarlası karesi · `crop_wheat` · 1024×1024
Alan 1×1 · üçgen 300–800 · bugün: kodla · Döşenebilir; büyüme 3 aşama (filiz/yarı/olgun).

**SDXL**
```
(a single square patch of golden wheat field:1.3), a square tile of brown soil with neat straight rows, dense golden wheat stalks with stylized ears filling the tile, stalks all about the same height and slightly leaning in one direction, a thin visible soil border around the edges, the entire square tile visible from a three-quarter view with space around it, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single square patch of golden wheat field, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a square tile of brown soil with neat straight rows, dense golden wheat stalks with stylized ears filling the tile, and stalks all about the same height and slightly leaning in one direction. Framing: a thin visible soil border around the edges; the entire square tile visible from a three-quarter view with space around it. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 08. Zeytin ağacı · `nat_olive_tree` · 1024×1024
Alan 1×1 · üçgen 200–500 · bugün: kodla · 3 boy varyantı.

**SDXL**
```
(a single stylized olive tree:1.3), a short twisted gray-brown trunk splitting into two thick branches, a round fluffy canopy made of several silver-green leaf clusters, a few tiny dark olives visible in the leaves, a small round patch of dry soil at the base, whole tree from roots to top of the canopy visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single stylized olive tree, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a short twisted gray-brown trunk splitting into two thick branches, a round fluffy canopy made of several silver-green leaf clusters, and a small round patch of dry soil at the base. Framing: a few tiny dark olives visible in the leaves; whole tree from roots to top of the canopy visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 09. Palet + koliler · `prop_pallet` · 1024×1024
Alan — · üçgen 100–300 · bugün: GLB var · Palet ve yük ayrı düğüm.

**SDXL**
```
(a single wooden pallet stacked with cardboard boxes:1.3), a light wooden pallet with visible slats and gaps, six kraft brown cardboard boxes stacked in two layers, plain beige packing tape on each box, no labels or printing, boxes slightly different sizes for a natural look, whole pallet and top box visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single wooden pallet stacked with cardboard boxes, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has six kraft brown cardboard boxes stacked in two layers, plain beige packing tape on each box, no labels or printing, and boxes slightly different sizes for a natural look. Framing: a light wooden pallet with visible slats and gaps; whole pallet and top box visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 10. Tır (çekici + dorse) · `veh_truck` · 1344×768
Alan 1 araç · üçgen 3–5k · bugün: GLB var (semiTruck) · Çekici ve dorse ayrı düğüm. Mevcut modeli değiştirmek isteğe bağlı.

**SDXL**
```
(a single semi truck with a long cargo trailer:1.3), a petrol blue cab-over tractor unit with a rounded roof fairing, a long cream box trailer, about three times the length of the tractor, connected by a visible fifth-wheel coupling, six chunky wheels on the tractor and six on the trailer rear axles, trailer landing legs folded under the front of the trailer, two short vertical exhaust stacks behind the cab, plain trailer sides with subtle panel seams and no text, the full length of tractor and trailer visible with empty space before the bumper and after the trailer doors, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single semi truck with a long cargo trailer, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a petrol blue cab-over tractor unit with a rounded roof fairing, six chunky wheels on the tractor and six on the trailer rear axles, trailer landing legs folded under the front of the trailer, two short vertical exhaust stacks behind the cab, and plain trailer sides with subtle panel seams and no text. Framing: a long cream box trailer, about three times the length of the tractor, connected by a visible fifth-wheel coupling; the full length of tractor and trailer visible with empty space before the bumper and after the trailer doors. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 11. Fabrika (ticari ürün) · `bld_factory` · 1024×1024
Alan 3×3 · üçgen 3–5k · bugün: kodla · Ticari ürün (mavi) üreticisi.

**SDXL**
```
(a single small friendly factory:1.3), a blue-walled factory hall with a cream sawtooth roof made of four slanted roof segments with skylights, one short red brick chimney with a white top band, a front loading bay with a roll-up door and a stack of blue boxes on a pallet, large factory windows with cream frames along the side, a square concrete base plate matching the footprint, whole factory including the chimney top visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small friendly factory, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a blue-walled factory hall with a cream sawtooth roof made of four slanted roof segments with skylights, one short red brick chimney with a white top band, a front loading bay with a roll-up door and a stack of blue boxes on a pallet, large factory windows with cream frames along the side, and a square concrete base plate matching the footprint. Framing: whole factory including the chimney top visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 12. İşleme tesisi (gıda) · `bld_processor` · 1024×1024
Alan 3×3 · üçgen 3–5k · bugün: kodla · Ham gıda → işlenmiş gıda.

**SDXL**
```
(a single small food processing plant:1.3), a cream industrial building with an orange accent band and a low shed roof, two short round stainless steel tanks with ladders on one side, a covered conveyor bridge connecting the tanks to the main hall, one roll-up loading bay with a small dock, a few roof vents and one short pipe, a square concrete base plate matching the footprint, complete plant visible with empty space around it, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small food processing plant, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a cream industrial building with an orange accent band and a low shed roof, two short round stainless steel tanks with ladders on one side, a covered conveyor bridge connecting the tanks to the main hall, one roll-up loading bay with a small dock, a few roof vents and one short pipe, and a square concrete base plate matching the footprint. Framing: complete plant visible with empty space around it. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 13. Mısır tarlası karesi · `crop_corn` · 1024×1024
Alan 1×1 · üçgen 400–900 · bugün: kodla · 3 aşama.

**SDXL**
```
(a single square patch of corn field:1.3), a square tile of brown soil with straight rows, tall green corn stalks with long leaves, yellow corn cobs with green husks on the stalks, a thin soil border around the edges, the entire square tile visible with space around it, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single square patch of corn field, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a square tile of brown soil with straight rows, tall green corn stalks with long leaves, yellow corn cobs with green husks on the stalks, and a thin soil border around the edges. Framing: the entire square tile visible with space around it. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 14. Ayçiçeği tarlası karesi · `crop_sunflower` · 1024×1024
Alan 1×1 · üçgen 400–900 · bugün: kodla · 3 aşama.

**SDXL**
```
(a single square patch of sunflower field:1.3), a square tile of brown soil with straight rows, tall sunflowers with bright yellow petals and dark brown centers, all flower heads facing the same direction toward the viewer, green leaves along the stems, a thin soil border around the edges, the entire square tile visible with space around it, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single square patch of sunflower field, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a square tile of brown soil with straight rows, tall sunflowers with bright yellow petals and dark brown centers, all flower heads facing the same direction toward the viewer, green leaves along the stems, and a thin soil border around the edges. Framing: the entire square tile visible with space around it. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

## P2

### 15. Forklift (depo) · `veh_forklift` · 1024×1024
Alan — · üçgen 1.5–3k · bugün: GLB var · Mast taşıyıcısı ayrı düğüm, dikey Y pivot (WAREHOUSE_ASSET_HANDOFF.md).

**SDXL**
```
(a single compact warehouse forklift:1.3), a short rounded yellow body with a dark gray counterweight at the back, a tall dark gray mast at the front with two flat steel forks lowered near the floor, a small overhead protective cage made of thin dark bars over an empty seat, a small steering wheel and a simple control lever, two big front tires and two small rear tires, all black, a small amber warning light on top of the cage, forklift facing the front-left, forks fully visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single compact warehouse forklift, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a short rounded yellow body with a dark gray counterweight at the back, a tall dark gray mast at the front with two flat steel forks lowered near the floor, a small overhead protective cage made of thin dark bars over an empty seat, a small steering wheel and a simple control lever, two big front tires and two small rear tires, all black, and a small amber warning light on top of the cage. Framing: forklift facing the front-left, forks fully visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 16. Kargo uçağı · `veh_plane` · 1344×768
Alan — · üçgen 3–5k · bugün: kodla çizili · Hava kargo hattı. Yazı/logo yok.

**SDXL**
```
(a single chunky cargo airplane:1.3), a short wide rounded fuselage in cream with one turquoise stripe along the side, high-mounted straight wings with two small round jet engines hanging under them, a T-shaped tail with a turquoise tail fin and no emblem, a raised rear cargo ramp door under the tail, small round cockpit windows and short sturdy landing gear, whole aircraft visible from nose to tail and wingtip to wingtip, plenty of space around the wingtips, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single chunky cargo airplane, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a short wide rounded fuselage in cream with one turquoise stripe along the side, high-mounted straight wings with two small round jet engines hanging under them, a T-shaped tail with a turquoise tail fin and no emblem, a raised rear cargo ramp door under the tail, and small round cockpit windows and short sturdy landing gear. Framing: whole aircraft visible from nose to tail and wingtip to wingtip, plenty of space around the wingtips. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 17. Traktör (tarla) · `veh_tractor` · 1024×1024
Alan 1 araç · üçgen 1.5–3k · bugün: kodla çizili · Tarla ekim/hasat animasyonunda kullanılır.

**SDXL**
```
(a single small farm tractor:1.3), a bright red-orange hood and body with cream wheel rims, two very large rear tires with deep chunky treads and two small front tires, a small rounded cabin with a flat roof and large windows, a short vertical exhaust pipe on the hood, a simple rear hitch bar, mudguards over the rear wheels, tractor facing the front-left, all four wheels visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small farm tractor, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a bright red-orange hood and body with cream wheel rims, two very large rear tires with deep chunky treads and two small front tires, a small rounded cabin with a flat roof and large windows, a short vertical exhaust pipe on the hood, a simple rear hitch bar, and mudguards over the rear wheels. Framing: tractor facing the front-left, all four wheels visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 18. Merkez Depo · seviye 2 · `bld_depot_2` · 1024×1024
Alan 2×2 · üçgen 3–5k · bugün: kodla · Kapasite yükseltmesi.

**SDXL**
```
(a single medium logistics warehouse:1.3), a wider single-story warehouse with cream walls and a blue corrugated roof with three rooftop skylights, two large roll-up loading doors side by side on the front facade, a long raised loading dock with two ramps and yellow-black safety edges, pallets with stacked kraft boxes and a small hand pallet truck outside, a small office corner with a window and a door on one side, a square concrete base plate matching the footprint, entire building visible with space around it, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single medium logistics warehouse, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a wider single-story warehouse with cream walls and a blue corrugated roof with three rooftop skylights, two large roll-up loading doors side by side on the front facade, a long raised loading dock with two ramps and yellow-black safety edges, pallets with stacked kraft boxes and a small hand pallet truck outside, a small office corner with a window and a door on one side, and a square concrete base plate matching the footprint. Framing: entire building visible with space around it. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 19. Otel (premium) · `bld_hotel` · 1024×1024
Alan 3×2 · üçgen 3–5k · bugün: kodla

**SDXL**
```
(a single boutique seaside hotel:1.3), a three-story building with white plaster walls and a terracotta tile hip roof, blue wooden shutters on every window, small balconies with white railings and potted red geraniums, an arched entrance with a small canopy and two potted palms, a little rooftop terrace with an umbrella on one side, a paved base plate matching the footprint, whole hotel including roof visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single boutique seaside hotel, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a three-story building with white plaster walls and a terracotta tile hip roof, blue wooden shutters on every window, small balconies with white railings and potted red geraniums, an arched entrance with a small canopy and two potted palms, a little rooftop terrace with an umbrella on one side, and a paved base plate matching the footprint. Framing: whole hotel including roof visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 20. Alışveriş merkezi · `bld_mall` · 1344×768
Alan 4×3 · üçgen 4–6k · bugün: kodla · Ticari ürün tüketir. Tabela yazısı yok.

**SDXL**
```
(a single compact shopping mall:1.3), a wide two-story building with cream facade panels and turquoise accent bands, a big curved glass entrance canopy in the center, large display windows on the ground floor, no signs or text, a small rooftop parking area with three tiny cars, a few planters with round shrubs along the front, a rectangular paved base plate matching the footprint, full width of the building visible with margin on both sides, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single compact shopping mall, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a wide two-story building with cream facade panels and turquoise accent bands, a big curved glass entrance canopy in the center, large display windows on the ground floor, no signs or text, a small rooftop parking area with three tiny cars, a few planters with round shrubs along the front, and a rectangular paved base plate matching the footprint. Framing: full width of the building visible with margin on both sides. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 21. Yapı malzemesi tesisi · `bld_materials` · 1024×1024
Alan 3×3 · üçgen 3–5k · bugün: kodla · Malzeme (kahve) üreticisi.

**SDXL**
```
(a single building materials yard:1.3), a small brick kiln building with a tall square brick chimney, neat stacks of red bricks on pallets and stacks of light timber planks, a small yellow gantry crane over the storage area, a pile of sand and a cement silo on short legs, a low fence around a square gravel base plate, entire yard and chimney top visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single building materials yard, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a small brick kiln building with a tall square brick chimney, neat stacks of red bricks on pallets and stacks of light timber planks, a small yellow gantry crane over the storage area, a pile of sand and a cement silo on short legs, and a low fence around a square gravel base plate. Framing: entire yard and chimney top visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 22. Klinik · `svc_clinic` · 1024×1024
Alan 2×2 · üçgen 1.5–3k · bugün: kodla · Kızıl haç kullanılmaz (koruma altında).

**SDXL**
```
(a single small health clinic:1.3), a one-story building with white walls and teal trim, a flat roof with a low parapet, a simple green leaf emblem above the entrance, no letters, a wide glass entrance door under a curved canopy, a small ramp with a railing next to the steps, two potted shrubs by the door, a paved base plate matching the footprint, whole building visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small health clinic, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a one-story building with white walls and teal trim, a flat roof with a low parapet, a simple green leaf emblem above the entrance, no letters, a wide glass entrance door under a curved canopy, a small ramp with a railing next to the steps, two potted shrubs by the door, and a paved base plate matching the footprint. Framing: whole building visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 23. İtfaiye · `svc_fire` · 1024×1024
Alan 2×2 · üçgen 2–3k · bugün: kodla

**SDXL**
```
(a single small fire station:1.3), red brick walls and a dark gray flat roof, two large white garage doors with small windows, a slim square hose drying tower on one side, a red lamp above each garage door, a concrete apron in front of the doors, a paved base plate matching the footprint, entire station and tower top visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small fire station, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has red brick walls and a dark gray flat roof, two large white garage doors with small windows, a slim square hose drying tower on one side, a red lamp above each garage door, a concrete apron in front of the doors, and a paved base plate matching the footprint. Framing: entire station and tower top visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 24. Park · `svc_park` · 1024×1024
Alan 2×2 · üçgen 1–2k · bugün: kodla · Zemin dahil (tek parça).

**SDXL**
```
(a single small city park tile:1.3), a square grass base plate with a curved light stone path crossing it, three round stylized trees of different sizes, a wooden bench and a small lamp post beside the path, two colorful flower beds with red and yellow flowers, a tiny round pond with a stone rim, the whole square tile visible with empty space around its edges, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small city park tile, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a square grass base plate with a curved light stone path crossing it, three round stylized trees of different sizes, a wooden bench and a small lamp post beside the path, two colorful flower beds with red and yellow flowers, and a tiny round pond with a stone rim. Framing: the whole square tile visible with empty space around its edges. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 25. Karakol · `svc_police` · 1024×1024
Alan 2×2 · üçgen 1.5–3k · bugün: kodla

**SDXL**
```
(a single small police station:1.3), navy blue lower walls and white upper walls, a flat roof with a small antenna, a blue lamp mounted above the front door, a short flight of steps with railings, small windows with dark frames, a paved base plate matching the footprint, whole building visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small police station, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has navy blue lower walls and white upper walls, a flat roof with a small antenna, a blue lamp mounted above the front door, a short flight of steps with railings, small windows with dark frames, and a paved base plate matching the footprint. Framing: whole building visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 26. Okul · `svc_school` · 1024×1024
Alan 3×2 · üçgen 2–4k · bugün: kodla

**SDXL**
```
(a single small two-story school building:1.3), warm yellow walls and a terracotta tile roof, a small bell tower on top of the roof, rows of large windows with white frames, a front entrance with steps and a small canopy, a little playground on one side with a slide and a swing, a paved base plate matching the footprint, complete school and bell tower visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small two-story school building, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has warm yellow walls and a terracotta tile roof, a small bell tower on top of the roof, rows of large windows with white frames, a front entrance with steps and a small canopy, a little playground on one side with a slide and a swing, and a paved base plate matching the footprint. Framing: complete school and bell tower visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 27. Apartman · `city_apartment` · 832×1216
Alan 2×2 · üçgen 1.5–3k · bugün: GLB var (Tripo)

**SDXL**
```
(a single four-story mediterranean apartment building:1.3), cream plaster walls and a terracotta tile roof, small balconies with simple dark railings on every floor, green shutters on the windows, a ground-floor entrance with an arched doorway, a few potted plants on the balconies, a square base plate matching the footprint, entire building from base to roof visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single four-story mediterranean apartment building, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has cream plaster walls and a terracotta tile roof, small balconies with simple dark railings on every floor, green shutters on the windows, a ground-floor entrance with an arched doorway, a few potted plants on the balconies, and a square base plate matching the footprint. Framing: entire building from base to roof visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 28. Köprü (1 kare) · `city_bridge` · 1344×768
Alan 1×1 · üçgen 0.5–1k · bugün: kodla · Döşenebilir parça.

**SDXL**
```
(a single short stone arch road bridge segment:1.3), one rounded stone arch made of light cream blocks, a dark asphalt road deck on top with a cream center line, low stone parapets on both sides, a straight rectangular segment that can tile with copies of itself, complete segment visible including both ends, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single short stone arch road bridge segment, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has one rounded stone arch made of light cream blocks, a dark asphalt road deck on top with a cream center line, low stone parapets on both sides, and a straight rectangular segment that can tile with copies of itself. Framing: complete segment visible including both ends. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 29. Kafe · `city_cafe` · 1024×1024
Alan 1×1 · üçgen 0.6–1.2k · bugün: kodla

**SDXL**
```
(a single tiny seaside cafe:1.3), a small white building with a terracotta roof, two small round tables with turquoise umbrellas outside, a few chairs and string lights over the terrace, a big front window and an open door, a small square paved base plate, whole cafe and terrace visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single tiny seaside cafe, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a small white building with a terracotta roof, two small round tables with turquoise umbrellas outside, a few chairs and string lights over the terrace, a big front window and an open door, and a small square paved base plate. Framing: whole cafe and terrace visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 30. Dükkân · `city_shop` · 1024×1024
Alan 1×1 · üçgen 0.6–1k · bugün: kodla

**SDXL**
```
(a single tiny corner shop:1.3), a one-story cube with pastel peach walls and a flat roof, a green and white striped awning, a display window with colorful goods, no text, a wooden door and one potted plant, a small square base plate, whole shop visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single tiny corner shop, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a one-story cube with pastel peach walls and a flat roof, a green and white striped awning, a display window with colorful goods, no text, a wooden door and one potted plant, and a small square base plate. Framing: whole shop visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 31. İnşaat alanı · `city_site` · 1024×1024
Alan 2×2 · üçgen 1–2k · bugün: kodla · İnşaat süresince görünür.

**SDXL**
```
(a single small construction site tile:1.3), a square dirt base plate surrounded by a low orange safety fence, a half-built brick wall with wooden scaffolding around it, a small orange cement mixer and a wheelbarrow, stacks of bricks and timber planks on pallets, a little yellow traffic cone in one corner, the whole square tile visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small construction site tile, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a square dirt base plate surrounded by a low orange safety fence, a half-built brick wall with wooden scaffolding around it, a small orange cement mixer and a wheelbarrow, stacks of bricks and timber planks on pallets, and a little yellow traffic cone in one corner. Framing: the whole square tile visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 32. Zeytinlik karesi · `crop_olive` · 1024×1024
Alan 1×1 · üçgen 400–900 · bugün: kodla

**SDXL**
```
(a single square olive grove patch:1.3), a square tile of dry light brown soil and patches of dry grass, two small olive trees with twisted trunks and silver-green canopies, a few fallen leaves and small stones, a thin border around the edges, the entire square tile visible with space around it, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single square olive grove patch, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a square tile of dry light brown soil and patches of dry grass, two small olive trees with twisted trunks and silver-green canopies, a few fallen leaves and small stones, and a thin border around the edges. Framing: the entire square tile visible with space around it. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 33. Servi · `nat_cypress` · 832×1216
Alan 1×1 · üçgen 150–400 · bugün: kodla

**SDXL**
```
(a single tall slim cypress tree:1.3), a narrow flame-shaped dark green canopy with a rounded tip, a short brown trunk visible at the bottom, soft layered leaf clumps, a small round soil patch at the base, full tree height visible with space above the tip, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single tall slim cypress tree, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a narrow flame-shaped dark green canopy with a rounded tip, soft layered leaf clumps, and a small round soil patch at the base. Framing: a short brown trunk visible at the bottom; full tree height visible with space above the tip. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 34. Çam · `nat_pine` · 1024×1024
Alan 1×1 · üçgen 200–500 · bugün: kodla

**SDXL**
```
(a single stylized umbrella pine tree:1.3), a tall slightly curved reddish-brown trunk, a flat wide umbrella-shaped dark green canopy on top, a few branches visible under the canopy, a small round soil patch at the base, entire tree including the full width of the canopy visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single stylized umbrella pine tree, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a tall slightly curved reddish-brown trunk, a flat wide umbrella-shaped dark green canopy on top, and a small round soil patch at the base. Framing: a few branches visible under the canopy; entire tree including the full width of the canopy visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 35. Konteyner · `prop_container` · 1344×768
Alan — · üçgen 100–250 · bugün: GLB var · 4 renk.

**SDXL**
```
(a single single shipping container:1.3), a long rectangular steel container with corrugated side walls, plain solid terracotta red paint, no logos or numbers, double doors with vertical locking bars on one end, darker corner castings at all eight corners, full length of the container visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single single shipping container, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a long rectangular steel container with corrugated side walls, plain solid terracotta red paint, no logos or numbers, double doors with vertical locking bars on one end, and darker corner castings at all eight corners. Framing: full length of the container visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

## P3

### 36. Konteyner gemisi · `veh_ship` · 1344×768
Alan — · üçgen 4–6k · bugün: GLB var · Konteynerler ayrı düğüm olursa yük göstergesi yapılabilir.

**SDXL**
```
(a single small stylized container ship:1.3), a dark navy hull with a red lower waterline band and a rounded bow, a cream bridge tower with dark windows at the stern, four short rows of colorful plain shipping containers stacked two high on the deck, a short funnel behind the bridge tower, simple railings along the deck edge, ship shown out of the water as a standalone model, full hull visible from bow to stern, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small stylized container ship, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a dark navy hull with a red lower waterline band and a rounded bow, a cream bridge tower with dark windows at the stern, four short rows of colorful plain shipping containers stacked two high on the deck, a short funnel behind the bridge tower, and simple railings along the deck edge. Framing: ship shown out of the water as a standalone model, full hull visible from bow to stern. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 37. Römorkör · `veh_tug` · 1024×1024
Alan — · üçgen 1–2k · bugün: GLB var (Kenney)

**SDXL**
```
(a single small harbor tug boat:1.3), a short rounded red hull with a cream upper cabin, thick black rubber fenders around the whole hull, a small bridge with wide windows and a short mast with a lamp, a little funnel and a towing bollard on the rear deck, boat shown out of the water as a standalone model, entire hull visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small harbor tug boat, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a short rounded red hull with a cream upper cabin, thick black rubber fenders around the whole hull, a small bridge with wide windows and a short mast with a lamp, and a little funnel and a towing bollard on the rear deck. Framing: boat shown out of the water as a standalone model, entire hull visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 38. Hava kargo terminali · `bld_air_terminal` · 1344×768
Alan 3×2 · üçgen 4–6k · bugün: kodla

**SDXL**
```
(a single small air cargo terminal:1.3), a hangar-like hall with a curved silver metal roof and cream walls, one huge sliding hangar door, partly open, a short slim control tower with a glass cab attached to one side, a few rounded air cargo containers on dollies in front, a rectangular concrete apron base plate matching the footprint, entire terminal and tower top visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small air cargo terminal, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a hangar-like hall with a curved silver metal roof and cream walls, one huge sliding hangar door, partly open, a short slim control tower with a glass cab attached to one side, a few rounded air cargo containers on dollies in front, and a rectangular concrete apron base plate matching the footprint. Framing: entire terminal and tower top visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 39. Merkez Depo · seviye 3 · `bld_depot_3` · 1024×1024
Alan 2×2 · üçgen 4–6k · bugün: kodla · Rampa yükseltmesi.

**SDXL**
```
(a single large modern distribution center:1.3), a long two-level warehouse block with light gray metal walls and a turquoise accent stripe, three loading docks with dock shelters and roll-up doors, rows of dark blue solar panels on the flat roof, a small two-story glass office block attached to one corner, a few pallets of boxes and a parked forklift near the docks, a square concrete base plate matching the footprint, complete building visible, nothing touching the image edges, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single large modern distribution center, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a long two-level warehouse block with light gray metal walls and a turquoise accent stripe, three loading docks with dock shelters and roll-up doors, rows of dark blue solar panels on the flat roof, a small two-story glass office block attached to one corner, a few pallets of boxes and a parked forklift near the docks, and a square concrete base plate matching the footprint. Framing: complete building visible, nothing touching the image edges. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 40. Liman vinci (rıhtım) · `bld_quay_crane` · 832×1216
Alan 2×1 · üçgen 2–4k · bugün: kodla · Boom ve araba ayrı düğüm.

**SDXL**
```
(a single harbor container gantry crane:1.3), a turquoise steel A-frame structure on four tall legs with wheels at the bottom, a long horizontal boom sticking out to the front over the water side, a small operator cabin hanging under the boom, a container spreader hanging from cables under the trolley, diagonal cross braces between the legs, whole crane from wheels to the top of the frame and the full boom visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single harbor container gantry crane, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a turquoise steel A-frame structure on four tall legs with wheels at the bottom, a long horizontal boom sticking out to the front over the water side, a small operator cabin hanging under the boom, a container spreader hanging from cables under the trolley, and diagonal cross braces between the legs. Framing: whole crane from wheels to the top of the frame and the full boom visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 41. Eğlence merkezi · `svc_fun` · 1024×1024
Alan 3×2 · üçgen 3–5k · bugün: kodla · Ticari ürün tüketir.

**SDXL**
```
(a single small amusement center:1.3), a colorful circus-like tent roof with red, yellow and turquoise segments, a tiny ferris wheel with six small cabins on one side, a small ticket booth with a striped awning, string lights hanging between two poles, a paved base plate matching the footprint, whole attraction including the top of the ferris wheel visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small amusement center, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a colorful circus-like tent roof with red, yellow and turquoise segments, a tiny ferris wheel with six small cabins on one side, a small ticket booth with a striped awning, string lights hanging between two poles, and a paved base plate matching the footprint. Framing: whole attraction including the top of the ferris wheel visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 42. Nehir Meydanı · `svc_plaza` · 1024×1024
Alan 2×2 · üçgen 1.5–3k · bugün: kodla · Bölüm ödülü.

**SDXL**
```
(a single small stone town square:1.3), a square base plate paved with light cream stone tiles in a pattern, a round two-tier stone fountain in the center, four classic street lamps at the corners, two wooden benches and four potted olive trees, the complete square tile visible with margin around it, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small stone town square, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a square base plate paved with light cream stone tiles in a pattern, a round two-tier stone fountain in the center, four classic street lamps at the corners, and two wooden benches and four potted olive trees. Framing: the complete square tile visible with margin around it. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 43. Deniz feneri · `city_lighthouse` · 832×1216
Alan 1×1 · üçgen 1–2k · bugün: GLB var · Yenilemek isteğe bağlı.

**SDXL**
```
(a single coastal lighthouse:1.3), a round tapered white tower with two red horizontal bands, a glass lantern room with a dark red domed cap at the top, a small balcony railing around the lantern room, a stone base with a small door and steps, entire lighthouse from base to the tip of the cap visible with space above, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single coastal lighthouse, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a round tapered white tower with two red horizontal bands, a glass lantern room with a dark red domed cap at the top, a small balcony railing around the lantern room, and a stone base with a small door and steps. Framing: entire lighthouse from base to the tip of the cap visible with space above. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 44. Depo kulübesi · `city_shed` · 1024×1024
Alan 1×1 · üçgen 0.3–0.6k · bugün: kodla

**SDXL**
```
(a single small wooden storage shed:1.3), weathered light wood plank walls, a single-slope corrugated metal roof, one wooden door with a small window, a few tools and a barrel beside it, a small square dirt base plate, whole shed visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small wooden storage shed, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has weathered light wood plank walls, a single-slope corrugated metal roof, one wooden door with a small window, a few tools and a barrel beside it, and a small square dirt base plate. Framing: whole shed visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 45. Şehir merkezi kulesi · `city_tower` · 832×1216
Alan 2×2 · üçgen 2–3k · bugün: kodla · Simge yapı, tek tane.

**SDXL**
```
(a single modest downtown office tower:1.3), an eight-story tower with cream stone corners and blue-tinted glass windows, a stepped crown at the top with a small flat roof, a ground-floor lobby with a glass entrance canopy, subtle horizontal bands between floors, a square base plate matching the footprint, whole tower from base to top visible with space above it, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single modest downtown office tower, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has an eight-story tower with cream stone corners and blue-tinted glass windows, a stepped crown at the top with a small flat roof, a ground-floor lobby with a glass entrance canopy, subtle horizontal bands between floors, and a square base plate matching the footprint. Framing: whole tower from base to top visible with space above it. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 46. Çit bitkisi · `nat_hedge` · 1024×1024
Alan 1×1 · üçgen 100–300 · bugün: kodla

**SDXL**
```
(a single short boxy garden hedge:1.3), a rectangular green hedge block with rounded edges, leafy bumpy surface texture, about knee height relative to a person, a thin soil strip at the base, whole hedge visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single short boxy garden hedge, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a rectangular green hedge block with rounded edges, leafy bumpy surface texture, about knee height relative to a person, and a thin soil strip at the base. Framing: whole hedge visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 47. Varil · `prop_barrel` · 1024×1024
Alan — · üçgen 80–200 · bugün: GLB var

**SDXL**
```
(a single metal barrel:1.3), a cylindrical steel drum painted plain blue, two raised rings around the middle and rounded rims, a small cap on the lid, whole barrel visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single metal barrel, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a cylindrical steel drum painted plain blue, two raised rings around the middle and rounded rims, and a small cap on the lid. Framing: whole barrel visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 48. Bank · `prop_bench` · 1344×768
Alan — · üçgen 80–200 · bugün: kodla

**SDXL**
```
(a single wooden park bench:1.3), three warm wooden seat slats and two backrest slats, dark green curved cast metal legs and armrests, simple rounded edges, whole bench visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single wooden park bench, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has three warm wooden seat slats and two backrest slats, dark green curved cast metal legs and armrests, and simple rounded edges. Framing: whole bench visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 49. Bayrak direği · `prop_flag` · 832×1216
Alan — · üçgen 60–150 · bugün: kodla · Gerçek ülke bayrağı yok.

**SDXL**
```
(a single flagpole with a plain pennant:1.3), a slim white pole on a small square stone base, a plain turquoise triangular pennant flag near the top, no emblem or text, a small round ball cap on top of the pole, entire pole from base to tip visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single flagpole with a plain pennant, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a slim white pole on a small square stone base, a plain turquoise triangular pennant flag near the top, no emblem or text, and a small round ball cap on top of the pole. Framing: entire pole from base to tip visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 50. Çeşme · `prop_fountain` · 1024×1024
Alan — · üçgen 300–600 · bugün: kodla

**SDXL**
```
(a single small round stone fountain:1.3), a wide round cream stone basin filled with turquoise water, a smaller second basin on a central column, a small water spout on top, simple carved rim details, whole fountain visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small round stone fountain, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a wide round cream stone basin filled with turquoise water, a smaller second basin on a central column, a small water spout on top, and simple carved rim details. Framing: whole fountain visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 51. Sokak lambası · `prop_lamp` · 832×1216
Alan — · üçgen 80–200 · bugün: GLB var · Gece ışığı için ampul ayrı malzeme.

**SDXL**
```
(a single classic street lamp post:1.3), a slim dark green metal post with a decorative base, a single lantern head with four glass sides and a small cap, a warm yellow bulb visible inside the lantern, entire lamp from base to top visible with space above, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single classic street lamp post, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a slim dark green metal post with a decorative base, and a single lantern head with four glass sides and a small cap. Framing: a warm yellow bulb visible inside the lantern; entire lamp from base to top visible with space above. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```

### 52. Depolama tankı · `prop_tank` · 1024×1024
Alan — · üçgen 150–300 · bugün: kodla

**SDXL**
```
(a single small cylindrical storage tank:1.3), a vertical cream cylinder with a slightly domed top, a thin ladder running up one side to a small top railing, a short pipe and valve near the bottom, four short legs on a small concrete pad, whole tank visible, (entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), object centered and filling about 60 percent of the frame, nothing touching the image edges, three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery
```
**Flux**
```
A low-poly stylized 3D game asset of a single small cylindrical storage tank, shown alone and completely inside the frame. The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; the object fills about sixty percent of the image. It has a vertical cream cylinder with a slightly domed top, a thin ladder running up one side to a small top railing, a short pipe and valve near the bottom, and four short legs on a small concrete pad. Framing: whole tank visible. Three-quarter isometric view from the front-left, slightly from above, orthographic look. Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.
```
