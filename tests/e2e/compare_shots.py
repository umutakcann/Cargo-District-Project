# v2.0 önce/sonra karşılaştırma görüntüleri — AYNI KURULUM, AYNI KAMERA.
# Kullanım: python3 tests/e2e/compare_shots.py <index.html yolu> <çıktı klasörü>
# Hem v1.9 hem v2.0 derlemesinde çalışır (yalnızca iki sürümde de bulunan otomasyon kancaları kullanılır).
#
# KURULUM KISAYOLLARI (oyuncu eylemi DEĞİL, açıkça işaretli): para ve seviye verilir, Bölüm 1 tamamlanmış sayılır,
# köprü ve yeni binaların inşaatı anında biter (__finish), depo stoku tazelenir. Konut kademeleri simülasyonun
# kendisi çalıştırılarak oluşur. v2.0'da kademe atlama oyuncu onayı ister: kurulum, "Yükseltilebilir" olan konutlar
# için yükseltmeyi oyuncunun düğmesiyle başlatır ve malzemeyi anında tamamlar (yine kısayol).
# Hava efektleri kapalı, saat sabit, Chromium + SwiftShader (GPU değil), 960×540 CSS, DPR 2.
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

HTML = pathlib.Path(sys.argv[1]).resolve()
OUT = pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
URL = HTML.as_uri() + "?debug=1"

SETUP = """async () => {
  const g = __cd, s = g.sim;
  s.state.cash = 300000; s.state.progress.level = 6; s.state.progress.xp = 900;
  s.state.chapter.claimed = ['road','houseSite','haul','houseDone','needMarket','market','line','capacity','bridgeSupply','bridgeDone'];
  s.state.chapter.completed = true;
  window.__finish = (id) => { const b = s.building(id); const c = b.construction; c.delivered = c.required; c.phase = 'frame'; c.phaseTime = 99;
    for (const k of s.state.contracts) if (k.destId === id && (k.status === 'accepted' || k.status === 'in_transit') && !k.vehicleId) { k.status = 'expired'; const src = s.building(k.sourceId); if (src) src.reserved[k.product] = Math.max(0, (src.reserved[k.product] ?? 0) - k.reservedRemaining); k.reservedRemaining = 0; }
    s.step(); };
  const n = s.map.size, P = s.map.parcels.find(p => p.starter); let Y = -1;
  for (let y = P.y0; y <= P.y1; y++) if (s.map.tiles[y*n+6] === 'road') Y = y;
  const dir = Y + 9 <= P.y1 ? 1 : -1;
  g.setMode('build'); g.setTool({kind:'road', road:'local', a:null, b:null, flip:false}); g['toolTap']({x:6,y:Y}); g['toolTap']({x:6,y:Y+dir*9}); g.confirmRoad();
  const c0 = [(P.x0+P.x1)/2, (P.y0+P.y1)/2];
  const cands = s.map.parcels.filter(p => !s.state.land.owned.includes(p.id)).sort((a,b) => Math.hypot((a.x0+a.x1)/2-c0[0],(a.y0+a.y1)/2-c0[1]) - Math.hypot((b.x0+b.x1)/2-c0[0],(b.y0+b.y1)/2-c0[1]));
  let bought = 0;
  for (const p of cands) { if (bought >= 2) break; const before = s.state.land.owned.length; g.setTool({kind:'land', selected: p.id}); g.buyLand(); if (s.state.land.owned.length > before) bought++; }
  g.setTool(null); g.setMode('select');
  // KISAYOL (2.8 test bakımı): 2.0.1'den beri olay/hedef kartı açıkken bina menüsü ve harita girişi bilinçli olarak
  // kilitlenir. Kurulumdaki para/seviye hedef kartı açtığı için bu paketlerde kartlar oyuncu yerine otomatik kapatılır
  // (byPlayer=false: geçiş reklamı fırsatı doğmaz). Kart↔menü etkileşimi ui_blocking.py'de kurulumsuz test edilir.
  clearInterval(window.__cardClear); window.__cardClear = setInterval(() => { if (g.ui.cards.length) { for (const c of [...g.ui.cards]) g.dismissCard(c.id, false); g.bump(); } }, 100);
  for (const c of [...g.ui.cards]) g.dismissCard(c.id, false);
  return bought;
}"""

async def settle(pg):
    for _ in range(30):
        if await pg.evaluate("(() => { const c=__cd.renderer.cam; return c.target.distanceTo(c.targetGoal) < 0.05; })()"): break
        await pg.wait_for_timeout(200)

async def place_focus(pg, focus):
    await pg.evaluate("(f) => __cd.chapterFocus({id:'x', chapter:'ch1', reward:{money:0,xp:0}, focus:f})", focus)
    await settle(pg)
    for _ in range(4):
        if await pg.evaluate("!!(__cd.ui.placement && __cd.ui.placement.ok)"): break
        await pg.evaluate("__cd.rotateGhost()"); await pg.wait_for_timeout(200)
    await pg.evaluate("""() => { const g=__cd; if (g.ui.placement && g.ui.placement.ok) return; const t=g.renderer.cam.targetGoal;
      for (let r=0;r<=3;r++) for (let dy=-r;dy<=r;dy++) for (let dx=-r;dx<=r;dx++) for (let k=0;k<4;k++) {
        g['buildTileChanged']({x: Math.floor(t.x)+dx, y: Math.floor(t.z)+dy}); if (g.ui.placement && g.ui.placement.ok) return; g.rotateGhost(); } }""")
    return await pg.evaluate("() => { const g=__cd; if (!g.ui.placement || !g.ui.placement.ok) return null; g.confirmBuild(); const id=g.ui.selection && g.ui.selection.id; if (id) __finish(id); g.select(null); g.setMode('select'); return id; }")

RUN = """([sec]) => { const g=__cd, sim=g.sim, d=sim.ownedDepots()[0];
  for (let i=0;i<Math.round(sec/0.1);i++) { sim.step();
    if ((d.stock.processed_food ?? 0) < 60) d.stock.processed_food = 160;
    if ((d.stock.materials ?? 0) < 80) d.stock.materials = 200;
    for (const m of sim.state.buildings) if (m.kind==='market' && m.builtBy) m.stock.processed_food = Math.max(m.stock.processed_food ?? 0, 30);
    // v2.0: oyuncu onaylı yükseltme varsa, 'Yükseltilebilir' konutlarda oyuncu düğmesiyle başlatılır, malzeme anında tamamlanır (KISAYOL)
    if (g.confirmUpgrade && i % 10 === 0) for (const h of sim.state.buildings) {
      if (h.kind==='house' && h.builtBy && h.dev && h.dev.ready && !h.upgrade) g.confirmUpgrade(h.id);
      if (h.upgrade && h.upgrade.phase === 'materials') { h.upgrade.delivered = h.upgrade.required; h.upgrade.phase = 'work'; h.upgrade.phaseTime = 0;
        for (const c of sim.state.contracts) if (c.internal && c.destId === h.id && (c.status==='accepted'||c.status==='in_transit') && !c.vehicleId) { c.status='expired'; const src=sim.building(c.sourceId); if (src) src.reserved[c.product]=Math.max(0,(src.reserved[c.product]??0)-c.reservedRemaining); c.reservedRemaining=0; } }
    }
  } g.bump(); }"""

async def cam(pg, x, z, zoom, yaw=None):
    await pg.evaluate("""([x,z,zm,yaw]) => { const c=__cd.renderer.cam; c.zoom=zm; c.zoomGoal=zm; if (yaw!==null) { c.yaw=yaw; c.yawGoal=yaw; } c.target.set(x,0,z); c.targetGoal.set(x,0,z); c.resize(); }""", [x, z, zoom, yaw])

async def set_hour(pg, h):
    await pg.evaluate("(h) => { const s=__cd.sim.state; const day = Math.floor((s.time*2 + 360) / 1440); let t = (day*1440 + h*60 - 360) / 2; if (t < s.time) t += 720; s.time = t; __cd.bump(); }", h)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 960, "height": 540}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")
        pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.set_default_timeout(240000)
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.evaluate("__cd.updateSettings({quality: 'medium', lang: 'tr', weather: false})"); await pg.wait_for_timeout(800)
        await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP)
        await pg.evaluate("""() => { const g=__cd, s=g.sim; g.startBridgeProject(); const br=s.state.buildings.find(b=>b.construction&&b.construction.def==='bridge'); if (br) __finish(br.id); g.select(null); for (let i=0;i<40;i++) s.step(); g.bump(); }""")
        ids = {}
        for k, f in [("h1", "buildHouse"), ("h2", "buildHouse"), ("m", "buildMarket"), ("h3", "buildHouse"), ("park", "buildPark"), ("school", "buildSchool"), ("h4", "buildHouse"), ("h5", "buildHouse")]:
            ids[k] = await place_focus(pg, f)
        await pg.evaluate("(m) => { const g=__cd; g.setMode('build'); g.startLineTool(); g['lineTapBuilding'](g.sim.ownedDepots()[0]); g['lineTapBuilding'](g.sim.building(m)); g.confirmLineTool(); g.setMode('select'); }", ids["m"])
        await pg.evaluate(RUN, [300])
        await pg.evaluate("__cd.togglePause()")
        info = await pg.evaluate("""(ids) => { const s=__cd.sim; const pos = {}; for (const [k,id] of Object.entries(ids)) { const b = id && s.building(id); if (b) pos[k] = [b.x+b.w/2, b.y+b.h/2, b.level||0]; }
            const d = s.ownedDepots()[0]; pos.depot = [d.x+d.w/2, d.y+d.h/2];
            // en yakın su hücresi (konutların ortasına)
            const n=s.map.size; const hs=Object.values(pos); const cx=hs.reduce((a,h)=>a+h[0],0)/hs.length, cz=hs.reduce((a,h)=>a+h[1],0)/hs.length; let best=null;
            for (let i=0;i<n*n;i++) if (s.map.tiles[i]==='water') { const x=i%n, y=(i-x)/n; const dd=Math.hypot(x-cx,y-cz); if (!best||dd<best[2]) best=[x+0.5,y+0.5,dd]; }
            pos.water = best; pos.center=[cx,cz]; return pos; }""", ids)
        (OUT / "kurulum.json").write_text(json.dumps(info, indent=1))
        print("kurulum", json.dumps(info), flush=True)
        cx, cz = info["center"]
        shots = [
            ("01-mahalle-orta", cx, cz, 9, 10),
            ("02-konutlar-yakin", info["h1"][0], info["h1"][1], 4.2, 10),
            ("03-market-yakin", info["m"][0], info["m"][1], 4.2, 11),
            ("04-depo-yakin", info["depot"][0], info["depot"][1], 4.6, 11),
            ("05-park-okul", info["park"][0], info["park"][1], 5, 12),
            ("06-su-kiyi", info["water"][0], info["water"][1], 7, 12),
            ("07-sehir-genel", cx, cz, 16, 12),
            ("08-gece", cx, cz, 7, 22),
        ]
        for name, x, z, zoom, hour in shots:
            await set_hour(pg, hour)
            await cam(pg, x, z, zoom)
            await pg.evaluate("__cd.ui.cards = []; __cd.ui.toasts = []; __cd.select(null); __cd.bump()")
            await pg.wait_for_timeout(1600)
            await pg.screenshot(path=str(OUT / f"{name}.png"))
            print("çekildi", name, flush=True)
        print("hatalar", errs, flush=True)
        await b.close()

asyncio.run(main())
