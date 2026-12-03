# Mağaza ekran görüntüleri (v1.9) — GERÇEK OYUN EKRANI (tarayıcı derlemesi, test profili; Chromium + SwiftShader).
# Claude arayüzü, masaüstü çerçevesi veya tanılama paneli YOKTUR (?debug yalnızca otomasyon kancasını açar, panel göstermez).
#
# KURULUM (açıkça işaretli kısayollar, oyuncu eylemi değil): Bölüm 1 tamamlanmış sayılır, para/seviye verilir;
# "Göster" önerisiyle konut, market, park ve okul kurulur ve inşaatları anında biter; mahalle kimliği için taze gıda
# teslim kaydı eklenir. Konut kademeleri ve kimlik simülasyonun kendisi çalıştırılarak oluşur.
# Boyutlar (11 Ekim 2026'da resmî belgelerden doğrulandı): Play telefon 1920×1080, Play tablet 2560×1440,
# iPhone 6.9" 2868×1320, iPhone 6.3" 2622×1206, iPad 13" 2752×2064; öne çıkan görsel 1024×500.
# Çalıştırma: npm run build:single && python3 tests/e2e/store_screenshots.py [çıktı_klasörü]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "docs" / "store" / "screenshots_v1.9")
OUT.mkdir(parents=True, exist_ok=True)

SIZES = [  # (ad, css genişlik, css yükseklik) — DPR 2
    ("play-phone-1920x1080", 960, 540),
    ("play-tablet-2560x1440", 1280, 720),
    ("ios-6.9-2868x1320", 1434, 660),
    ("ios-6.3-2622x1206", 1311, 603),
    ("ipad-13-2752x2064", 1376, 1032),
]

SETUP = """async () => {
  const g = __cd, s = g.sim;
  s.state.cash = 300000; s.state.progress.level = 6; s.state.progress.xp = 900;
  s.state.chapter.claimed = ['road','houseSite','haul','houseDone','needMarket','market','line','capacity','bridgeSupply','bridgeDone'];
  s.state.chapter.completed = true;
  window.__finish = (id) => { const b = s.building(id); const c = b.construction; c.delivered = c.required; c.phase = 'frame'; c.phaseTime = 99;
    for (const k of s.state.contracts) if (k.destId === id && (k.status === 'accepted' || k.status === 'in_transit') && !k.vehicleId) { k.status = 'expired'; const src = s.building(k.sourceId); if (src) src.reserved[k.product] = Math.max(0, (src.reserved[k.product] ?? 0) - k.reservedRemaining); k.reservedRemaining = 0; }
    s.step(); };
  // oyuncu yolu: başlangıç arazisinde dikey yol (konutlar iki yanına)
  const n = s.map.size, P = s.map.parcels.find(p => p.starter); let Y = -1;
  for (let y = P.y0; y <= P.y1; y++) if (s.map.tiles[y*n+6] === 'road') Y = y;
  const dir = Y + 9 <= P.y1 ? 1 : -1;
  g.setMode('build'); g.setTool({kind:'road', road:'local', a:null, b:null, flip:false}); g['toolTap']({x:6,y:Y}); g['toolTap']({x:6,y:Y+dir*9}); g.confirmRoad();
  // ek arazi: başlangıca en yakın satın alınabilir iki parsel (oyuncunun Arazi aracıyla yaptığı işlem)
  const c0 = [(P.x0+P.x1)/2, (P.y0+P.y1)/2];
  const cands = s.map.parcels.filter(p => !s.state.land.owned.includes(p.id)).sort((a,b) => Math.hypot((a.x0+a.x1)/2-c0[0],(a.y0+a.y1)/2-c0[1]) - Math.hypot((b.x0+b.x1)/2-c0[0],(b.y0+b.y1)/2-c0[1]));
  let bought = 0;
  for (const p of cands) { if (bought >= 2) break; const before = s.state.land.owned.length; g.setTool({kind:'land', selected: p.id}); g.buyLand(); if (s.state.land.owned.length > before) bought++; }
  g.setTool(null); g.setMode('select');
  return bought;
}"""

async def settle(pg):
    for _ in range(30):
        if await pg.evaluate("(() => { const c=__cd.renderer.cam; return c.target.distanceTo(c.targetGoal) < 0.05; })()"): break
        await pg.wait_for_timeout(200)

async def place_focus(pg, focus, finish=True):
    await pg.evaluate("(f) => __cd.chapterFocus({id:'x', chapter:'ch1', reward:{money:0,xp:0}, focus:f})", focus)
    await settle(pg)
    for _ in range(4):
        if await pg.evaluate("!!(__cd.ui.placement && __cd.ui.placement.ok)"): break
        await pg.evaluate("__cd.rotateGhost()"); await pg.wait_for_timeout(300)
    # nişangâh hücresi öneriyle tam örtüşmezse, önerilen merkezin çevresindeki hücreler denenir (aynı yerleştirme kuralı)
    await pg.evaluate("""() => { const g=__cd; if (g.ui.placement && g.ui.placement.ok) return; const t=g.renderer.cam.targetGoal;
      for (let r=0;r<=3;r++) for (let dy=-r;dy<=r;dy++) for (let dx=-r;dx<=r;dx++) for (let k=0;k<4;k++) {
        g['buildTileChanged']({x: Math.floor(t.x)+dx, y: Math.floor(t.z)+dy}); if (g.ui.placement && g.ui.placement.ok) return; g.rotateGhost(); } }""")
    return await pg.evaluate("(fin) => { const g=__cd; if (!g.ui.placement || !g.ui.placement.ok) return null; g.confirmBuild(); const id=g.ui.selection && g.ui.selection.id; if (fin) __finish(id); g.select(null); g.setMode('select'); return id; }", finish)

async def run_sim(pg, seconds, fresh=False):
    # stok tazelenir (KURULUM); fresh=True: mahallenin taze gıda teslim kaydı yüksek tutulur (kimlik oluşumu için kısayol)
    await pg.evaluate("""([sec, fresh]) => { const sim=__cd.sim, d=sim.ownedDepots()[0]; for (let i=0;i<Math.round(sec/0.1);i++) { sim.step(); if ((d.stock.processed_food ?? 0) < 60) d.stock.processed_food = 160; if (fresh) sim.state.districts.west.fresh = 600; for (const m of sim.state.buildings) if (m.kind==='market' && m.builtBy) m.stock.processed_food = Math.max(m.stock.processed_food ?? 0, 30); } __cd.bump(); }""", [seconds, fresh])

async def cam(pg, x, z, zoom, yaw=None):
    await pg.evaluate("""([x,z,zm]) => { const c=__cd.renderer.cam; c.zoom=zm; c.zoomGoal=zm; c.target.set(x,0,z); c.targetGoal.set(x,0,z); c.resize(); }""", [x, z, zoom])

async def set_hour(pg, h):
    # oyun saatini aynı gün içinde verilen saate getirir (ışık ve HUD saati tutarlı)
    await pg.evaluate("(h) => { const s=__cd.sim.state; const day = Math.floor((s.time*2 + 360) / 1440); let t = (day*1440 + h*60 - 360) / 2; if (t < s.time) t += 720; s.time = t; __cd.bump(); }", h)

async def clean(pg):
    await pg.evaluate("__cd.ui.cards = []; __cd.ui.toasts = []; __cd.bump()")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 960, "height": 540}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")
        pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        pg.set_default_timeout(180000)
        # hava efektleri kapalı (oyuncu ayarı): bulut gölgesi sahneyi bulandırmasın
        await pg.evaluate("__cd.updateSettings({quality: 'medium', lang: 'tr', weather: false})"); await pg.wait_for_timeout(1000)
        await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(1500)
        print("arazi", await pg.evaluate(SETUP), flush=True)
        # köprü projesi başlatılır ve anında biter (KURULUM): hizmet binaları Nehir Mahallesi aşamasında açılır
        await pg.evaluate("""() => { const g=__cd, s=g.sim; g.startBridgeProject(); const br=s.state.buildings.find(b=>b.construction&&b.construction.def==='bridge'); if (br) __finish(br.id); g.select(null); for (let i=0;i<40;i++) s.step(); g.bump(); return s.state.bridge; }""")
        ids = {}
        for k, f in [("h1", "buildHouse"), ("h2", "buildHouse"), ("m", "buildMarket"), ("h3", "buildHouse"), ("park", "buildPark"), ("school", "buildSchool"), ("h4", "buildHouse")]:
            ids[k] = await place_focus(pg, f)
        print("kurulum", json.dumps(ids), flush=True)
        # dağıtım hattı (depo → market) gerçek araçla; mahalle kimliği için taze gıda teslim kaydı (kısayol)
        await pg.evaluate("(m) => { const g=__cd; g.setMode('build'); g.startLineTool(); g['lineTapBuilding'](g.sim.ownedDepots()[0]); g['lineTapBuilding'](g.sim.building(m)); g.confirmLineTool(); g.setMode('select'); }", ids["m"])
        await run_sim(pg, 240)
        await run_sim(pg, 380, fresh=True)
        state = await pg.evaluate("(() => { const s=__cd.sim; return {lv: s.state.buildings.filter(b=>b.kind==='house'&&b.builtBy).map(b=>b.level), id: s.state.districts.west.identity, lines: s.state.lines.length}; })()")
        print("durum", json.dumps(state), flush=True)
        hs = await pg.evaluate("(ids) => ids.filter(Boolean).map(id => { const b=__cd.sim.building(id); return [b.x+b.w/2, b.y+b.h/2]; })", [ids[k] for k in ["h1","h2","h3","h4","m","park","school"]])
        cx = sum(h[0] for h in hs) / len(hs); cz = sum(h[1] for h in hs) / len(hs)
        await pg.evaluate("__cd.togglePause()")

        only = sys.argv[2].split(",") if len(sys.argv) > 2 else None
        async def scene(name, prep):
            if only and name.split("-")[0] not in only: return
            for lang in ["tr", "en"]:
                await pg.evaluate("(l) => __cd.updateSettings({lang: l})", lang)
                for (sz, w, h) in SIZES:
                    await pg.set_viewport_size({"width": w, "height": h})
                    await pg.wait_for_timeout(500)
                    await prep()
                    await clean(pg)
                    await pg.wait_for_timeout(1400)
                    await pg.screenshot(path=str(OUT / f"{sz}-{lang}-{name}.png"))
            print("sahne", name, flush=True)

        # 1 şehir kurma: inşa menüsü + yerleştirme önizlemesi (konut)
        async def s1():
            await set_hour(pg, 10)
            await pg.evaluate("__cd.chapterFocus({id:'x', chapter:'ch1', reward:{money:0,xp:0}, focus:'buildHouse'})")
            await pg.evaluate("__cd.renderer.cam.zoomTo(7.5)")
            await settle(pg); await pg.wait_for_timeout(600)
        await scene("1-sehir-kurma", s1)
        await pg.evaluate("__cd.setTool(null); __cd.setMode('select')")
        # 2 inşaat/yükseltme: yeni şantiye (malzeme yarıda) + seçili şantiye kartı
        sid = await place_focus(pg, "buildHouse", finish=False)
        if sid: await pg.evaluate("(id) => { const g=__cd; const c=g.sim.building(id).construction; c.delivered = Math.round(c.required*0.7); g.sim.step(); }", sid)
        async def s2():
            await set_hour(pg, 16)
            bb = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return [b.x+b.w/2, b.y+b.h/2]; }", sid)
            await pg.evaluate("(id) => __cd.select({type:'building', id})", sid)
            await cam(pg, bb[0] - 1.5, bb[1], 4.5)
        if sid: await scene("2-insaat", s2)
        await pg.evaluate("__cd.select(null)")
        # 3 dağıtım hattı: haritada plan önizlemesi (park → ... değil: depo → market, ikinci hat)
        async def s3():
            await set_hour(pg, 12)
            await pg.evaluate("(m) => { const g=__cd; g.setMode('build'); g.startLineTool(); g['lineTapBuilding'](g.sim.ownedDepots()[0]); g['lineTapBuilding'](g.sim.building(m)); }", ids["m"])
            d = await pg.evaluate("(m) => { const a=__cd.sim.ownedDepots()[0], b=__cd.sim.building(m); return [(a.x+b.x)/2+1, (a.y+b.y)/2+1]; }", ids["m"])
            await cam(pg, d[0], d[1], 13)
        await scene("3-dagitim-hatti", s3)
        await pg.evaluate("__cd.setTool(null); __cd.setMode('select')")
        # 4 mahalle kimliği: konutlar ve kimlik etiketi
        async def s4():
            await set_hour(pg, 11)
            await cam(pg, cx, cz, 6.5)
        await scene("4-mahalle-kimligi", s4)
        # 5 hizmetler: park yerleştirme önizlemesi (kapsam)
        async def s5():
            await set_hour(pg, 13)
            await pg.evaluate("__cd.chapterFocus({id:'x', chapter:'ch1', reward:{money:0,xp:0}, focus:'buildPark'})")
            await pg.evaluate("__cd.renderer.cam.zoomTo(8)")
            await settle(pg); await pg.wait_for_timeout(600)
        await scene("5-hizmetler", s5)
        await pg.evaluate("__cd.setTool(null); __cd.setMode('select')")
        # 6 gece: aynı mahalle, oyun içi gece aydınlatması
        async def s6():
            await set_hour(pg, 22)
            await cam(pg, cx + 0.5, cz + 0.5, 6)
        await scene("6-gece", s6)
        pass
        if only and "f" not in only:
            await b.close(); return
        # öne çıkan görsel 1024×500 (oyun görüntüsü + başlık; yazı tipleri oyunun kendi yazı tipleri)
        await pg.set_viewport_size({"width": 1024, "height": 500})
        await set_hour(pg, 18)
        await cam(pg, cx + 1, cz, 7.5)
        await pg.add_style_tag(content=".hud,.world-overlay{display:none!important}")
        for lang, title, sub in [("tr", "Cargo District", "Şehrini kur · Lojistiği yönet"), ("en", "Cargo District", "Build the city · Run the logistics")]:
            await pg.evaluate("""([t,s]) => { let el=document.getElementById('fg'); if (!el) { el=document.createElement('div'); el.id='fg'; document.body.appendChild(el); }
                el.style.cssText='position:fixed;left:0;top:0;bottom:0;width:46%;display:flex;flex-direction:column;justify-content:center;padding-left:48px;background:linear-gradient(90deg,rgba(10,22,26,0.85),rgba(10,22,26,0));color:#fff;z-index:99;pointer-events:none';
                el.innerHTML=`<div style="font:700 64px Barlow Condensed, sans-serif;letter-spacing:0.5px">${t}</div><div style="font:600 24px Barlow, sans-serif;color:#ffc531;margin-top:6px">${s}</div>`; }""", [title, sub])
            await pg.wait_for_timeout(1500)
            await pg.screenshot(path=str(OUT / f"play-feature-1024x500-{lang}.png"), scale="css")
        print("hatalar", errs, flush=True)
        from PIL import Image
        for f in OUT.glob("*.png"):
            im = Image.open(f)
            if im.mode != "RGB": im.convert("RGB").save(f)
        await b.close()

asyncio.run(main())
