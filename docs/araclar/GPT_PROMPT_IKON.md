# İkon ve sembol üretimi için istemler (GPT / Gemini)

Claude'un çizdiği taslaklar (docs/ikon/) beğenilmedi; görseller dış görsel modelle üretilecek.
İstemler İngilizce (görsel modeller İngilizcede daha tutarlı). Her istemi ayrı sohbette ya da ayrı üretimde kullan.
Gelen dosyaları şu adlarla `docs/ikon/gelen/` klasörüne koy; Claude oyuna bağlar.

## 0. Ortak stil bloğu (her istemin sonuna ekle)
```
STYLE GUIDE (apply to everything):
- Game: "Cargo District", a cozy isometric logistics & city-building mobile game. World is low-poly 3D,
  toy-like, soft daylight, warm terracotta roofs, grass green land, dark asphalt roads, small trucks and vans.
- Palette: deep navy #102C40 (panels/background), cream #FFF5DC (text/highlights), turquoise #48E0CE (accent/action).
  Product colors: raw food #7FB04A, processed food #E0A23A, goods #4F8FD6, building materials #C08A55.
- Shapes: chunky, rounded, friendly, clear silhouette readable at small size. Soft shading, no noise, no grain.
- No text, no letters, no numbers, no watermark, no logos of real brands.
- Must be original: do not imitate the look of any existing game, studio or brand.
```

## 1. Uygulama ikonu (3 seçenek) → `app_icon_A.png`, `app_icon_B.png`, `app_icon_C.png`
```
Create a mobile app icon for "Cargo District", 1024x1024 px, square, full-bleed (no rounded corners, no border,
the store will mask it), no text.
Make 3 separate variations:
A) A cute, chunky delivery truck seen from the front 3/4 angle, big and centered, turquoise cab with a cream
   cargo box, small cardboard parcel on the roof, on a navy-to-teal gradient background with a soft glow behind.
B) A friendly middle-aged dispatcher character (gray short hair, light stubble, warm smile) wearing a turquoise
   headset with a microphone, head and shoulders, stylized 3D toy look, navy background with a soft turquoise ring.
C) A tiny isometric warehouse with an open roll-up door and a small turquoise van driving out of it on a short
   road piece, floating diorama style on a navy background.
The main subject must fill about 70% of the canvas and stay readable at 48x48 px. Soft 3D, rounded, warm lighting.
[STYLE GUIDE]
```
İpucu: önce A/B/C'den beğendiğini seç, sonra "aynı tasarımı koru, sadece X'i değiştir" diye ince ayar iste.

## 2. Ürün ve mahsul sembolleri (8 adet) → `sym_<ad>.png`
```
Create a set of 8 matching game item icons for a cozy logistics game, each on its own 512x512 px canvas with a
TRANSPARENT background, centered, same scale, same lighting (soft top-left light), same chunky rounded style,
slight soft shadow under the object only. Each must be recognizable by SHAPE alone (also in grayscale).
1. raw_food: a small wooden crate full of fresh vegetables and apples — main color #7FB04A
2. processed_food: a sealed glass jar with a cream label and a lid — main color #E0A23A
3. goods: a taped cardboard shipping box — main color #4F8FD6 (box tinted blue)
4. materials: a neat stack of bricks with a wooden plank — main color #C08A55
5. wheat: a single golden wheat ear
6. corn: a corn cob with green husk leaves
7. sunflower: a sunflower head with a short stem and one leaf
8. olive: a small olive branch with two green olives
Output as separate images (or one sheet in a 4x2 grid with generous spacing so I can cut them).
[STYLE GUIDE]
```
Dosya adları: `sym_raw_food.png`, `sym_processed_food.png`, `sym_goods.png`, `sym_materials.png`,
`sym_wheat.png`, `sym_corn.png`, `sym_sunflower.png`, `sym_olive.png`.

## 3. Arayüz ikonları (alt çubuk ve paneller) → `ui_<ad>.png` ya da SVG
Görsel modeller tutarlı çizgi ikon setinde zayıftır; istersen bu bölüm için SVG iste (GPT kod olarak yazabilir).
```
Design a consistent UI icon set for a mobile game, 24x24 grid, rounded line style, 2 px stroke, round caps and
joins, single color (#FFF5DC on transparent), friendly and slightly hand-drawn, no fill except small details.
Icons: build (hammer), contracts (clipboard with checkmark), fleet (small truck), company (office building),
warehouse/depot, road, field (sprout), money (coin stack), reputation (star), time (clock), settings (gear),
inbox (speech bubble), pause, play, speed 2x, photo mode (camera), share, close (X), back (arrow), info (i).
Return each icon as a separate clean SVG (viewBox 0 0 24 24, stroke="currentColor", fill="none").
[STYLE GUIDE]
```

## 4. Rozet ve durum işaretleri (isteğe bağlı) → `badge_<ad>.png`
```
Create 5 small status badge icons for a cozy mobile game, 256x256 px each, transparent background, chunky rounded
3D style: (1) red circle with white exclamation = action needed, (2) green circle with white check = ready to collect,
(3) orange circle with a small clock = waiting, (4) gray circle with a small road-block = blocked route,
(5) turquoise circle with a small parcel = delivery in progress. Same size, same lighting, readable at 20 px.
[STYLE GUIDE]
```

## Teslim kontrol listesi
- Uygulama ikonu: 1024×1024 PNG, kare, saydamlık yok, yazı yok.
- Semboller: saydam PNG (512 px) ya da SVG; hepsi aynı ölçek ve ışık.
- Arayüz ikonları: SVG tercih edilir (keskin kalır, renk koddan verilir).
- Başka bir oyuna/markaya benzeyen sonuç varsa kullanma, yeniden ürettir.
