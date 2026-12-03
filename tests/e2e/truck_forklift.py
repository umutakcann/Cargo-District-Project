# 2.8 Tripo tır + ayrılmış forklift — uçtan uca (Chromium + SwiftShader, telefon yatay 844×390; GERÇEK CİHAZ TESTİ DEĞİLDİR).
# Gerçek akış: şantiye kurulur → tır malzeme sevkiyatına atanır → depoda rampada yükler (gerçek stok düşer) → şehirde yola çıkar.
# Kontroller (çok kareli, tek ekran görüntüsü değil):
#  - depo içinde tır modeli içe aktarılmış Tripo türevi; rampada yükleme sırasında forklift çatalı kalkar (taşıyıcı y > 0),
#    forklift tekerleri kareler arasında döner; iş bitince palet gizlenir
#  - depo stoku yükleme sonunda gerçekten düşer (görsel ekonomiyi değiştirmez; simülasyon değiştirir)
#  - şehirde tır içe aktarılmış model; hareket ederken teker açısı kareler arasında değişir, konum değişir;
#    duraklatınca konum ve teker açısı sabit kalır
# KISAYOLLAR (açıkça işaretli): compare_shots.py SETUP (para, seviye 6, Bölüm 1 tamam), tırın satın alınması,
# olay kartlarının otomatik kapatılması (_dismiss_cards.js). Yolculuk, yükleme ve stok hareketi gerçek simülasyondur.
# Çalıştırma: npm run build:single && python3 tests/e2e/truck_forklift.py [çıktı_klasörü] [--html dosya] [--shots-only]
#   --shots-only: yalnız aynı kamera açısından görüntü alır (eski sürümle önce/sonra karşılaştırması için).
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
# e2e.mjs ilk argüman olarak çıktı klasörünü verir; HTML yolu --html ile (varsayılan dist-single)
args = [a for a in sys.argv[1:]]
HTML = ROOT / "dist-single/index.html"
if "--html" in args:
    i = args.index("--html"); HTML = pathlib.Path(args[i + 1]).resolve(); del args[i:i + 2]
SHOTS_ONLY = "--shots-only" in args
if SHOTS_ONLY: args.remove("--shots-only")
OUT = pathlib.Path(args[0]) if args else ROOT / "screenshots" / "truck_forklift"
URL = HTML.as_uri() + "?debug=1"
OUT.mkdir(parents=True, exist_ok=True)
SETUP = (ROOT / "tests/e2e/compare_shots.py").read_text().split('SETUP = """')[1].split('"""')[0]
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

PLACE_HOUSE = """async () => { const g=__cd; g.chapterFocus({id:'x', chapter:'ch1', reward:{money:0,xp:0}, focus:'buildHouse'});
  await new Promise(r=>setTimeout(r,500));
  for (let k=0;k<4 && !(g.ui.placement&&g.ui.placement.ok);k++) g.rotateGhost();
  if (!(g.ui.placement&&g.ui.placement.ok)) { const t=g.renderer.cam.targetGoal;
    outer: for (let r=0;r<=4;r++) for (let dy=-r;dy<=r;dy++) for (let dx=-r;dx<=r;dx++) for (let k=0;k<4;k++) { g['buildTileChanged']({x:Math.floor(t.x)+dx,y:Math.floor(t.z)+dy}); if (g.ui.placement&&g.ui.placement.ok) break outer; g.rotateGhost(); } }
  g.confirmBuild(); const id=g.ui.selection&&g.ui.selection.id; g.select(null); g.setMode('select'); return id; }"""

OPS = """(tid) => { const o=__cd.renderer['operations']; const f=o.forklift; const v=__cd.sim.state.vehicles.find(v=>v.id===tid);
  const g=o.trucks.find(t=>t.userData.vehicleId===tid); const m=g&&g.children.find(c=>c.visible);
  return { frame:__cd.renderer.frameNo, st:v.state, progress: v.actionTotal? +(1-v.actionTimer/v.actionTotal).toFixed(2):null,
    truckModel: m? (m.getObjectByName('truck-body')? 'tripo':'procedural'):null, truckZ: g? +g.position.z.toFixed(2):null,
    lift: +f.carriage.position.y.toFixed(3), load: f.load.visible, forkWheel: f.wheels? +f.wheels[0].mesh.rotation.x.toFixed(2):null,
    forkPos: [+o.fork.position.x.toFixed(2), +o.fork.position.z.toFixed(2)], doors: o.doors ? o.doors.map(d=>+d.open.toFixed(2)) : null }; }"""

CITY = """(tid) => { const r=__cd.renderer; const v=r['vehicles'].get(tid); return { frame:r.frameNo, x:+v.shown.x.toFixed(3), z:+v.shown.z.toFixed(3),
  wheel: v.wheels? +v.wheels[0].mesh.rotation.z.toFixed(3):null, tripo: !!v.group.getObjectByName('truck-body'), st: __cd.sim.state.vehicles.find(q=>q.id===tid).state }; }"""

async def frames_wait(pg, n):
    f0 = await pg.evaluate("__cd.renderer.frameNo")
    for _ in range(400):
        if await pg.evaluate("__cd.renderer.frameNo") >= f0 + n: return
        await pg.wait_for_timeout(50)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")
        pg = await ctx.new_page(); await pg.add_init_script(path=str(ROOT / "tests/e2e/_dismiss_cards.js")); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.set_default_timeout(60000)
        await pg.goto(URL); await pg.wait_for_timeout(2000)
        await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(2000)
        await pg.evaluate("__cd.updateSettings({quality:'high', weather:false, dayNight:false})")
        await pg.evaluate(SETUP)
        tid = await pg.evaluate("() => { const g=__cd, d=g.sim.ownedDepots()[0]; const r=g.buy('truck', d.id); const t=g.sim.state.vehicles.find(v=>v.type==='truck'); return t ? t.id : null; }")
        ok("kurulum: tır satın alındı (KISAYOL: para kurulumdan)", bool(tid), str(tid))
        site = await pg.evaluate(PLACE_HOUSE)
        r = await pg.evaluate("([site,tid]) => { const g=__cd; const c=g.sim.state.contracts.find(c=>c.internal&&!c.lineId&&c.destId===site&&c.status==='accepted'&&!c.vehicleId); return c ? g.assign(c.id, tid) : {ok:false, reason:'no contract'}; }", [site, tid])
        ok("gerçek akış: şantiye malzeme sevkiyatı tıra atandı", r.get("ok"), json.dumps(r))
        depot = await pg.evaluate("__cd.sim.ownedDepots()[0].id")
        stock0 = await pg.evaluate("(d) => __cd.sim.building(d).stock.materials ?? 0", depot)
        await pg.evaluate("if (__cd.ui.paused) __cd.togglePause(); __cd.setSpeed(1)")
        await pg.evaluate("(id)=>__cd.openOperations(id)", depot)
        await pg.wait_for_timeout(600)
        await pg.evaluate("() => { const o=__cd.renderer['operations']; o.focus('docks'); o.zoom(0.8); }")
        if await pg.get_by_role("button", name="Paneli gizle").count(): await pg.get_by_role("button", name="Paneli gizle").first.tap()
        # yükleme başlayana kadar bekle (gerçek yolculuk)
        for _ in range(240):
            if await pg.evaluate("(tid)=>__cd.sim.state.vehicles.find(v=>v.id===tid).state", tid) == 'loading': break
            await pg.wait_for_timeout(200)
        # depo içi: yükleme sürerken kareler (önce/sonra karşılaştırması için ilk kare sabit an: yükleme %35 civarı)
        ops = []
        shot_taken = False
        for k in range(60):
            info = await pg.evaluate(OPS, tid)
            ops.append(info)
            if not shot_taken and info["progress"] is not None and info["progress"] >= 0.3:
                await pg.evaluate("if (!__cd.ui.paused) __cd.togglePause()"); await frames_wait(pg, 3)
                await pg.screenshot(path=str(OUT / "depot_dock.png")); shot_taken = True
                await pg.evaluate("if (__cd.ui.paused) __cd.togglePause()")
            if info["st"] != "loading" and k > 3: break
            await frames_wait(pg, 4)
        await frames_wait(pg, 12); after = await pg.evaluate(OPS, tid)
        stock1 = await pg.evaluate("(d) => __cd.sim.building(d).stock.materials ?? 0", depot)
        if not SHOTS_ONLY:
            loading = [o for o in ops if o["st"] == "loading"]
            ok("depo: rampadaki tır içe aktarılmış Tripo modeli", any(o["truckModel"] == "tripo" for o in loading), json.dumps(loading[:1]))
            ok("depo: yükleme sırasında çatal taşıyıcısı kalkar (birden çok karede)", sum(1 for o in loading if o["lift"] > 0.05) >= 2, json.dumps([o["lift"] for o in loading]))
            fw = [o["forkWheel"] for o in loading if o["forkWheel"] is not None]
            ok("depo: forklift tekerleri kareler arasında döner", len(set(fw)) >= 3, json.dumps(fw[:12]))
            ok("depo: yükleme sırasında rampa kapısı açılır (kareler boyunca)", sum(1 for o in loading if o["doors"] and max(o["doors"]) >= 0.95) >= 2, json.dumps([o["doors"] for o in loading][:8]))
            ok("depo: tır ayrılınca kapı kapanmaya başlar", after["doors"] is not None and max(after["doors"]) < 1, json.dumps(after["doors"]))
            ok("depo: iş bitince forklift paleti gizlenir", ops[-1]["st"] != "loading" and not ops[-1]["load"], json.dumps(ops[-1]))
            ok("depo: gerçek stok yüklemeyle düştü (simülasyon)", stock1 < stock0, f"{stock0} -> {stock1}")
            (OUT / "depot_frames.json").write_text(json.dumps(ops))
        await pg.evaluate("__cd.closeOperations()")
        # şehir: takip kamerası, en yakın yakınlaştırma
        await pg.evaluate("(tid) => { const g=__cd; g.select(null); g.follow(tid); g.renderer.cam.zoomTo(5); }", tid)
        for _ in range(120):
            if await pg.evaluate("(tid)=>__cd.sim.state.vehicles.find(v=>v.id===tid).state", tid) == 'to_delivery': break
            await pg.wait_for_timeout(200)
        await pg.wait_for_timeout(1500)
        city = []
        for k in range(8):
            city.append(await pg.evaluate(CITY, tid)); await frames_wait(pg, 5)
        await pg.evaluate("if (!__cd.ui.paused) __cd.togglePause()"); await frames_wait(pg, 3)
        await pg.screenshot(path=str(OUT / "city_follow.png"))
        p0 = await pg.evaluate(CITY, tid); await frames_wait(pg, 20); p1 = await pg.evaluate(CITY, tid)
        if not SHOTS_ONLY:
            moving = [c for c in city if c["st"] in ("to_delivery", "to_pickup", "returning")]
            ok("şehir: tır içe aktarılmış Tripo modeli", all(c["tripo"] for c in city), json.dumps(city[0]))
            ok("şehir: hareket ederken konum ve teker açısı kareler arasında değişir", len({(c["x"], c["z"]) for c in moving}) >= 3 and len({c["wheel"] for c in moving}) >= 3, json.dumps(city)[:300])
            ok("şehir: duraklatınca konum ve teker açısı sabit", p0["x"] == p1["x"] and p0["z"] == p1["z"] and p0["wheel"] == p1["wheel"], json.dumps([p0, p1]))
            ok("sayfa hatası yok", not errs, "; ".join(errs)[:200])
            (OUT / "city_frames.json").write_text(json.dumps(city))
        await b.close()
    if SHOTS_ONLY:
        print("görüntüler:", OUT); return
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} passed")
    sys.exit(1 if fails else 0)

asyncio.run(main())
