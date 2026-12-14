"""Cargo District · ComfyUI model üretim listesi (PDF).
Kullanım: python3 tools/comfyui-liste-pdf.py  → docs/araclar/CargoDistrict_ComfyUI_Model_Listesi.pdf
Nesne listesi oyunun kendi verilerinden çıkarıldı: config/balance.ts (BUSINESS_DEFS, VEHICLE_TYPES), sim/types.ts (DecorKind),
render/* (liman, hava, tarla, forklift). Stil: art/design-pack-v1/docs/STYLE_GUIDE.md.
"""
import os
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comfyui_detay import BOYUT, DETAY, KADRAJ_SDXL, NEGATIF_SDXL, STIL_SDXL, flux, sdxl
from reportlab.platypus import (KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'docs/araclar/CargoDistrict_ComfyUI_Model_Listesi.pdf')
F = '/usr/share/fonts/truetype/dejavu/'
pdfmetrics.registerFont(TTFont('DV', F + 'DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('DVB', F + 'DejaVuSans-Bold.ttf'))
pdfmetrics.registerFont(TTFont('DVM', F + 'DejaVuSansMono.ttf'))
from reportlab.lib.fonts import addMapping
addMapping('DV', 0, 0, 'DV'); addMapping('DV', 1, 0, 'DVB'); addMapping('DV', 0, 1, 'DV'); addMapping('DV', 1, 1, 'DVB')

NAVY = colors.HexColor('#102C40'); CREAM = colors.HexColor('#FFF5DC'); TEAL = colors.HexColor('#48E0CE')
GRAY = colors.HexColor('#5A6B78'); LIGHT = colors.HexColor('#EEF3F5')
S = dict(
    h1=ParagraphStyle('h1', fontName='DVB', fontSize=20, leading=24, textColor=NAVY, spaceAfter=6),
    h2=ParagraphStyle('h2', fontName='DVB', fontSize=14, leading=18, textColor=NAVY, spaceBefore=8, spaceAfter=4),
    h3=ParagraphStyle('h3', fontName='DVB', fontSize=11, leading=14, textColor=NAVY, spaceBefore=4, spaceAfter=2),
    p=ParagraphStyle('p', fontName='DV', fontSize=9, leading=12.5, textColor=colors.black),
    small=ParagraphStyle('s', fontName='DV', fontSize=8, leading=10.5, textColor=GRAY),
    cell=ParagraphStyle('c', fontName='DV', fontSize=8, leading=10.5),
    cellb=ParagraphStyle('cb', fontName='DVB', fontSize=8, leading=10.5),
    cellh=ParagraphStyle('ch', fontName='DVB', fontSize=8, leading=10.5, textColor=CREAM),
    mono=ParagraphStyle('m', fontName='DVM', fontSize=7.6, leading=10, textColor=colors.HexColor('#0B2233'),
                        backColor=LIGHT, borderPadding=(4, 4, 4, 4), spaceBefore=2, spaceAfter=4),
)
P = lambda t, s='p': Paragraph(t, S[s])
esc = lambda t: t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

STYLE_PREFIX = ("cozy low-poly 3D game asset, toy-like stylized miniature, chunky rounded shapes, clean simple geometry, "
                "soft daylight from top-left, warm terracotta and cream tones, mediterranean coastal town style, "
                "single object, isolated, centered, full object in frame, three-quarter isometric view from front-left, "
                "plain light gray background, no ground, no scenery")
NEGATIVE = ("text, letters, numbers, logo, brand, watermark, signature, people, multiple objects, cropped, cut off, "
            "background scene, ground plane, heavy shadow, photorealistic, noise, grain, blurry, lowres, "
            "deformed, extra wheels, floating parts, transparent glass interior, fisheye, top-down, side view only")

# (id, TR ad, footprint, tri hedefi, öncelik, durum, prompt gövdesi, not)
GROUPS = [
 ('A · Araçlar (en çok görünenler)', [
  ('veh_van', 'Minibüs / panelvan (van)', '1 araç', '1.5–3k', 'P1', 'kodla çizili',
   'small delivery panel van, cream body, petrol blue cab accents, short rounded hood, sliding side door, rear double doors, four chunky wheels',
   '+X ön yön, taban Y=0. Kapasite 10 — en küçük araç; üçünün boy farkı okunmalı.'),
  ('veh_medium', 'Orta kamyon (medium)', '1 araç', '2–4k', 'P1', 'kodla çizili',
   'medium box truck, cream cargo box, petrol blue cab, rounded cab roof, rear roll-up door, dual rear wheels',
   'Kapasite 25. Kasa ayrı düğüm (yük göstergesi için).'),
  ('veh_truck', 'Tır (çekici + dorse)', '1 araç', '3–5k', 'P1', 'GLB var (semiTruck)',
   'semi truck tractor with long cargo trailer, cream trailer, petrol blue tractor cab, simple details, many chunky wheels',
   'Çekici ve dorse ayrı düğüm. Mevcut modeli değiştirmek isteğe bağlı.'),
  ('veh_forklift', 'Forklift (depo)', '—', '1.5–3k', 'P2', 'GLB var',
   'compact warehouse forklift, yellow safety body, dark mast with two forks, small overhead guard cage, seated driver seat (empty)',
   'Mast taşıyıcısı ayrı düğüm, dikey Y pivot (WAREHOUSE_ASSET_HANDOFF.md).'),
  ('veh_tractor', 'Traktör (tarla)', '1 araç', '1.5–3k', 'P2', 'kodla çizili',
   'small farm tractor, red-orange body, big rear wheels, small front wheels, rounded cab with roof, short exhaust pipe',
   'Tarla ekim/hasat animasyonunda kullanılır.'),
  ('veh_plane', 'Kargo uçağı', '—', '3–5k', 'P2', 'kodla çizili',
   'chunky cargo airplane, cream fuselage with turquoise stripe, high wings, two small jet engines under the wings, wide rear cargo ramp',
   'Hava kargo hattı. Yazı/logo yok.'),
  ('veh_ship', 'Konteyner gemisi', '—', '4–6k', 'P3', 'GLB var',
   'small stylized container ship, dark navy hull, cream bridge tower at the stern, stacked colorful shipping containers on deck',
   'Konteynerler ayrı düğüm olursa yük göstergesi yapılabilir.'),
  ('veh_tug', 'Römorkör', '—', '1–2k', 'P3', 'GLB var (Kenney)',
   'small harbor tug boat, red hull, cream cabin, black rubber fenders around the hull, short mast', ''),
 ]),
 ('B · Oyuncu tesisleri (ekonomi zinciri)', [
  ('bld_depot_1', 'Merkez Depo · seviye 1', '2×2', '2–4k', 'P1', 'kodla + GLB kabuk',
   'small logistics warehouse, cream walls, blue corrugated metal roof, one large roll-up loading door, small loading dock with ramp, stacked cardboard boxes',
   'Uygulama ikonu C ile aynı dil. Kapı açık/kapalı iki varyant iyi olur.'),
  ('bld_depot_2', 'Merkez Depo · seviye 2', '2×2', '3–5k', 'P2', 'kodla',
   'medium logistics warehouse, two roll-up loading doors, extended loading dock, rooftop skylights, pallets with boxes outside', 'Kapasite yükseltmesi.'),
  ('bld_depot_3', 'Merkez Depo · seviye 3', '2×2', '4–6k', 'P3', 'kodla',
   'large modern distribution center, three loading docks, turquoise accent stripe, rooftop solar panels, small office block on the side', 'Rampa yükseltmesi.'),
  ('bld_farm', 'Çiftlik', '4×4', '3–5k', 'P1', 'kodla',
   'cozy farm compound, red barn with white trim, round grain silo, wooden fence, small vegetable crates',
   'Ham gıda üreticisi. Tarla dokusu ayrı (bkz. E).'),
  ('bld_processor', 'İşleme tesisi (gıda)', '3×3', '3–5k', 'P1', 'kodla',
   'small food processing plant, cream walls, orange accents, two short stainless tanks, conveyor hatch, small loading bay',
   'Ham gıda → işlenmiş gıda.'),
  ('bld_factory', 'Fabrika (ticari ürün)', '3×3', '3–5k', 'P1', 'kodla',
   'small friendly factory, sawtooth roof, blue walls, one short brick chimney, loading bay with boxes',
   'Ticari ürün (mavi) üreticisi.'),
  ('bld_materials', 'Yapı malzemesi tesisi', '3×3', '3–5k', 'P2', 'kodla',
   'building materials yard, brick kiln with chimney, stacked bricks and timber planks, small gantry crane', 'Malzeme (kahve) üreticisi.'),
  ('bld_market', 'Market', '2×2', '1.5–3k', 'P1', 'kodla',
   'small neighborhood grocery store, striped awning, fruit and vegetable crates out front, big shop window (no text)', 'İşlenmiş gıda tüketir.'),
  ('bld_mall', 'Alışveriş merkezi', '4×3', '4–6k', 'P2', 'kodla',
   'compact shopping mall, glass entrance canopy, cream facade, turquoise accents, small rooftop parking',
   'Ticari ürün tüketir. Tabela yazısı yok.'),
  ('bld_hotel', 'Otel (premium)', '3×2', '3–5k', 'P2', 'kodla',
   'boutique seaside hotel, terracotta roof, white plaster walls, small balconies with plants, blue shutters, palm in a pot by the door', ''),
  ('bld_air_terminal', 'Hava kargo terminali', '3×2', '4–6k', 'P3', 'kodla',
   'small air cargo terminal, curved metal roof, large hangar door, small control tower, cargo containers', ''),
  ('bld_quay_crane', 'Liman vinci (rıhtım)', '2×1', '2–4k', 'P3', 'kodla',
   'harbor container gantry crane, turquoise steel frame, tall legs, horizontal boom, hanging spreader', 'Boom ve araba ayrı düğüm.'),
 ]),
 ('C · Şehir hizmetleri', [
  ('svc_park', 'Park', '2×2', '1–2k', 'P2', 'kodla', 'small city park, round trees, curved path, wooden bench, flower beds, small pond', 'Zemin dahil (tek parça).'),
  ('svc_school', 'Okul', '3×2', '2–4k', 'P2', 'kodla', 'small two-story school building, yellow walls, terracotta roof, small bell tower, small playground', ''),
  ('svc_clinic', 'Klinik', '2×2', '1.5–3k', 'P2', 'kodla', 'small health clinic, white walls, teal trim, simple green leaf emblem above the door, entrance canopy', 'Kızıl haç kullanılmaz (koruma altında).'),
  ('svc_fire', 'İtfaiye', '2×2', '2–3k', 'P2', 'kodla', 'small fire station, red brick, two big garage doors, small hose tower', ''),
  ('svc_police', 'Karakol', '2×2', '1.5–3k', 'P2', 'kodla', 'small police station, navy blue and white walls, flat roof, blue lamp above the door', ''),
  ('svc_fun', 'Eğlence merkezi', '3×2', '3–5k', 'P3', 'kodla', 'small amusement center, colorful tent roof, tiny ferris wheel, ticket booth', 'Ticari ürün tüketir.'),
  ('svc_plaza', 'Nehir Meydanı', '2×2', '1.5–3k', 'P3', 'kodla', 'small stone town square, central fountain, lamp posts, benches, potted olive trees', 'Bölüm ödülü.'),
 ]),
 ('D · Konut ve şehir dekoru', [
  ('city_house_garden', 'Bahçeli ev', '2×2', '0.8–1.5k', 'P1', 'kodla', 'small mediterranean house, white plaster walls, terracotta tile roof, blue shutters, small garden fence', '3 renk/çatı varyantı.'),
  ('city_apartment', 'Apartman', '2×2', '1.5–3k', 'P2', 'GLB var (Tripo)', 'four-story mediterranean apartment building, cream walls, terracotta roof, small balconies with simple railings', ''),
  ('city_shop', 'Dükkân', '1×1', '0.6–1k', 'P2', 'kodla', 'tiny corner shop, striped awning, display window (no text), potted plant', ''),
  ('city_cafe', 'Kafe', '1×1', '0.6–1.2k', 'P2', 'kodla', 'tiny seaside cafe, umbrella tables outside, terracotta roof, string lights', ''),
  ('city_tower', 'Şehir merkezi kulesi', '2×2', '2–3k', 'P3', 'kodla', 'modest downtown office tower, glass and cream stone, stepped roof', 'Simge yapı, tek tane.'),
  ('city_shed', 'Depo kulübesi', '1×1', '0.3–0.6k', 'P3', 'kodla', 'small wooden storage shed, corrugated roof, single door', ''),
  ('city_site', 'İnşaat alanı', '2×2', '1–2k', 'P2', 'kodla', 'small construction site, scaffolding around a half-built wall, cement mixer, stacked bricks, safety fence', 'İnşaat süresince görünür.'),
  ('city_bridge', 'Köprü (1 kare)', '1×1', '0.5–1k', 'P2', 'kodla', 'short stone arch road bridge segment, low parapets', 'Döşenebilir parça.'),
  ('city_lighthouse', 'Deniz feneri', '1×1', '1–2k', 'P3', 'GLB var', 'coastal lighthouse, white tower with red bands, small lantern room, stone base', 'Yenilemek isteğe bağlı.'),
 ]),
 ('E · Doğa, tarla ve küçük nesneler', [
  ('nat_olive_tree', 'Zeytin ağacı', '1×1', '200–500', 'P1', 'kodla', 'stylized olive tree, twisted trunk, round silver-green canopy', '3 boy varyantı.'),
  ('nat_cypress', 'Servi', '1×1', '150–400', 'P2', 'kodla', 'tall slim cypress tree, dark green, rounded top', ''),
  ('nat_pine', 'Çam', '1×1', '200–500', 'P2', 'kodla', 'stylized umbrella pine tree, flat wide canopy, tall trunk', ''),
  ('nat_hedge', 'Çit bitkisi', '1×1', '100–300', 'P3', 'kodla', 'short boxy green hedge with rounded edges', ''),
  ('crop_wheat', 'Buğday tarlası karesi', '1×1', '300–800', 'P1', 'kodla', 'square patch of golden wheat field, dense stylized stalks, soil edges', 'Döşenebilir; büyüme 3 aşama (filiz/yarı/olgun).'),
  ('crop_corn', 'Mısır tarlası karesi', '1×1', '400–900', 'P1', 'kodla', 'square patch of corn field, tall green stalks with yellow cobs, soil edges', '3 aşama.'),
  ('crop_sunflower', 'Ayçiçeği tarlası karesi', '1×1', '400–900', 'P1', 'kodla', 'square patch of sunflower field, bright yellow heads facing the same direction', '3 aşama.'),
  ('crop_olive', 'Zeytinlik karesi', '1×1', '400–900', 'P2', 'kodla', 'square olive grove patch, two small olive trees, dry grass and soil', ''),
  ('prop_pallet', 'Palet + koliler', '—', '100–300', 'P1', 'GLB var', 'wooden pallet stacked with kraft cardboard boxes, plain tape, no labels', 'Palet ve yük ayrı düğüm.'),
  ('prop_container', 'Konteyner', '—', '100–250', 'P2', 'GLB var', 'single shipping container, corrugated sides, plain color, no logos', '4 renk.'),
  ('prop_tank', 'Depolama tankı', '—', '150–300', 'P3', 'kodla', 'small cylindrical storage tank, cream color, ladder on the side', ''),
  ('prop_bench', 'Bank', '—', '80–200', 'P3', 'kodla', 'simple wooden park bench, dark metal legs', ''),
  ('prop_lamp', 'Sokak lambası', '—', '80–200', 'P3', 'GLB var', 'classic street lamp post, dark green, single lantern', 'Gece ışığı için ampul ayrı malzeme.'),
  ('prop_fountain', 'Çeşme', '—', '300–600', 'P3', 'kodla', 'small round stone fountain, two tiers', ''),
  ('prop_flag', 'Bayrak direği', '—', '60–150', 'P3', 'kodla', 'flagpole with a plain turquoise pennant, no emblem', 'Gerçek ülke bayrağı yok.'),
  ('prop_barrel', 'Varil', '—', '80–200', 'P3', 'GLB var', 'metal barrel, rounded rims, plain color', ''),
 ]),
]

def header_footer(c, d):
    c.saveState()
    c.setFillColor(NAVY); c.rect(0, A4[1] - 12 * mm, A4[0], 12 * mm, stroke=0, fill=1)
    c.setFillColor(CREAM); c.setFont('DVB', 9); c.drawString(15 * mm, A4[1] - 8 * mm, 'Cargo District · ComfyUI model üretim listesi')
    c.setFillColor(TEAL); c.drawRightString(A4[0] - 15 * mm, A4[1] - 8 * mm, 'v2 · 14.12.2026 · oyun 3.40.2')
    c.setFillColor(GRAY); c.setFont('DV', 7.5); c.drawCentredString(A4[0] / 2, 8 * mm, f'Sayfa {d.page}')
    c.restoreState()

def tbl(rows, widths, head=True):
    if head: rows = [[Paragraph(c.text, S['cellh']) for c in rows[0]]] + rows[1:]
    t = Table(rows, colWidths=widths, repeatRows=1 if head else 0)
    st = [('GRID', (0, 0), (-1, -1), 0.3, colors.HexColor('#C9D3D9')), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
          ('LEFTPADDING', (0, 0), (-1, -1), 4), ('RIGHTPADDING', (0, 0), (-1, -1), 4)]
    if head: st += [('BACKGROUND', (0, 0), (-1, 0), NAVY), ('TEXTCOLOR', (0, 0), (-1, 0), CREAM)]
    t.setStyle(TableStyle(st)); return t

story = []
story += [P('Cargo District — 3B model üretim listesi (ComfyUI)', 'h1'),
          P('Bu belge akşamki model çalışması için hazırlandı. Nesne listesi oyunun kendi verilerinden çıkarıldı (bina tipleri, araç sınıfları, dekor türleri). '
            'Her nesne için: oyundaki adı, kaplama alanı, üçgen hedefi, öncelik, bugünkü durumu ve ComfyUI\'a yapıştırılacak İngilizce istem var. '
            'Stil, Design Pack V1 ile aynı dil: sıcak, yuvarlak hatlı, oyuncak gibi düşük poligon.'),
          Spacer(1, 4)]

story += [P('1. Önerilen iş akışı', 'h2')]
flow = [
    ('1', 'Görsel üret (metinden görsele)', 'Bölüm 5\'teki hazır istemle (SDXL ya da Flux), nesnenin tablodaki en-boyunda, düz açık gri zemin, tek nesne, 3/4 izometrik açı. Her nesneden 4–8 deneme; tamamı görünen ve silueti en net olanı seç.'),
    ('2', 'Arka planı temizle', 'Arka plan kaldırma düğümüyle şeffaf PNG. Gölge ve zemin kalmasın; 3B dönüştürücü zemini nesne sanabilir.'),
    ('3', 'Görselden 3B (image-to-3D)', 'ComfyUI\'da kurulu görselden-3B düğümünüzle (ör. Hunyuan3D veya TRELLIS sarmalayıcıları) GLB üret. Mümkünse önden + yandan iki görselle (çoklu görünüm) dene.'),
    ('4', 'Blender\'da temizle', 'Üçgen sayısını hedefe indir (Decimate), taban Y=0, araçlarda ön yön +X, ölçeği oyun karesine göre ayarla (bir kare = 1 birim), hareketli parçaları (kapı, mast, vinç kolu, dorse) ayrı nesne yap.'),
    ('5', 'Doku', 'Tek malzeme + 512 px (küçük nesne) / 1024 px (bina, araç) temel renk dokusu. Pürüzlülük yüksek, metalik düşük. Gereksiz saydamlık yok.'),
    ('6', 'Teslim', 'GLB olarak <span face="DVM">art/models/&lt;id&gt;.glb</span> ve kaynak .blend. Dosyayı bana verirsen oyuna bağlar, telefonda performansını ölçerim.'),
]
story += [tbl([[P('#', 'cellb'), P('Adım', 'cellb'), P('Ne yapılır', 'cellb')]] + [[P(a, 'cell'), P(b, 'cellb'), P(c, 'cell')] for a, b, c in flow],
              [8 * mm, 38 * mm, 134 * mm])]
story += [Spacer(1, 4), P('Not: Düğüm adları ve ayarları kurulu ComfyUI eklentisinin sürümüne göre değişir; buradaki değerler başlangıç noktasıdır, '
                          'kesin sonuç garantisi değildir. Kullandığın görsel ve 3B modellerin lisansını <b>ticari kullanım</b> açısından kontrol et '
                          '(bazı ağırlıklar ticari kullanımı ya da belirli bölgeleri kısıtlar).', 'small')]

story += [P('2. İstem yapısı (v2 — ayrıntılı, kadraj korumalı)', 'h2'),
          P('İlk sürümde nesne tarifi uzun stil cümlesinin <b>sonundaydı</b>; model nesneyi zayıf algılıyor, kadraj komutu da yetersiz kalıyordu (yarım çıkan, kenardan taşan görseller). '
            'v2\'de sıra: <b>1) nesne (vurgulu) → 2) 6–9 ayrıntı → 3) kadraj komutları (vurgulu) → 4) kısa stil</b>. Her nesne için iki sürüm var:', 'p'),
          P('<b>SDXL / SD 1.5 / Pony:</b> etiket dizisi + <font face="DVM">(kelime:1.3)</font> vurgusu. <b>Flux:</b> doğal cümleler (Flux vurgu söz dizimini kullanmaz, negatif kutusu genelde etkisizdir — kadraj cümlesi pozitifte).', 'p'),
          P('SDXL kadraj bloğu (her istemde var)', 'h3'), P(esc(KADRAJ_SDXL), 'mono'),
          P('SDXL stil bloğu (her istemin sonunda)', 'h3'), P(esc(STIL_SDXL), 'mono'),
          P('Negatif istem (SDXL)', 'h3'), P(esc(NEGATIF_SDXL), 'mono'),
          P('Görsel hâlâ kenardan taşıyorsa', 'h3'),
          tbl([[P('Sorun', 'cellb'), P('Çözüm', 'cellb')],
               [P('Nesne kesik / yarım', 'cell'), P('Tablodaki en-boyu kullan: uzun nesneye 1344×768, yüksek nesneye 832×1216. Kare kutuya tır sığmaz.', 'cell')],
               [P('Hâlâ çok yakın', 'cell'), P('<font face="DVM">(zoomed out:1.3)</font> → 1.5; <font face="DVM">60 percent</font> → <font face="DVM">45 percent</font>. CFG\'yi 1 düşür.', 'cell')],
               [P('Kesin çözüm', 'cell'), P('Boş gri tuvalin ortasına beyaz kutu maskesi koyup inpaint et ya da çıkan görseli <b>Pad Image for Outpainting</b> ile her yandan 128–256 px büyütüp dışını doldur.', 'cell')],
               [P('Birden çok nesne', 'cell'), P('Batch 4 ile üret, tek nesneli olanı seç; negatifte <font face="DVM">multiple objects, duplicate</font> var.', 'cell')],
               [P('Yazı/logo çıkıyor', 'cell'), P('Negatifte <font face="DVM">text, logo</font> vurgusunu 1.4 yap; çıkanı inpaint ile sil.', 'cell')]],
              [38 * mm, 142 * mm]),
          P('Başlangıç ayarları', 'h3'),
          tbl([[P('Ayar', 'cellb'), P('Değer', 'cellb'), P('Not', 'cellb')],
               [P('Çözünürlük', 'cell'), P('Nesne başına tabloda (kare 1024×1024 · geniş 1344×768 · uzun 832×1216)', 'cell'), P('SDXL bu üç boyutta en iyi sonucu verir', 'cell')],
               [P('Adım / CFG', 'cell'), P('28–32 adım · CFG 5–6 (SDXL) / guidance 3–3.5 (Flux)', 'cell'), P('Yüksek CFG kadrajı sıkıştırıp plastikleştirir', 'cell')],
               [P('Örnekleyici', 'cell'), P('dpmpp_2m + karras (SDXL) / euler + simple (Flux)', 'cell'), P('Başlangıç önerisi', 'cell')],
               [P('Seed', 'cell'), P('Beğenileni nesne başına kaydet', 'cell'), P('Araç ailesinde aynı seed', 'cell')],
               [P('Toplu üretim', 'cell'), P('Batch 4', 'cell'), P('3B\'ye tek, tam görünen görsel gider', 'cell')]],
              [28 * mm, 82 * mm, 70 * mm]),
          P('3. Teknik kurallar (oyuna girmesi için)', 'h2'),
          tbl([[P('Konu', 'cellb'), P('Kural', 'cellb')],
               [P('Biçim', 'cell'), P('GLB (glTF 2.0), Y yukarı, taban Y=0, pivot tabanın ortası', 'cell')],
               [P('Ölçek', 'cell'), P('1 oyun karesi = 1 birim. Bina, kaplama alanına (ör. 2×2) tam otursun; araçlar tablodaki sınıf farkını korusun', 'cell')],
               [P('Yön', 'cell'), P('Şehir araçları ön yön +X (mevcut kodla aynı); binalarda giriş/kapı +Z', 'cell')],
               [P('Üçgen', 'cell'), P('Tablodaki hedefler başlangıç bütçesidir; telefonda ölçülerek kesinleşir', 'cell')],
               [P('Malzeme', 'cell'), P('Nesne başına 1–2 malzeme; gece ışığı için pencere/ampul ayrı malzeme', 'cell')],
               [P('Hareketli parça', 'cell'), P('Ayrı düğüm + doğru pivot: kapı (menteşe), forklift mast (dikey), vinç kolu, dorse bağlantısı', 'cell')],
               [P('Yasak', 'cell'), P('Yazı, rakam, gerçek marka/logo, gerçek ülke bayrağı, kızıl haç; başka bir oyunun görünümünü taklit', 'cell')],
               [P('Görünüm', 'cell'), P('Yalnız önden iyi duran düzlem/sprite kabul edilmez: kamera döner, gerçek 3B gerekir', 'cell')]],
              [32 * mm, 148 * mm]),
          P('Öncelik: <b>P1</b> = ilk akşam (ekranda en çok görünenler) · <b>P2</b> = sonraki tur · <b>P3</b> = cila. '
            '"Durum" sütunu bugün oyunda neyin kullanıldığını gösterir: <i>kodla çizili</i> = basit kutulardan oluşuyor, en çok kazanç burada; '
            '<i>GLB var</i> = hazır model var, yenilemek isteğe bağlı.', 'small')]

story += [P('4. Nesne listesi', 'h2')]
count = {'P1': 0, 'P2': 0, 'P3': 0}
for title, items in GROUPS:
    story.append(P(title, 'h3'))
    rows = [[P('Kimlik / ad', 'cellb'), P('Alan', 'cellb'), P('Üçgen', 'cellb'), P('Önc.', 'cellb'), P('Durum', 'cellb')]]
    for it in items:
        rows.append([P(f'<b>{it[1]}</b><br/><font face="DVM" size="7">{it[0]}</font>', 'cell'), P(it[2], 'cell'), P(it[3], 'cell'), P(it[4], 'cell'), P(it[5], 'cell')])
        count[it[4]] += 1
    story.append(tbl(rows, [70 * mm, 20 * mm, 24 * mm, 14 * mm, 52 * mm]))
    story.append(Spacer(1, 4))
story.append(P(f'Toplam {sum(count.values())} nesne · P1: {count["P1"]} · P2: {count["P2"]} · P3: {count["P3"]}', 'small'))
story.append(PageBreak())

story += [P('5. İstemler (kopyala–yapıştır)', 'h2'),
          P('Her nesnede iki tam istem var; modeline uyanı pozitif kutuya olduğu gibi yapıştır. SDXL için negatif kutuya bölüm 2\'deki negatif istemi koy. '
            'En-boy değerini Empty Latent Image düğümüne gir.', 'small')]
for title, items in GROUPS:
    story.append(P(title, 'h3'))
    for it in items:
        block = [P(f'<b>{it[1]}</b> · <font face="DVM" size="7.5">{it[0]}</font> · {it[2]} · {it[4]} · <b>{BOYUT[DETAY[it[0]][1]]}</b>', 'p'),
                 P('SDXL', 'small'), P(esc(sdxl(it[0])), 'mono'), P('Flux', 'small'), P(esc(flux(it[0])), 'mono')]
        if it[7]: block.append(P('Not: ' + it[7], 'small'))
        story.append(KeepTogether(block))
story += [PageBreak(), P('6. Varyant ve tutarlılık ipuçları', 'h2')]
for t in [
    '<b>Aile tutarlılığı:</b> Üç araç (minibüs, orta kamyon, tır) aynı seed ailesiyle ve aynı renk cümlesiyle üretilsin; yalnız boyut kelimesi değişsin.',
    '<b>Renk varyantı:</b> Ev ve konteynerlerde istemde yalnız renk kelimesini değiştir (terracotta / slate blue / sage green). Oyunda renk de koddan verilebilir; tek gri model + kodla boyama da seçenek.',
    '<b>Tarla aşamaları:</b> Aynı kare için "sprouts / half grown / fully grown" üç istem; 3B yerine yükseklik ölçekli tek model + doku değişimi daha ucuz olabilir.',
    '<b>Uzun/yüksek nesneler:</b> Tablodaki en-boyu kullan (tır, gemi, uçak, konteyner 1344×768; vinç, kule, servi, fener, apartman 832×1216). 3B dönüştürmede yandan görünüm ekle; yoksa dorse kısalır.',
    '<b>Siluet testi:</b> Seçmeden önce görseli 64 px\'e küçült ve gri tonla: hâlâ ne olduğu anlaşılıyorsa iyi.',
    '<b>Işık:</b> Görselde gölge ne kadar az olursa 3B doku o kadar temiz olur; oyun kendi ışığını ve gölgesini verir.',
    '<b>Sıra önerisi (ilk akşam):</b> Merkez Depo 1 → minibüs → orta kamyon → bahçeli ev → market → çiftlik → buğday karesi → zeytin ağacı → palet. Bunlar ilk 10 dakikada ekranın çoğunu kaplıyor.',
]:
    story.append(P('• ' + t, 'p')); story.append(Spacer(1, 2))
story += [Spacer(1, 6), P('7. Teslimden sonra', 'h2'),
          P('GLB dosyalarını depoya <font face="DVM">art/models/</font> altına koy ya da bana yükle. Ben: ölçek/yön kontrolü, oyuna bağlama, düşük/orta/yüksek kalite LOD, '
            'telefon boyutunda FPS ölçümü ve yan yana önce/sonra ekran görüntüsü yaparım. Unity tarafında aynı GLB\'ler '
            '<font face="DVM">Assets/CargoDistrict/Art/Models/</font> altına girer.', 'p')]

os.makedirs(os.path.dirname(OUT), exist_ok=True)
doc = SimpleDocTemplate(OUT, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm, topMargin=18 * mm, bottomMargin=15 * mm,
                        title='Cargo District · ComfyUI model üretim listesi', author='Cargo District')
doc.build(story, onFirstPage=header_footer, onLaterPages=header_footer)
print(OUT, count)

# ---- İstem listesi (kopyala–yapıştır): ortak stil önde, nesne istemi arkada; negatif ayrı ----
import json, csv
BASE = os.path.join(ROOT, 'docs/araclar/comfyui_istemler')
os.makedirs(BASE, exist_ok=True)
full = lambda it: f'{STYLE_PREFIX}, {it[6]}'
rows = [dict(id=it[0], ad=it[1], grup=g.split(' · ')[0], alan=it[2], ucgen=it[3], oncelik=it[4], durum=it[5],
             boyut=BOYUT[DETAY[it[0]][1]], sdxl=sdxl(it[0]), flux=flux(it[0]), negatif=NEGATIF_SDXL, not_=it[7]) for g, items in GROUPS for it in items]
order = {'P1': 0, 'P2': 1, 'P3': 2}
FIRST = ['bld_depot_1', 'veh_van', 'veh_medium', 'city_house_garden', 'bld_market', 'bld_farm', 'crop_wheat', 'nat_olive_tree', 'prop_pallet']
GORDER = [g.split(' · ')[0] for g, _ in GROUPS]
rows.sort(key=lambda r: (order[r['oncelik']], FIRST.index(r['id']) if r['id'] in FIRST else 99, GORDER.index(r['grup']), r['id']))
for i, r in enumerate(rows, 1): r['sira'] = i
md = ['# Cargo District · ComfyUI istem listesi (v2 — ayrıntılı, kadraj korumalı)', '',
      'Her nesnede iki tam istem var: **SDXL** (etiket + vurgu) ve **Flux** (doğal cümle). Modeline uyanı pozitif kutuya olduğu gibi yapıştır.',
      'Boyutu (en-boy) **Empty Latent Image** düğümüne gir — uzun nesneyi kare kutuya sığdırmaya çalışmak yarım görselin ana sebebi.', '',
      '**Negatif (SDXL)** — hepsinde aynı:', '', '```', NEGATIF_SDXL, '```', '',
      'Ayarlar: 28–32 adım · SDXL CFG 5–6, dpmpp_2m karras · Flux guidance 3–3.5, euler simple · batch 4 · beğenilen seed\'i kaydet.',
      'Hâlâ taşıyorsa: `(zoomed out:1.3)` → `1.5`, `60 percent` → `45 percent`; ya da çıkan görseli *Pad Image for Outpainting* ile her yandan 128–256 px büyütüp doldur.',
      'Sıra numaraları önerilen üretim sırasıdır (ilk 9: ilk akşam). Ayrıntılı kurallar: `CargoDistrict_ComfyUI_Model_Listesi.pdf`.', '']
cur = None
for r in rows:
    if r['oncelik'] != cur:
        cur = r['oncelik']; md += [f'## {cur}', '']
    md += [f'### {r["sira"]:02d}. {r["ad"]} · `{r["id"]}` · {r["boyut"]}',
           f'Alan {r["alan"]} · üçgen {r["ucgen"]} · bugün: {r["durum"]}' + (f' · {r["not_"]}' if r['not_'] else ''), '',
           '**SDXL**', '```', r['sdxl'], '```', '**Flux**', '```', r['flux'], '```', '']
open(os.path.join(BASE, 'ISTEMLER.md'), 'w').write('\n'.join(md))
# Toplu üretim: satır başına bir istem (ComfyUI'da metin dosyasından satır okuyan düğümler için)
for eski in ('istemler_satir.txt',):
    if os.path.exists(os.path.join(BASE, eski)): os.remove(os.path.join(BASE, eski))
open(os.path.join(BASE, 'istemler_sdxl.txt'), 'w').write('\n'.join(r['sdxl'] for r in rows) + '\n')
open(os.path.join(BASE, 'istemler_flux.txt'), 'w').write('\n'.join(r['flux'] for r in rows) + '\n')
open(os.path.join(BASE, 'istemler_boyut.txt'), 'w').write('\n'.join(f"{r['id']}\t{r['boyut']}" for r in rows) + '\n')
open(os.path.join(BASE, 'istemler_kimlik.txt'), 'w').write('\n'.join(r['id'] for r in rows) + '\n')
open(os.path.join(BASE, 'negatif.txt'), 'w').write(NEGATIF_SDXL + '\n')
json.dump([{k.rstrip('_'): v for k, v in r.items()} for r in rows], open(os.path.join(BASE, 'istemler.json'), 'w'), ensure_ascii=False, indent=1)
with open(os.path.join(BASE, 'istemler.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=[k.rstrip('_') for k in rows[0]]); w.writeheader()
    for r in rows: w.writerow({k.rstrip('_'): v for k, v in r.items()})
print('istem listesi:', BASE, len(rows))
