# v2.0 vitrin görüntüleri: üç mimari aile OYUN İÇİNDE (kıyı: başlangıç arsası, kanal: nehrin doğusu, bahçeli modern:
# güneydeki arsa), gece, yağmur, düşük kalite ve azaltılmış hareket. Chromium + SwiftShader; GERÇEK CİHAZ DEĞİL.
# KURULUM KISAYOLLARI (açıkça işaretli): para/seviye verilir, Bölüm 1 tamam sayılır, köprü ve binaların inşaatı anında
# biter (__finish), konut yükseltmeleri oyuncu düğmesiyle başlatılıp malzemesi anında tamamlanır, depo stoğu tazelenir,
# yağmur görüntüsü için hava 'forced' kancasıyla seçilir (yalnızca görsel).
# Çalıştırma: npm run build:single && python3 tests/e2e/showcase_v20.py <klasör>
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "screenshots" / "showcase_v20")
OUT.mkdir(parents=True, exist_ok=True)
SRC = (ROOT / "tests/e2e/compare_shots.py").read_text()
SETUP = SRC.split('SETUP = """')[1].split('"""')[0]
RUN = SRC.split('RUN = """')[1].split('"""')[0]

# arsa satın al (verilen koşula uyan en yakın), içinden yol çiz, ana yola bağla; konut/market yerleştir
DISTRICT = """async ([which, defs]) => { const g=__cd, s=g.sim, n=s.map.size;
  const c=s.map.city; const P0 = s.map.parcels.find(p=>p.starter);
  const want = s.map.parcels.filter(p => !s.state.land.owned.includes(p.id) && !p.corner && (which==='east' ? p.x0 >= s.map.eastX : (p.y0 > c.y1 && !p.coastal && !p.starter)))
     .sort((a,b) => (which==='east' ? Math.abs((a.y0+a.y1)/2 - s.map.bridge.y) - Math.abs((b.y0+b.y1)/2 - s.map.bridge.y) : Math.abs(a.x0 - P0.x0) - Math.abs(b.x0 - P0.x0)));
  const p = want[0]; if (!p) return {err:'arsa yok'};
  g.setTool({kind:'land', selected: p.id}); g.buyLand(); g.setTool(null);
  if (!s.state.land.owned.includes(p.id)) return {err:'satın alınamadı'};
  // arsaya yol: zaten yol değiyorsa gerekmez; yoksa en yakın mevcut yoldan arsanın içine dik bir yol (oyunun yol aracıyla)
  g.setMode('build');
  const touches = () => { for (let y=p.y0-1; y<=p.y1+1; y++) for (let x=p.x0-1; x<=p.x1+1; x++) if (s.map.tiles[y*n+x]==='road') return true; return false; };
  let ok = touches();
  const tryRoad = (a, b) => { g.setTool({kind:'road', road:'local', a:null, b:null, flip:false}); g['toolTap'](a); g['toolTap'](b);
    const before = s.state.roadEdits.length; const pl = g.ui.roadPlan; if (!pl || !pl.ok || pl.connects === false) return false;
    g.confirmRoad(); return s.state.roadEdits.length > before; };
  for (let x = Math.floor((p.x0+p.x1)/2); x <= p.x1 && !ok; x++) {
    let yr = -1; for (let y = p.y0 - 1; y >= 0; y--) if (s.map.tiles[y*n+x]==='road') { yr = y; break; }
    if (yr >= 0 && p.y0 - yr < 8) ok = tryRoad({x, y: yr}, {x, y: p.y0 + 7});
  }
  g.setTool(null); g.setMode('select');
  if (!ok) return {err:'yol bağlanamadı', p};
  const ids = [];
  for (const def of defs) {
    const spot = (() => { for (let y=p.y0; y<=p.y1; y++) for (let x=p.x0; x<=p.x1; x++) for (let r=0;r<4;r++) { const info = window.__check(def, x, y, r); if (info && info.ok) return {x, y, r}; } return null; })();
    if (!spot) continue;
    g.setTool({kind:'place', def, rot: spot.r}); g['buildTileChanged']({x: spot.x, y: spot.y});
    if (!(g.ui.placement && g.ui.placement.ok)) { for (let k=0;k<4 && !(g.ui.placement&&g.ui.placement.ok);k++) g.rotateGhost(); }
    if (!(g.ui.placement && g.ui.placement.ok)) continue;
    g.confirmBuild(); const id = g.ui.selection && g.ui.selection.id; if (id) { __finish(id); ids.push(id); } g.select(null); g.setMode('select');
  }
  return {p: [p.x0, p.y0, p.x1, p.y1], ids}; }"""

async def cam(pg, x, z, zoom, yaw=None):
    await pg.evaluate("""([x,z,zm,yaw]) => { const c=__cd.renderer.cam; c.zoom=zm; c.zoomGoal=zm; if (yaw!==null) { c.yaw=yaw; c.yawGoal=yaw; } c.target.set(x,0,z); c.targetGoal.set(x,0,z); c.resize(); }""", [x, z, zoom, yaw])

async def set_hour(pg, h):
    await pg.evaluate("(h) => { const s=__cd.sim.state; const day = Math.floor((s.time*2 + 360) / 1440); let t = (day*1440 + h*60 - 360) / 2; if (t < s.time) t += 720; s.time = t; __cd.bump(); }", h)

async def frames(pg, n):
    f0 = await pg.evaluate("__cd.renderer.frameNo")
    for _ in range(400):
        await pg.wait_for_timeout(100)
        if await pg.evaluate("__cd.renderer.frameNo") - f0 >= n: return

async def shot(pg, name, x, z, zoom, hour=11, yaw=None):
    await set_hour(pg, hour)
    await cam(pg, x, z, zoom, yaw)
    await pg.evaluate("__cd.ui.cards = []; __cd.ui.toasts = []; __cd.select(null); __cd.bump()")
    await frames(pg, 8)
    await pg.screenshot(path=str(OUT / f"{name}.png"))
    print("çekildi", name, flush=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 960, "height": 540}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")
        pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.set_default_timeout(240000)
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.evaluate("__cd.updateSettings({quality: 'high', lang: 'tr', weather: false})"); await pg.wait_for_timeout(800)
        await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP)
        await pg.evaluate("""() => { const g=__cd, s=g.sim; g.startBridgeProject(); const br=s.state.buildings.find(b=>b.construction&&b.construction.def==='bridge'); if (br) __finish(br.id); g.select(null); for (let i=0;i<40;i++) s.step(); g.bump(); }""")
        # yerleştirme denetimi: oyunun kendi önizlemesiyle (buildTileChanged) — burada yalnızca adayları süzer
        await pg.evaluate("""() => { const g=__cd; window.__check = (def, x, y, r) => { g.setTool({kind:'place', def, rot:r}); g['buildTileChanged']({x, y}); const p=g.ui.placement; return p && p.ok && p.x===x && p.y===y ? p : null; }; }""")
        PLACE = (ROOT / "tests/e2e/v20_actions.py").read_text().split('PLACE = """')[1].split('"""')[0]
        west = []
        for f in ["buildHouse", "buildMarket", "buildHouse", "buildHouse"]:
            west.append(await pg.evaluate(PLACE, f))
        res = {"west": west}
        for which in ["east", "south"]:
            res[which] = await pg.evaluate(DISTRICT, [which, ["house", "house", "market", "house", "park", "house"]])
            print(which, json.dumps(res[which]), flush=True)
        await pg.evaluate(RUN, [260])
        # KISAYOL (yalnızca vitrin): üç ailenin bütün kademelerini yan yana göstermek için konut kademeleri doğrudan atanır
        await pg.evaluate("(res) => { const s=__cd.sim; const all=[...(res.west||[]), ...(res.east.ids||[]), ...(res.south.ids||[])]; let k=0; for (const id of all) { const b=s.building(id); if (b && b.kind==='house') { b.level = [1,2,3][k++ % 3]; b.residents = 20; } } __cd.bump(); }", res)
        await pg.evaluate("__cd.togglePause()")
        info = await pg.evaluate("""(res) => { const s=__cd.sim; const c = (ids) => { const bs=(ids||[]).map(id=>s.building(id)).filter(Boolean); if (!bs.length) return null;
             return [bs.reduce((a,b)=>a+b.x+b.w/2,0)/bs.length, bs.reduce((a,b)=>a+b.y+b.h/2,0)/bs.length, bs.map(b=>b.kind+(b.level||''))]; };
           return { canal: c(res.east.ids), garden: c(res.south.ids), coast: c(res.west) }; }""", res)
        print("bilgi", json.dumps(info), flush=True)
        (OUT / "kurulum.json").write_text(json.dumps({"res": res, "info": info}, indent=1))
        for fam in ["coast", "canal", "garden"]:
            if info.get(fam):
                x, z = info[fam][0], info[fam][1]
                await shot(pg, f"aile-{fam}-yakin", x, z, 4.6, 11)
                await shot(pg, f"aile-{fam}-orta", x, z, 8, 16)
        cx, cz = info["coast"][0], info["coast"][1]
        await shot(pg, "gece", cx, cz, 7, 22)
        await pg.evaluate("__cd.updateSettings({weather: true})"); await pg.wait_for_timeout(500)
        await pg.evaluate("__cd.renderer.weather.forced = {kind: 'rain', cover: 0.9, rain: 1}; if (__cd.ui.paused) __cd.togglePause();")
        await frames(pg, 20)
        await shot(pg, "yagmur-yakin", cx, cz, 6, 14)
        await shot(pg, "yagmur-uzak", cx, cz, 16, 14)
        await pg.evaluate("__cd.renderer.weather.forced = null; __cd.updateSettings({weather: false, quality: 'low'})"); await pg.wait_for_timeout(1500)
        await pg.evaluate("if (!__cd.ui.paused) __cd.togglePause()")
        await shot(pg, "dusuk-kalite", cx, cz, 7, 11)
        await pg.evaluate("__cd.updateSettings({quality: 'high', reducedMotion: true})"); await pg.wait_for_timeout(1500)
        await shot(pg, "azaltilmis-hareket", cx, cz, 7, 11)
        print("hatalar", errs, flush=True)
        await b.close()

asyncio.run(main())
