# v2.0 yaşayan şantiye ve mahalle yayaları — uçtan uca (Chromium + SwiftShader, GERÇEK CİHAZ TESTİ DEĞİLDİR).
# KURULUM KISAYOLLARI (açıkça işaretli): para/seviye verilir, Bölüm 1 tamamlanmış sayılır, köprü ve kurulum binaları
# anında biter (__finish), depo stoğu tazelenir. Ölçülen şantiyeler (konut + okul) KISAYOLSUZ: malzeme gerçek araçla
# taşınır; görsel işçi/vinç durumu simülasyondan okunur. Animasyon kontrolü birden çok karede yapılır (tek kare değil).
# Çalıştırma: npm run build:single && python3 tests/e2e/v20_life.py [klasör] [--video]
import asyncio, sys, json, pathlib, math
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
args = [a for a in sys.argv[1:] if not a.startswith("--")]
OUT = pathlib.Path(args[0] if args else ROOT / "screenshots" / "v20_life")
OUT.mkdir(parents=True, exist_ok=True)
VIDEO = "--video" in sys.argv
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

SRC = (ROOT / "tests/e2e/compare_shots.py").read_text()
SETUP = SRC.split('SETUP = """')[1].split('"""')[0]
PLACE = (ROOT / "tests/e2e/v20_actions.py").read_text().split('PLACE = """')[1].split('"""')[0]
STOCK = """([sec]) => { const g=__cd, sim=g.sim, d=sim.ownedDepots()[0];
  for (let i=0;i<Math.round(sec/0.1);i++) { sim.step(); if ((d.stock.processed_food ?? 0) < 60) d.stock.processed_food = 160; if ((d.stock.materials ?? 0) < 60) d.stock.materials = 120;
    for (const m of sim.state.buildings) if (m.kind==='market' && m.builtBy) m.stock.processed_food = Math.max(m.stock.processed_food ?? 0, 30); }
  g.bump(); }"""

RUN_ON = "() => { const g=__cd; g.ui.cards = []; g.ui.modal = null; if (g.ui.overlay !== 'none') g.ui.overlay = 'none'; if (g.ui.paused) g.togglePause(); g.bump(); return g.simRunning; }"

async def wait_frames(pg, n, cap_ms=60000):
    """n kare çizilene kadar bekle (yazılım GPU'sunda kareler yavaş: duvar saati yerine kare sayısı)."""
    f0 = await pg.evaluate("__cd.renderer.frameNo")
    waited = 0
    while waited < cap_ms:
        await pg.wait_for_timeout(200); waited += 200
        if await pg.evaluate("__cd.renderer.frameNo") - f0 >= n: return waited
    return waited

async def cam(pg, x, z, zoom):
    await pg.evaluate("""([x,z,zm]) => { const c=__cd.renderer.cam; c.zoom=zm; c.zoomGoal=zm; c.target.set(x,0,z); c.targetGoal.set(x,0,z); c.resize(); }""", [x, z, zoom])

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        opts = dict(viewport={"width": 844, "height": 390}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")
        if VIDEO: opts["record_video_dir"] = str(OUT / "video"); opts["record_video_size"] = {"width": 844, "height": 390}
        ctx = await b.new_context(**opts)
        pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.set_default_timeout(120000)
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.evaluate("__cd.updateSettings({quality: 'medium', weather: false})")
        await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP)
        await pg.evaluate("""() => { const g=__cd, s=g.sim; g.startBridgeProject(); const br=s.state.buildings.find(b=>b.construction&&b.construction.def==='bridge'); if (br) __finish(br.id); g.select(null); for (let i=0;i<40;i++) s.step(); }""")
        ids = {}
        for k, f in [("h1", "buildHouse"), ("m", "buildMarket"), ("h2", "buildHouse"), ("park", "buildPark"), ("h3", "buildHouse")]:
            ids[k] = await pg.evaluate(PLACE, f)
        ok("kurulum binaları", all(ids.values()), json.dumps(ids))
        await pg.evaluate(STOCK, [30])
        # ---- ölçülen şantiyeler: KISAYOLSUZ (__finish yok)
        site = await pg.evaluate("""async () => { const g=__cd; g.chapterFocus({id:'x', chapter:'ch1', reward:{money:0,xp:0}, focus:'buildSchool'});
          await new Promise(r=>setTimeout(r,400)); for (let k=0;k<4 && !(g.ui.placement&&g.ui.placement.ok);k++) g.rotateGhost();
          if (!(g.ui.placement&&g.ui.placement.ok)) { const t=g.renderer.cam.targetGoal;
            outer: for (let r=0;r<=3;r++) for (let dy=-r;dy<=r;dy++) for (let dx=-r;dx<=r;dx++) for (let k=0;k<4;k++) { g['buildTileChanged']({x:Math.floor(t.x)+dx,y:Math.floor(t.z)+dy}); if (g.ui.placement&&g.ui.placement.ok) break outer; g.rotateGhost(); } }
          if (!g.ui.placement || !g.ui.placement.ok) return null; g.confirmBuild(); const id=g.ui.selection&&g.ui.selection.id; g.select(null); g.setMode('select'); return id; }""")
        ok("okul şantiyesi açıldı (büyük yapı)", bool(site), str(site))
        # malzeme bekleniyor: araç atanmadan
        await pg.evaluate("__cd.renderer.crew && (__cd.renderer['crewTimer'] = 0)")
        await pg.wait_for_timeout(1500)
        sb = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {x:b.x+b.w/2, z:b.y+b.h/2}; }", site)
        await cam(pg, sb["x"], sb["z"], 4.2)
        # oyun akarken bekleme durumu: araç yok → işçiler bekler, vinç/mikser dönmez, ses yok
        ok("oyun akıyor", await pg.evaluate(RUN_ON))
        for _ in range(8): await pg.wait_for_timeout(800)
        w1 = await pg.evaluate("(id) => ({w: __cd.renderer.crew.workersAt(id), act: __cd.renderer['siteInfos']().find(s=>s.id===id)?.activity, gear: __cd.renderer.crew.gearOf(id)})", site)
        ok("malzeme beklenirken işçiler sahada bekler", w1["act"] == "waiting" and len(w1["w"]) >= 2 and all(s in ("idle", "arrive") for s in w1["w"]), json.dumps(w1))
        await pg.screenshot(path=str(OUT / "01-santiye-bekliyor.png"))
        # gerçek teslimat: oyuncu araç atar (Malzeme taşı)
        await pg.evaluate("(id) => { const g=__cd; g.select({type:'building', id}); }", site); await pg.wait_for_timeout(400)
        hauled = await pg.evaluate("(id) => { const g=__cd; const r = g.runAction(id, 'haul'); return __cd.sim.state.contracts.some(c => c.destId===id && c.vehicleId); }", site)
        await pg.evaluate("__cd.select(null)")
        for _ in range(60):
            await pg.evaluate(STOCK, [1])
            st = await pg.evaluate("(id) => __cd.sim.building(id)?.construction?.delivered || 0", site)
            if st > 0: break
        await pg.evaluate("__cd.renderer['crewTimer'] = 0"); await pg.wait_for_timeout(1200)
        g0 = await pg.evaluate("(id) => ({act: __cd.renderer['siteInfos']().find(s=>s.id===id), gear: __cd.renderer.crew.gearOf(id), w: __cd.renderer.crew.workersAt(id)})", site)
        ok("araç atanınca şantiye 'çalışıyor' (simülasyondan)", hauled and g0["act"] and g0["act"]["activity"] == "working", json.dumps({k: g0[k] for k in ("gear", "w")}))
        # birden çok karede: vinç döner, işçiler hareket eder (konum farkı)
        pos0 = await pg.evaluate("() => __cd.renderer.crew['workers'].map(w => [w.x, w.z, w.st])")
        jib0 = (g0["gear"] or {}).get("jibRot", 0)
        frames = []
        for k in range(5):
            await pg.wait_for_timeout(900)
            await pg.screenshot(path=str(OUT / f"02-santiye-calisiyor-{k}.png"))
            frames.append(await pg.evaluate("(id) => ({jib: __cd.renderer.crew.gearOf(id)?.jibRot, st: __cd.renderer.crew.workersAt(id)})", site))
        pos1 = await pg.evaluate("() => __cd.renderer.crew['workers'].map(w => [w.x, w.z, w.st])")
        moved = sum(1 for a, c in zip(pos0, pos1) if math.hypot(a[0] - c[0], a[1] - c[1]) > 0.02)
        g1 = await pg.evaluate("(id) => __cd.renderer.crew.gearOf(id)", site)
        ok("büyük yapıda kule vinç var ve çalışırken döner", g1 and g1["crane"] and abs(g1["jibRot"] - jib0) > 0.05, json.dumps([jib0, g1]))
        states = set(s for f in frames for s in (f["st"] or []))
        ok("işçiler taşıma/çalışma döngüsünde hareket eder (5 karede)", moved >= 1 and len(states & {"work", "carry", "toPallet", "arrive"}) >= 2, json.dumps({"moved": moved, "states": sorted(states)}))
        # yollar: işçiler site sınırları içinde (giriş önü hariç)
        inside = await pg.evaluate("""(id) => { const b=__cd.sim.building(id); return __cd.renderer.crew['workers'].filter(w=>w.site===id && w.st!=='leave' && w.st!=='arrive').every(w => Math.abs(w.x) <= 1.6 && Math.abs(w.z) <= 1.6); }""", site)
        ok("işçiler şantiye alanında kalır", inside)
        # duraklatma: vinç ve işçiler donar
        await pg.evaluate("() => { const g=__cd; if (!g.ui.paused) g.togglePause(); }")
        a = await pg.evaluate("(id) => [__cd.renderer.crew.gearOf(id)?.jibRot, JSON.stringify(__cd.renderer.crew['workers'].map(w=>[w.x.toFixed(3), w.z.toFixed(3)]))]", site)
        await pg.wait_for_timeout(1800)
        c = await pg.evaluate("(id) => [__cd.renderer.crew.gearOf(id)?.jibRot, JSON.stringify(__cd.renderer.crew['workers'].map(w=>[w.x.toFixed(3), w.z.toFixed(3)]))]", site)
        ok("duraklatmada vinç ve işçiler donar", a == c, json.dumps([a[0], c[0]]))
        await pg.evaluate("__cd.follow && __cd.follow(null)"); await cam(pg, sb["x"], sb["z"], 4.2)
        loud = await pg.evaluate("(id) => [__cd['constructionLoudness'](), __cd.renderer['siteInfos']().find(s=>s.id===id)?.activity]", site)
        ok("inşaat sesi yalnızca çalışılırken ve yakında > 0", (loud[0] > 0) == (loud[1] == "working"), str(loud))
        await cam(pg, sb["x"] + 30, sb["z"] + 30, 4.2); await pg.wait_for_timeout(300)
        far = await pg.evaluate("__cd['constructionLoudness']()")
        ok("uzakta inşaat sesi 0", far == 0, str(far))
        await cam(pg, sb["x"], sb["z"], 4.2)
        # azaltılmış hareket: işçiler çalışma noktasında sabit, vinç dönmez
        await pg.evaluate("__cd.updateSettings({reducedMotion: true})"); await pg.wait_for_timeout(800)
        await pg.evaluate(RUN_ON)
        await pg.wait_for_timeout(1500)
        r0 = await pg.evaluate("(id) => [__cd.renderer.crew.gearOf(id)?.jibRot, JSON.stringify(__cd.renderer.crew['workers'].filter(w=>w.site===id).map(w=>[w.x.toFixed(3), w.z.toFixed(3), w.st]))]", site)
        await pg.wait_for_timeout(1500)
        r1 = await pg.evaluate("(id) => [__cd.renderer.crew.gearOf(id)?.jibRot, JSON.stringify(__cd.renderer.crew['workers'].filter(w=>w.site===id).map(w=>[w.x.toFixed(3), w.z.toFixed(3), w.st]))]", site)
        ok("azaltılmış harekette vinç ve işçiler sabit", r0 == r1, json.dumps([r0, r1])[:240])
        await pg.screenshot(path=str(OUT / "03-santiye-azaltilmis-hareket.png"))
        await pg.evaluate("__cd.updateSettings({reducedMotion: false})"); await pg.wait_for_timeout(800)
        # tamamlanınca işçiler ayrılır: kalan teslimatlar gerçek, iş süresi simülasyonla
        for _ in range(80):
            await pg.evaluate("(id) => { const g=__cd; if (g.quickDeliveryCheck && g.quickDeliveryCheck(id).ok) g.quickDelivery(id); }", site)
            await pg.evaluate(STOCK, [3])
            if await pg.evaluate("(id) => { const b=__cd.sim.building(id); return !!b && b.kind !== 'site'; }", site): break
        done = await pg.evaluate("(id) => __cd.sim.building(id)?.kind", site)
        ok("okul gerçek teslimatla tamamlandı", done == "school", str(done))
        ok("oyun akıyor (tamamlanma kartı kapatıldı)", await pg.evaluate(RUN_ON))
        await pg.evaluate("__cd.renderer['crewTimer'] = 0"); await wait_frames(pg, 3)
        lv = await pg.evaluate("(id) => __cd.renderer.crew.workersAt(id)", site)
        ok("bitince işçiler girişten ayrılıyor", all(s == "leave" for s in lv), str(lv) + json.dumps(await pg.evaluate("({run: __cd.simRunning, rate: __cd.renderer.ambientRate, known: [...__cd.renderer.crew['known'].keys()], infos: __cd.renderer['siteInfos']().map(s=>s.id)})")))
        for _ in range(20):
            await wait_frames(pg, 20)
            if not await pg.evaluate("(id) => __cd.renderer.crew.workersAt(id).length", site): break
        ok("işçiler sahadan çıktı", await pg.evaluate("(id) => __cd.renderer.crew.workersAt(id).length === 0", site))

        # ---- mahalle yayaları
        await pg.evaluate(RUN_ON)
        hb = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {x:b.x+b.w/2, z:b.y+b.h/2}; }", ids["h2"])
        await cam(pg, hb["x"], hb["z"], 6)
        for _ in range(12):
            await wait_frames(pg, 30); await pg.evaluate(RUN_ON)
        ts = await pg.evaluate("__cd.renderer['ambient'].tripStats")
        pop = await pg.evaluate("__cd.sim.state.buildings.filter(b=>b.kind==='house'&&b.builtBy).reduce((a,b)=>a+(b.residents||0),0)")
        ok("mahalle yayası sayısı nüfusa göre (üst sınırlı)", abs(ts["want"] - min(14, round(pop / 5))) <= 1 and ts["active"] >= 1, json.dumps({"stats": ts, "pop": pop}))
        bad = await pg.evaluate("__cd.renderer['ambient'].tripPointsOnRoads()")
        ok("yaya güzergâhları yalnızca kaldırım/yol/kapı üzerinde (su/duvar yok)", bad == 0, str(bad))
        await pg.screenshot(path=str(OUT / "04-yayalar-yakin.png"))
        # birden çok kare: yürüyenler ilerler
        p0 = await pg.evaluate("__cd.renderer['ambient']['trips'].filter(t=>t.visible).map(t=>[t.slot,t.x,t.z])")
        # 2.8: duvar saati yerine kare sayısıyla bekle (AGENTS.md kuralı; yük altındaki yazılım GPU'sunda 2 sn birkaç kare olabilir)
        await wait_frames(pg, 45)
        p1 = await pg.evaluate("__cd.renderer['ambient']['trips'].filter(t=>t.visible).map(t=>[t.slot,t.x,t.z])")
        d1 = {s: (x, z) for s, x, z in p1}
        mv = sum(1 for s, x, z in p0 if s in d1 and math.hypot(d1[s][0] - x, d1[s][1] - z) > 0.05)
        ok("mahalle yayaları yürür (2 sn arayla)", mv >= 1, json.dumps({"p0": len(p0), "moved": mv}))
        # yakınlık: kademeli seyrelme (eşikte hepsi birden kaybolmaz)
        vis = []
        for z in [8, 12, 15, 18, 22, 26, 31]:
            await cam(pg, hb["x"], hb["z"], z); await pg.wait_for_timeout(700)
            vis.append(await pg.evaluate("__cd.renderer['ambient'].visiblePeds"))
        mono = all(vis[i] >= vis[i + 1] for i in range(len(vis) - 1))
        ok("uzaklaştıkça yayalar kademeli azalır (eşikte hepsi birden kaybolmaz)", mono and vis[3] > 0 and vis[-1] < vis[0] and len(set(vis)) >= 3, str(vis))
        # yol değişince rota güncellenir: yeni yol parçası sonrası yolcuların noktaları hâlâ yolda
        await cam(pg, hb["x"], hb["z"], 6)
        # yaya dokunma bilgisi (yalnızca atmosfer/mahalle: kişisel ihtiyaç yok)
        info = await pg.evaluate("() => { const a=__cd.renderer['ambient']; const t=a['trips'].find(t=>t.visible); return t ? a.pedInfo(t.slot) : null; }")
        ok("yaya bilgisi yalnızca yön/mahalle içerir", info is None or set(info.keys()) <= {"kind", "home", "dest", "destKind", "going"}, json.dumps(info))
        await pg.screenshot(path=str(OUT / "05-yayalar-orta.png"))
        ok("sayfa hatası yok", not errs, "; ".join(errs[:2]))
        await ctx.close()
        await b.close()
    passed = sum(1 for r in results if r[1])
    print(f"\n{passed}/{len(results)} geçti")
    sys.exit(0 if passed == len(results) else 1)

asyncio.run(main())
