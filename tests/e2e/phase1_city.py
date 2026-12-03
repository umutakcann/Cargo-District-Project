# Aşama 1 şehir kurma uçtan uca senaryosu (masaüstü Chromium + SwiftShader, mobil emülasyon).
# Gerçek cihaz testi DEĞİLDİR. Dokunmalar Playwright touchscreen ile ekrana yapılır.
# Çalıştırma: npm run build:single && python3 tests/e2e/phase1_city.py [ekran_görüntüsü_klasörü]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "screenshots" / "phase1")
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info)

LAYOUT_JS = """() => {
  const sim = __cd.sim, n = sim.map.size;
  const p = sim.map.parcels.find(x => x.starter);
  let Y = -1; for (let y = p.y0; y <= p.y1; y++) if (sim.map.tiles[y*n+6] === 'road') Y = y;
  const dir = Y + 6 <= p.y1 ? 1 : -1;
  const hy = Y + dir*3 - (dir < 0 ? 1 : 0);
  return { a: {x:6, y:Y}, b: {x:6, y:Y+dir*6}, house: {x:7, y: Math.min(hy, hy+dir)} };
}"""

async def tile_px(pg, x, y):
    return await pg.evaluate("""([x,y]) => { const V=__cd.renderer.cam.camera.position.constructor; return __cd.renderer.project(new V(x+0.5, 0, y+0.5)); }""", [x, y])

async def focus(pg, x, z, zoom=None):
    await pg.evaluate("""([x,z,zm]) => { const c=__cd.renderer.cam; if (zm) { c.zoom = zm; c.zoomGoal = zm; } c.focus(x,z); }""", [x, z, zoom])
    # kamera yumuşak geçişle gelir (SwiftShader'da kare hızı düşük): hedefe varana kadar bekle
    for _ in range(60):
        d = await pg.evaluate("([x,z]) => Math.hypot(__cd.renderer.cam.target.x-x, __cd.renderer.cam.target.z-z)", [x, z])
        if d < 0.02: break
        await pg.wait_for_timeout(150)
    await pg.wait_for_timeout(400)

async def fast(pg, seconds):
    # simülasyonu ileri sar (yalnızca test): sim.step SIM_DT=0.1
    await pg.evaluate("(s) => { for (let i=0;i<Math.round(s/0.1);i++) __cd.sim.step(); }", seconds)
    await pg.wait_for_timeout(400)

async def scenario(b, name, vp, mobile):
    ctx = await b.new_context(viewport=vp, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=True, locale="tr-TR")
    pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(2500)
    await pg.evaluate("__cd.newGame()"); await pg.wait_for_timeout(500)
    await pg.evaluate("__cd.skipTutorial()"); await pg.wait_for_timeout(600)
    L = await pg.evaluate(LAYOUT_JS)
    tap = pg.touchscreen.tap

    # --- yol çizimi (dokunarak) ---
    await pg.locator(".dock button", has_text="İnşa").first.click(); await pg.wait_for_timeout(300)
    await pg.get_by_role("tab", name="Yol").click()
    await pg.locator("[data-test=road-local]").click(); await pg.wait_for_timeout(300)
    await focus(pg, 6.5, (L["a"]["y"] + L["b"]["y"]) / 2 + 0.5, 9)
    pa = await tile_px(pg, L["a"]["x"], L["a"]["y"]); await tap(pa["x"], pa["y"]); await pg.wait_for_timeout(250)
    pb = await tile_px(pg, L["b"]["x"], L["b"]["y"]); await tap(pb["x"], pb["y"]); await pg.wait_for_timeout(400)
    plan = await pg.evaluate("__cd.ui.roadPlan && ({ok: __cd.ui.roadPlan.ok, n: __cd.ui.roadPlan.tiles.filter(t=>t.state==='new').length, cost: __cd.ui.roadPlan.cost})")
    ok(f"{name}: dokunarak yol planı (A→B) oluşur", plan and plan["ok"] and plan["n"] >= 5, json.dumps(plan))
    await pg.screenshot(path=str(OUT / f"{name}-1-yol-plani.png"))
    # bölüm görevi ödülü (ilk yol) aynı anda gelebilir: karşılaştırma ödül hariç yapılır
    cash0 = await pg.evaluate("__cd.sim.state.cash - (__cd.sim.state.today.byCategory.chapter ?? 0)")
    await pg.locator("[data-test=confirm-road]").click(); await pg.wait_for_timeout(500)
    roadOk = await pg.evaluate("([x,y]) => __cd.sim.map.tiles[y*__cd.sim.map.size+x] === 'road'", [L["b"]["x"], L["b"]["y"]])
    ok(f"{name}: onaylanan yol haritaya işlenir, ücret düşer", roadOk and (await pg.evaluate("__cd.sim.state.cash - (__cd.sim.state.today.byCategory.chapter ?? 0)")) < cash0)

    # --- konut yerleştirme: nişangâh + döndürme ---
    await pg.locator("[data-test=confirm-road]").wait_for(state="visible")
    await pg.get_by_role("button", name="Kapat").first.click(); await pg.wait_for_timeout(200)
    await pg.get_by_role("tab", name="Konut").click()
    await pg.locator("[data-test=build-house]").click(); await pg.wait_for_timeout(300)
    await focus(pg, L["house"]["x"] + 1, L["house"]["y"] + 1, 9)
    st = await pg.evaluate("__cd.ui.placement && ({ok: __cd.ui.placement.ok, r: __cd.ui.placement.reason && __cd.ui.placement.reason.k, x: __cd.ui.placement.x, y: __cd.ui.placement.y, rot: __cd.ui.placement.rot})")
    ok(f"{name}: hayalet varsayılan yönde geçersiz (giriş yola bakmıyor)", st and not st["ok"], json.dumps(st))
    await pg.screenshot(path=str(OUT / f"{name}-2-hayalet-gecersiz.png"))
    rots = []
    for i in range(4):
        await pg.locator("[data-test=rotate]").click(); await pg.wait_for_timeout(350)
        s = await pg.evaluate("({ok: __cd.ui.placement.ok, rot: __cd.ui.placement.rot, ax: __cd.ui.placement.access.x, ay: __cd.ui.placement.access.y})")
        rots.append(s)
        if s["ok"]: break
    ok(f"{name}: döndürünce giriş yer değiştirir ve batıya (yola) bakınca geçerli olur", rots[-1]["ok"] and rots[-1]["rot"] == 3 and len({(r['ax'], r['ay']) for r in rots}) == len(rots), json.dumps(rots))
    await pg.screenshot(path=str(OUT / f"{name}-3-hayalet-gecerli.png"))
    await pg.locator("[data-test=confirm-place]").click(); await pg.wait_for_timeout(600)
    site = await pg.evaluate("(() => { const b=__cd.sim.state.buildings.find(b=>b.kind==='site'); return b && {id:b.id, del:b.construction.delivered, req:b.construction.required}; })()")
    ok(f"{name}: onayla → şantiye kurulur, malzeme 0", site and site["del"] == 0, json.dumps(site))
    await pg.wait_for_timeout(1300)  # planSupply 1 sn'de bir
    await pg.screenshot(path=str(OUT / f"{name}-4-santiye.png"))

    # --- malzeme taşıma: bilgi kartındaki düğme ---
    btn = pg.locator(".sheet").get_by_role("button", name="Malzeme taşı").first
    await btn.click(); await pg.wait_for_timeout(500)
    assigned = await pg.evaluate("(id) => __cd.sim.state.contracts.filter(c=>c.internal && c.destId===id && c.vehicleId).length", site["id"])
    ok(f"{name}: 'Malzeme taşı' boşta aracı iç sevkiyata atar", assigned >= 1, str(assigned))
    money_before = await pg.evaluate("__cd.sim.state.cash")
    # boşaltma anına kadar ilerlet, efekt görüntüsü
    for _ in range(80):
        await fast(pg, 1.5)
        d = await pg.evaluate("(id) => __cd.sim.building(id).construction?.delivered ?? -1", site["id"])
        unloading = await pg.evaluate("__cd.sim.state.vehicles.some(v=>v.state==='unloading')")
        if unloading or d > 0: break
    await focus(pg, L["house"]["x"] + 1, L["house"]["y"] + 1, 7)
    await pg.wait_for_timeout(300)
    await pg.screenshot(path=str(OUT / f"{name}-5-bosaltma.png"))
    for _ in range(60):
        await fast(pg, 2)
        d = await pg.evaluate("(id) => __cd.sim.building(id)?.construction?.phase ?? 'done'", site["id"])
        if d != 'materials': break
    ok(f"{name}: malzeme tamamlanınca temel aşamasına geçer", d in ("foundation", "frame", "done"), d)
    await fast(pg, 12)
    await pg.wait_for_timeout(300)
    await pg.screenshot(path=str(OUT / f"{name}-6-iskelet.png"))
    await fast(pg, 30)
    done = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return b && {kind:b.kind, res:b.residents, con: !!b.construction}; }", site["id"])
    ok(f"{name}: inşaat konuta dönüşür (tek sefer)", done and done["kind"] == "house" and not done["con"] and done["res"] > 0, json.dumps(done))
    net_internal = await pg.evaluate("__cd.sim.state.contracts.filter(c=>c.internal).reduce((a,c)=>a+(c.actualRevenue||0),0)")
    ok(f"{name}: iç sevkiyat gelir üretmez", net_internal == 0, str(net_internal))
    await pg.wait_for_timeout(500)
    await pg.screenshot(path=str(OUT / f"{name}-7-konut.png"))

    # --- arazi ---
    await pg.evaluate("__cd.select(null)")
    await pg.locator(".dock button", has_text="İnşa").first.click(); await pg.wait_for_timeout(300)
    await pg.get_by_role("tab", name="Arazi").click(); await pg.wait_for_timeout(300)
    await pg.evaluate("__cd.sim.state.cash += 5000")
    target = await pg.evaluate("(() => { const sim=__cd.sim; const own=sim.map.parcels.find(p=>p.starter); const q=sim.map.parcels.find(p=>!p.starter && Math.abs(p.gx-own.gx)+Math.abs(p.gy-own.gy)===1 && sim.level>=p.unlockLevel); return q && {x:(q.x0+q.x1)/2, y:(q.y0+q.y1)/2, id:q.id}; })()")
    await focus(pg, target["x"], target["y"], 20)
    pt = await tile_px(pg, int(target["x"]), int(target["y"]))
    await tap(pt["x"], pt["y"]); await pg.wait_for_timeout(500)
    sel = await pg.evaluate("__cd.ui.tool && __cd.ui.tool.selected")
    ok(f"{name}: parsele dokununca bilgi (fiyat, alan, yol, uygunluk) görünür", sel == target["id"] and await pg.locator(".build-bar.land").is_visible(), str(sel))
    await pg.screenshot(path=str(OUT / f"{name}-8-arazi.png"))
    await pg.locator("[data-test=buy-land]").click(); await pg.wait_for_timeout(400)
    ok(f"{name}: parsel satın alınır", await pg.evaluate("(id) => __cd.sim.state.land.owned.includes(id)", target["id"]))

    # --- kaydet / yeniden yükle: yeni inşaat ortasında ---
    await pg.evaluate("__cd.setMode('select')")
    await pg.evaluate("(() => { const p = __cd.ui; })()")
    placed = await pg.evaluate("""(L) => { const city = window.__cd; const r = city.sim;
        return null; }""", L)
    await pg.evaluate("__cd.saveNow()"); await pg.wait_for_timeout(400)
    snap = await pg.evaluate("JSON.stringify({b: __cd.sim.state.buildings.length, land: __cd.sim.state.land.owned, roads: __cd.sim.state.roadEdits.length})")
    await pg.reload(); await pg.wait_for_timeout(2500)
    await pg.evaluate("__cd.continueGame()"); await pg.wait_for_timeout(800)
    snap2 = await pg.evaluate("JSON.stringify({b: __cd.sim.state.buildings.length, land: __cd.sim.state.land.owned, roads: __cd.sim.state.roadEdits.length})")
    ok(f"{name}: kayıttan dönünce yollar, binalar ve arazi korunur", snap == snap2, f"{snap} / {snap2}")
    ok(f"{name}: sayfa hatası yok", not errs, "; ".join(errs[:3]))
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        await scenario(b, "telefon-yatay", {"width": 844, "height": 390}, True)
        await scenario(b, "masaustu", {"width": 1280, "height": 720}, False)
        await b.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} geçti")
    sys.exit(1 if failed else 0)

asyncio.run(main())
