# 3.0 depo mahallesi (Chromium + SwiftShader yazılım GPU'su, 844x390 @2x mobil emülasyon; GERÇEK CİHAZ TESTİ DEĞİLDİR).
#  - şehir deposu avlusunda Kenney/Tripo dekor modelleri yüklü ve zemine oturuyor; eski kutu avluya düşülmedi
#  - şehir forklifti depo durumuna bağlı: rampayı kullanan araç yokken boş ve yerinde; varken hareket eder ve
#    yük yalnız gidişte görünür; duraklatınca durur
#    TEST KISAYOLU: rampadaki araç, depo.dockUsers'a mevcut bir araç kimliği yazılarak taklit edilir (sevkiyat akışının
#    kendisi truck_forklift ve bolum1/2 paketlerinde ayrıca test edilir); test sonunda geri alınır
#  - depo içi hazırlama alanı sahnede
#  - ölçümler (bilgi amaçlı, yazılım GPU'su): açılış süresi, JS yığını, çizim çağrısı/üçgen, depo görünümünde kare hızı
# Çalıştırma: npm run build:single && python3 tests/e2e/depot_district.py [çıktı] [--html dosya]
import asyncio, sys, json, pathlib, time
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
args = sys.argv[1:]
HTML = ROOT / "dist-single/index.html"
if "--html" in args:
    i = args.index("--html"); HTML = pathlib.Path(args[i + 1]).resolve(); del args[i:i + 2]
MEASURE_ONLY = "--measure-only" in args
if MEASURE_ONLY: args.remove("--measure-only")
OUT = pathlib.Path(args[0]) if args else ROOT / "screenshots" / "depot_district"
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

async def frames(pg, n):
    f0 = await pg.evaluate("__cd.renderer.frameNo")
    while await pg.evaluate("__cd.renderer.frameNo") < f0 + n: await pg.wait_for_timeout(30)

FORK = """() => { const r=__cd.renderer, d=__cd.sim.ownedDepots()[0]; const g=r.world.buildingGroups.get(d.id); const f=g.getObjectByName('forklift');
  return {x:f.position.x, home:f.userData.home, load:f.getObjectByName('forklift-load')?.visible ?? null, yard:(()=>{let n=0; g.traverse(o=>{ if(o.isMesh && o.material && o.material.vertexColors && !o.name.startsWith('prop-forklift')) n+=o.geometry.attributes.position.count; }); return n>2000;})(), body:!!f.getObjectByName('prop-forklift_city')}; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-precise-memory-info"])
        pg = await (await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")).new_page()
        await pg.add_init_script(path=str(ROOT / "tests/e2e/_dismiss_cards.js"))
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        t0 = time.time()
        await pg.goto(HTML.as_uri() + "?debug=1")
        await pg.get_by_role("button", name="Yeni Şehir").first.wait_for(timeout=60000)
        t_menu = time.time() - t0
        t1 = time.time()
        await pg.get_by_role("button", name="Yeni Şehir").first.click()
        await pg.wait_for_function("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2", timeout=60000)
        t_game = time.time() - t1
        await pg.evaluate("__cd.updateSettings({quality:'high', weather:false, dayNight:false})")
        d = await pg.evaluate("(()=>{const d=__cd.sim.ownedDepots()[0]; return {x:d.x+d.w/2,z:d.y+d.h/2,id:d.id}})()")
        await pg.evaluate("([x,z]) => { const c=__cd.renderer.cam; c.reset(x,z,true); c.zoomTo(5); }", [d["x"], d["z"]])
        await pg.wait_for_timeout(2500); await frames(pg, 3)
        info = await pg.evaluate("(()=>{ const i=__cd.renderer['renderer'].info; return {calls:i.render.calls, tris:i.render.triangles, geos:i.memory.geometries, tex:i.memory.textures}; })()")
        heap = await pg.evaluate("performance.memory ? Math.round(performance.memory.usedJSHeapSize/1048576) : null")
        f0 = await pg.evaluate("__cd.renderer.frameNo"); s0 = time.time(); await pg.wait_for_timeout(4000)
        fps = (await pg.evaluate("__cd.renderer.frameNo") - f0) / (time.time() - s0)
        m = {"menu_s": round(t_menu, 2), "new_game_s": round(t_game, 2), "heap_mb": heap, "fps_swiftshader": round(fps, 1), **info, "html_mb": round(HTML.stat().st_size / 1048576, 2)}
        print("OLCUM", json.dumps(m), flush=True)
        (OUT / "olcum.json").write_text(json.dumps(m, indent=1))
        await pg.screenshot(path=str(OUT / "depo_oyun_zoom5.png"))
        if MEASURE_ONLY:
            await b.close(); return
        # yakın inceleme (TEST KISAYOLU: oyuncu en fazla zoom 5'e iner; projeksiyon elle küçültülür)
        await pg.evaluate("([x,z]) => { const c=__cd.renderer.cam; c.reset(x,z,true); c.zoom=1.9; c.zoomGoal=1.9; c.resize(); }", [d["x"], d["z"]])
        await frames(pg, 3); await pg.screenshot(path=str(OUT / "depo_yakin_inceleme.png"))
        s = await pg.evaluate(FORK)
        ok("avlu modelleri yüklü (konteyner + şehir forklifti), kutu yedeğe düşülmedi", s["yard"] and s["body"], json.dumps(s))
        ok("iş yokken forklift yerinde ve boş", abs(s["x"] - s["home"]) < 1e-6 and s["load"] is False, json.dumps(s))
        # rampada araç (fixture)
        await pg.evaluate("(id) => { const d=__cd.sim.building(id); const v=__cd.sim.state.vehicles.find(v=>v.homeDepotId===id); window.__fx={prev:d.dockUsers.slice()}; d.dockUsers=[v.id]; }", d["id"])
        xs, loads = [], []
        for _ in range(24):
            await frames(pg, 2); s = await pg.evaluate(FORK); xs.append(s["x"]); loads.append(s["load"])
        moved = max(xs) - min(xs)
        ok("rampada araç varken forklift hareket eder", moved > 0.05, f"x aralığı {moved:.3f}")
        ok("yük yalnız bir kısımda görünür (gidiş yüklü, dönüş boş)", any(loads) and not all(loads), f"{sum(loads)}/{len(loads)} karede yüklü")
        await pg.evaluate("__cd.togglePause()"); await frames(pg, 2)
        a = (await pg.evaluate(FORK))["x"]; await frames(pg, 6); b2 = (await pg.evaluate(FORK))["x"]
        ok("duraklatınca forklift durur", abs(a - b2) < 1e-6, f"{a:.4f} → {b2:.4f}")
        await pg.evaluate("__cd.togglePause()")
        await pg.evaluate("(id) => { __cd.sim.building(id).dockUsers = window.__fx.prev; }", d["id"])
        await frames(pg, 3); s = await pg.evaluate(FORK)
        ok("iş bitince forklift boş olarak yerine döner", abs(s["x"] - s["home"]) < 1e-6 and s["load"] is False, json.dumps(s))
        # depo içi
        await pg.evaluate("(id)=>__cd.openOperations(id)", d["id"]); await frames(pg, 8)
        st = await pg.evaluate("(()=>{ const o=__cd.renderer['operations']; return o.staging ? o.staging.children.length : 0; })()")
        ok("depo içi hazırlama alanı (palet/koli/varil) sahnede", st >= 10, f"{st} parça")
        await pg.evaluate("() => { const o=__cd.renderer['operations']; o.focus('stock'); o.zoom(0.7); }"); await frames(pg, 20)
        await pg.screenshot(path=str(OUT / "depo_ici.png"))
        await pg.evaluate("__cd.closeOperations()")
        ok("sayfa hatası yok", not errs, "; ".join(errs)[:200])
        await b.close()
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} passed")
    sys.exit(1 if fails else 0)

asyncio.run(main())
