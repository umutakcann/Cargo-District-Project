"""3.40.0 TASARIM-1: Design Pack V1 → oyun ve Unity varlıkları.
- art/design-pack-v1/assets/items/*.png (512 px) → src/assets/items/*.webp (128 px, nesneye göre kare kırpılmış)
- aynı kaynaklar + uygulama ikonu adayları + UI SVG'leri → unity/CargoDistrict/Assets/CargoDistrict/Art/
Paketteki özgün dosyalara dokunulmaz. Kullanım: python3 -I tools/design-pack.py
"""
import os, shutil, sys
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACK = os.path.join(ROOT, 'art/design-pack-v1/assets')
OUT = os.path.join(ROOT, 'src/assets/items')
UNITY = os.path.join(ROOT, 'unity/CargoDistrict/Assets/CargoDistrict/Art')
os.makedirs(OUT, exist_ok=True)
for f in sorted(os.listdir(os.path.join(PACK, 'items'))):
    if not f.endswith('.png'): continue
    im = Image.open(os.path.join(PACK, 'items', f)).convert('RGBA')
    x0, y0, x1, y1 = im.getbbox()
    s = int(max(x1 - x0, y1 - y0) * 1.06); cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    bx, by = cx - s // 2, cy - s // 2
    sq = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    sq.paste(im.crop((max(0, bx), max(0, by), min(im.width, bx + s), min(im.height, by + s))), (max(0, -bx), max(0, -by)))
    sq.resize((128, 128), Image.LANCZOS).save(os.path.join(OUT, f[:-4] + '.webp'), 'WEBP', quality=88, method=6)
if '--no-unity' not in sys.argv:
    for sub, dst in (('items', 'Items'), ('app_icons', 'AppIcons'), ('ui_icons', 'UI/Icons')):
        d = os.path.join(UNITY, dst); os.makedirs(d, exist_ok=True)
        for f in os.listdir(os.path.join(PACK, sub)):
            if f.endswith(('.png', '.svg')): shutil.copy2(os.path.join(PACK, sub, f), os.path.join(d, f))
print('ok')
