# v2.0 kısa hareket kaydı (Chromium + SwiftShader ekran kaydı; GERÇEK CİHAZ DEĞİL, kare hızı yazılım çizimiyle sınırlı).
# Sahneler: (1) okul şantiyesi — işçiler malzeme taşır, vinç döner; (2) mahalle yayaları kaldırımda yürür;
# (3) bina seçimi → işlem menüsü → yükseltme önizlemesi; (4) şehir balonları.
# KURULUM KISAYOLLARI: para/seviye, Bölüm 1 tamam, köprü ve kurulum binaları anında biter, depo stoğu tazelenir.
# Kaydedilen şantiye KISAYOLSUZ çalışır (malzemeyi gerçek araç taşır).
# Çalıştırma: npm run build:single && python3 tests/e2e/record_v20.py <klasör>
import asyncio, sys, pathlib, shutil
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "screenshots" / "record_v20")
OUT.mkdir(parents=True, exist_ok=True)
LIFE = (ROOT / "tests/e2e/v20_life.py").read_text()
SETUP = (ROOT / "tests/e2e/compare_shots.py").read_text().split('SETUP = """')[1].split('"""')[0]
PLACE = (ROOT / "tests/e2e/v20_actions.py").read_text().split('PLACE = """')[1].split('"""')[0]
STOCK = LIFE.split('STOCK = """')[1].split('"""')[0]
RUN_ON = LIFE.split('RUN_ON = "')[1].split('"\n')[0]

async def cam(pg, x, z, zoom):
    await pg.evaluate("""([x,z,zm]) => { const c=__cd.renderer.cam; c.zoomGoal=zm; c.targetGoal.set(x,0,z); }""", [x, z, zoom])

async def frames(pg, n):
    f0 = await pg.evaluate("__cd.renderer.frameNo")
    for _ in range(600):
        await pg.wait_for_timeout(100)
        if await pg.evaluate("__cd.renderer.frameNo") - f0 >= n: return

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        # kurulum ayrı bağlamda (kayda girmez)
        ctx = await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="tr-TR")
        pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); pg.set_default_timeout(120000)
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.evaluate("__cd.updateSettings({quality: 'medium', weather: false})")
        await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP)
        await pg.evaluate("""() => { const g=__cd, s=g.sim; g.startBridgeProject(); const br=s.state.buildings.find(b=>b.construction&&b.construction.def==='bridge'); if (br) __finish(br.id); g.select(null); for (let i=0;i<40;i++) s.step(); }""")
        ids = {}
        for k, f in [("h1", "buildHouse"), ("m", "buildMarket"), ("h2", "buildHouse"), ("park", "buildPark"), ("h3", "buildHouse")]:
            ids[k] = await pg.evaluate(PLACE, f)
        await pg.evaluate(STOCK, [90])
        await pg.evaluate("async () => { await __cd.saveNow(); }")
        state = await pg.evaluate("localStorage.getItem(__cd.activeSaveKey())")
        await ctx.close()
        # kayıtlı bağlam: aynı kaydı yükler
        ctx = await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="tr-TR",
                                  record_video_dir=str(OUT / "raw"), record_video_size={"width": 844, "height": 390})
        await ctx.add_init_script(f"try {{ localStorage.setItem(__cd.activeSaveKey(), {state!r}); }} catch (e) {{}}")
        pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); pg.set_default_timeout(120000)
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.evaluate("__cd.updateSettings({quality: 'medium', weather: false})")
        await pg.get_by_role("button", name="Devam et").first.tap(); await pg.wait_for_timeout(1500)
        await pg.evaluate(RUN_ON)
        site = await pg.evaluate("""async () => { const g=__cd; g.chapterFocus({id:'x', chapter:'ch1', reward:{money:0,xp:0}, focus:'buildSchool'});
          await new Promise(r=>setTimeout(r,400)); for (let k=0;k<4 && !(g.ui.placement&&g.ui.placement.ok);k++) g.rotateGhost();
          if (!(g.ui.placement&&g.ui.placement.ok)) { const t=g.renderer.cam.targetGoal;
            outer: for (let r=0;r<=3;r++) for (let dy=-r;dy<=r;dy++) for (let dx=-r;dx<=r;dx++) for (let k=0;k<4;k++) { g['buildTileChanged']({x:Math.floor(t.x)+dx,y:Math.floor(t.z)+dy}); if (g.ui.placement&&g.ui.placement.ok) break outer; g.rotateGhost(); } }
          if (!g.ui.placement || !g.ui.placement.ok) return null; g.confirmBuild(); const id=g.ui.selection&&g.ui.selection.id; g.select(null); g.setMode('select'); return id; }""")
        await pg.evaluate("(id) => { __cd.runAction(id, 'haul'); __cd.follow && __cd.follow(null); __cd.select(null); }", site)
        for _ in range(30):
            await pg.evaluate(STOCK, [1])
            if await pg.evaluate("(id) => __cd.sim.building(id)?.construction?.delivered || 0", site): break
        await pg.evaluate(RUN_ON)
        sb = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {x:b.x+b.w/2, z:b.y+b.h/2}; }", site)
        await pg.evaluate("__cd.follow && __cd.follow(null)")
        await cam(pg, sb["x"], sb["z"], 3.2); await frames(pg, 160)
        # yayalar
        hb = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {x:b.x+b.w/2, z:b.y+b.h/2}; }", ids["h2"])
        await pg.evaluate(RUN_ON)
        await cam(pg, hb["x"], hb["z"], 3.6); await frames(pg, 160)
        # seçim → işlem menüsü → yükseltme önizlemesi
        await pg.evaluate("(id) => { const g=__cd,b=g.sim.building(id); b.dev={up:999,down:0,ready:true}; g.renderer.cam.focus(b.x+b.w/2,b.y+b.h/2); g.select({type:'building', id}); }", ids["h1"])
        await frames(pg, 40)
        # yükseltme önizlemesi (koşullar kısayolla hazır sayılır; menüdeki düğme hizmetler tamamsa etkin olur)
        await pg.evaluate("(id) => { __cd.ui.modal = {kind:'upgrade', id}; __cd.bump(); }", ids["h1"]); await frames(pg, 60)
        await pg.evaluate("__cd.closeModal(); __cd.select(null)")
        # balonlar
        await pg.evaluate("""() => { const g=__cd, s=g.sim; const env={onScreen:(x,z)=>g.renderer.isOnScreen(x,z), max:2, blocked:false, selected:null, hour:10};
          const bs=s.state.buildings.filter(b=>b.builtBy && b.kind==='house'); if (bs[0]) g.news.offer(bs[0], 'need', 'done', {k:'news.floorDone'}, env);
          const pk=s.state.buildings.find(b=>b.builtBy && b.kind==='park'); if (pk) g.news.offer(pk, 'mood', 'info', {k:'news.mood.park1'}, env); g.bump(); }""")
        await frames(pg, 60)
        vid = await pg.video.path()
        await ctx.close(); await b.close()
        shutil.copy(vid, OUT / "v20-hareket-kaydi.webm")
        print("kayıt", OUT / "v20-hareket-kaydi.webm")

asyncio.run(main())
