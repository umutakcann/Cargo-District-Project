# Paket 1 kabul senaryosu (masaüstü Chromium + SwiftShader). Gerçek cihaz testi DEĞİLDİR.
#  telefon-dokunma: 844×390 mobil emülasyon, tüm harita ve düğme etkileşimleri dokunmayla
#  masaustu-fare:   1280×720, dokunma yok, tüm etkileşimler fareyle
# Adımlar: yeni oyun → İnşa → iki noktayla yol → komşu arazi → yeni araziye yol → marketi döndürüp yola bağla
# → malzeme taşı → kamyon yeni yoldan gidip boşaltır → market tamamlanır ve talep oluşur → kaydet/yükle → durum korunur.
# Çalıştırma: npm run build:single && python3 tests/e2e/paket1_acceptance.py [ekran_görüntüsü_klasörü]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "screenshots" / "paket1")
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info)

PLAN_JS = """() => {
  const sim = __cd.sim, n = sim.map.size;
  const P = sim.map.parcels.find(x => x.starter);
  let Y = -1; for (let y = P.y0; y <= P.y1; y++) if (sim.map.tiles[y*n+6] === 'road') Y = y;
  // yolun parselin hangi yarısında olduğuna göre komşu parsel aşağıda (+1) veya yukarıda (-1)
  const dir = (Y - P.y0) < 6 ? 1 : -1;
  const Q = sim.map.parcels.find(q => q.gx === P.gx && q.gy === P.gy + dir);
  const edgeP = dir > 0 ? P.y1 : P.y0;      // P'nin Q'ya bakan son satırı
  const edgeQ = dir > 0 ? Q.y0 : Q.y1;      // Q'nun P'ye bakan ilk satırı
  const my = dir > 0 ? Q.y0 + 2 : Q.y1 - 3; // market (2×2) üst satırı
  return { dir, Q: {id: Q.id, cx: (Q.x0+Q.x1+1)/2, cy: (Q.y0+Q.y1+1)/2},
    road1: { a: {x:6, y:Y}, b: {x:6, y:edgeP} }, road2: { a: {x:6, y:edgeQ}, b: {x:6, y:edgeQ + dir*6} },
    market: { x: 7, y: my } };
}"""

class Input:
    def __init__(self, pg, touch): self.pg, self.touch = pg, touch
    async def at(self, x, y):
        if self.touch: await self.pg.touchscreen.tap(x, y)
        else: await self.pg.mouse.click(x, y)
    async def press(self, locator):
        loc = locator.first
        await loc.scroll_into_view_if_needed()
        if self.touch: await loc.tap()
        else: await loc.click()

async def tile_px(pg, x, y):
    return await pg.evaluate("""([x,y]) => { const V=__cd.renderer.cam.camera.position.constructor; return __cd.renderer.project(new V(x+0.5, 0, y+0.5)); }""", [x, y])

async def focus(pg, x, z, zoom=None):
    await pg.evaluate("""([x,z,zm]) => { const c=__cd.renderer.cam; if (zm) { c.zoom = zm; c.zoomGoal = zm; } c.focus(x,z); }""", [x, z, zoom])
    for _ in range(80):
        d = await pg.evaluate("([x,z]) => Math.hypot(__cd.renderer.cam.target.x-x, __cd.renderer.cam.target.z-z)", [x, z])
        if d < 0.02: break
        await pg.wait_for_timeout(150)
    await pg.wait_for_timeout(400)

async def fast(pg, seconds):
    await pg.evaluate("(s) => { for (let i=0;i<Math.round(s/0.1);i++) __cd.sim.step(); }", seconds)
    await pg.wait_for_timeout(250)

async def draw_road(pg, inp, a, b):
    await focus(pg, a["x"] + 0.5, (a["y"] + b["y"]) / 2 + 0.5, 9)
    pa = await tile_px(pg, a["x"], a["y"]); await inp.at(pa["x"], pa["y"]); await pg.wait_for_timeout(300)
    pb = await tile_px(pg, b["x"], b["y"]); await inp.at(pb["x"], pb["y"]); await pg.wait_for_timeout(400)
    plan = await pg.evaluate("__cd.ui.roadPlan && ({ok: __cd.ui.roadPlan.ok, n: __cd.ui.roadPlan.tiles.filter(t=>t.state==='new').length, cost: __cd.ui.roadPlan.cost, r: __cd.ui.roadPlan.reason && __cd.ui.roadPlan.reason.k})")
    return plan

async def scenario(b, name, vp, touch):
    ctx = await b.new_context(viewport=vp, device_scale_factor=2 if touch else 1, is_mobile=touch, has_touch=touch, locale="tr-TR")
    pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    inp = Input(pg, touch)
    await pg.goto(URL); await pg.wait_for_timeout(2500)
    await inp.press(pg.get_by_role("button", name="Yeni Şehir")); await pg.wait_for_timeout(1200)
    if await pg.evaluate("__cd.ui.modal && __cd.ui.modal.kind === 'confirm-new'"):
        await inp.press(pg.locator(".dialog .btn.primary")); await pg.wait_for_timeout(800)
    await pg.evaluate("__cd.skipTutorial()"); await pg.wait_for_timeout(500)
    L = await pg.evaluate(PLAN_JS)
    cash_start = await pg.evaluate("__cd.sim.state.cash")

    # 1) İnşa menüsü: (v1.6) sıradaki Bölüm 1 görevi menüde şerit olarak görünür, Yol sekmesiyle başlar
    await inp.press(pg.locator(".dock button", has_text="İnşa")); await pg.wait_for_timeout(400)
    st = await pg.evaluate("({tab: __cd.ui.buildTab, task: __cd.sim.state.chapter.claimed.length})")
    strip = await pg.locator(".build-menu .tut-strip").inner_text()
    ok(f"{name}: inşa menüsü açılır, görev şeridi görünür ve Yol sekmesi seçilidir", st["tab"] == "roads" and "İlk yolunu yap" in strip, json.dumps(st))
    await pg.screenshot(path=str(OUT / f"{name}-1-insa-menusu.png"))

    # 2) iki noktayla yol
    await inp.press(pg.locator("[data-test=road-local]")); await pg.wait_for_timeout(300)
    plan = await draw_road(pg, inp, L["road1"]["a"], L["road1"]["b"])
    ok(f"{name}: iki nokta seçilince ızgaraya oturan önizleme ve maliyet", plan and plan["ok"] and plan["n"] >= 3 and plan["cost"] > 0, json.dumps(plan))
    await pg.screenshot(path=str(OUT / f"{name}-2-yol-onizleme.png"))
    c0 = await pg.evaluate("__cd.sim.state.cash - (__cd.sim.state.today.byCategory.chapter ?? 0)")
    await inp.press(pg.locator("[data-test=confirm-road]")); await pg.wait_for_timeout(500)
    # (v1.6: görev ödülü ayrı kalemdir ve hariç tutulur)
    c1 = await pg.evaluate("__cd.sim.state.cash - (__cd.sim.state.today.byCategory.chapter ?? 0)")
    ok(f"{name}: onaylanınca yol haritaya işlenir, maliyet yalnızca onayda düşer", c1 == c0 - plan["cost"] and await pg.evaluate("([x,y]) => __cd.sim.map.tiles[y*__cd.sim.map.size+x]==='road'", [L["road1"]["b"]["x"], L["road1"]["b"]["y"]]), f"{c0}->{c1}")
    await fast(pg, 2)
    tut = await pg.evaluate("__cd.sim.state.chapter.claimed")
    ok(f"{name}: görev gerçek eylemle tamamlanır (ilk yol)", "road" in tut, str(tut))

    # 3) komşu arazi
    await inp.press(pg.locator(".build-bar").get_by_role("button", name="Kapat")); await pg.wait_for_timeout(300)
    await inp.press(pg.get_by_role("tab", name="Arazi")); await pg.wait_for_timeout(300)
    await focus(pg, L["Q"]["cx"], L["Q"]["cy"], 16)
    pq = await tile_px(pg, int(L["Q"]["cx"]), int(L["Q"]["cy"]))
    await inp.at(pq["x"], pq["y"]); await pg.wait_for_timeout(500)
    info = await pg.locator(".build-bar.land").inner_text()
    ok(f"{name}: parsel kartı fiyat ve açılma koşullarını gösterir", "Fiyat" in info and "Yol bağlantısı" in info, info.replace("\n", " | ")[:160])
    await pg.screenshot(path=str(OUT / f"{name}-3-arazi.png"))
    await inp.press(pg.locator("[data-test=buy-land]")); await pg.wait_for_timeout(500)
    ok(f"{name}: komşu arazi satın alınır", await pg.evaluate("(id) => __cd.sim.state.land.owned.includes(id)", L["Q"]["id"]))

    # 4) yeni araziye yol (önceki yolun devamı)
    await inp.press(pg.locator(".build-bar").get_by_role("button", name="Kapat")); await pg.wait_for_timeout(300)
    await inp.press(pg.get_by_role("tab", name="Yol")); await pg.wait_for_timeout(200)
    await inp.press(pg.locator("[data-test=road-local]")); await pg.wait_for_timeout(300)
    plan2 = await draw_road(pg, inp, L["road2"]["a"], L["road2"]["b"])
    ok(f"{name}: yeni arazide yol planı geçerli", plan2 and plan2["ok"], json.dumps(plan2))
    await inp.press(pg.locator("[data-test=confirm-road]")); await pg.wait_for_timeout(400)

    # 5) market: döndürüp yola bağla
    await inp.press(pg.locator(".build-bar").get_by_role("button", name="Kapat")); await pg.wait_for_timeout(300)
    await inp.press(pg.get_by_role("tab", name="Konut")); await pg.wait_for_timeout(200)
    await inp.press(pg.locator("[data-test=build-market]")); await pg.wait_for_timeout(300)
    await focus(pg, L["market"]["x"] + 1, L["market"]["y"] + 1, 9)
    first = await pg.evaluate("({ok: __cd.ui.placement.ok, r: __cd.ui.placement.reason && __cd.ui.placement.reason.k})")
    cash_before_place = await pg.evaluate("__cd.sim.state.cash")
    for _ in range(4):
        if await pg.evaluate("__cd.ui.placement.ok"): break
        await inp.press(pg.locator("[data-test=rotate]")); await pg.wait_for_timeout(350)
    pl = await pg.evaluate("({ok: __cd.ui.placement.ok, rot: __cd.ui.placement.rot, ax: __cd.ui.placement.access.x})")
    ok(f"{name}: market ilk yönde geçersiz (neden yazılı), döndürünce yola bağlanır; onaydan önce para kesilmez",
       not first["ok"] and first["r"] == "r.entranceNoRoad" and pl["ok"] and pl["rot"] == 3 and pl["ax"] == 6 and cash_before_place == await pg.evaluate("__cd.sim.state.cash"), json.dumps([first, pl]))
    await pg.screenshot(path=str(OUT / f"{name}-4-market-hayalet.png"))
    await inp.press(pg.locator("[data-test=confirm-place]")); await pg.wait_for_timeout(1500)
    site = await pg.evaluate("(() => { const b=__cd.sim.state.buildings.find(b=>b.kind==='site'); return b && {id:b.id, req:b.construction.required, def: b.construction.def}; })()")
    ok(f"{name}: market şantiyesi kurulur", site and site["def"] == "market", json.dumps(site))

    # 6) malzeme taşı, kamyon yeni yolu kullanır
    edits = await pg.evaluate("__cd.sim.state.roadEdits.map(e=>e.i)")
    used_new_road = False
    unload_seen = False
    for trip in range(6):
        waiting = await pg.evaluate("(id) => __cd.sim.state.contracts.filter(c=>c.internal&&c.destId===id&&!c.vehicleId&&(c.status==='accepted')).length", site["id"])
        idle = await pg.evaluate("__cd.sim.state.vehicles.some(v=>v.state==='idle'&&!v.contractId)")
        if waiting and idle:
            if not await pg.locator(".sheet").get_by_role("button", name="Malzeme taşı").count():
                await pg.evaluate("(id) => __cd.select({type:'building', id})", site["id"]); await pg.wait_for_timeout(300)
            await inp.press(pg.get_by_role("button", name="Malzeme taşı")); await pg.wait_for_timeout(300)
        for _ in range(60):
            await fast(pg, 1)
            hit = await pg.evaluate("""(ed) => { const s=new Set(ed); const n=__cd.sim.map.size; return __cd.sim.state.vehicles.some(v => v.state==='to_delivery' && v.path.slice(v.pathIndex).some(p => s.has(p.y*n+p.x))); }""", edits)
            used_new_road = used_new_road or hit
            if await pg.evaluate("__cd.sim.state.vehicles.some(v=>v.state==='unloading')"):
                if not unload_seen:
                    unload_seen = True
                    await focus(pg, L["market"]["x"] + 1, L["market"]["y"] + 1, 7)
                    await pg.screenshot(path=str(OUT / f"{name}-5-bosaltma.png"))
            phase = await pg.evaluate("(id) => __cd.sim.building(id).construction?.phase ?? 'done'", site["id"])
            if phase != "materials": break
            if await pg.evaluate("(id) => __cd.sim.state.contracts.some(c=>c.internal&&c.destId===id&&!c.vehicleId&&c.status==='accepted')", site["id"]) and await pg.evaluate("__cd.sim.state.vehicles.some(v=>v.state==='idle'&&!v.contractId)"):
                break
        if phase != "materials": break
    delivered = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return b.construction ? b.construction.delivered : -1; }", site["id"])
    ok(f"{name}: kamyon oyuncunun yaptığı yoldan gider ve boşaltır", used_new_road and unload_seen, f"yeni yol={used_new_road} boşaltma={unload_seen}")
    ok(f"{name}: malzeme tam ve fazlası sayılmadı", phase != "materials" and delivered in (-1, site["req"]), f"phase={phase} delivered={delivered}")

    # 7) market tamamlanır, talep oluşur
    await fast(pg, 45)
    # v1.6: oyuncunun marketi dış sipariş almaz; talebi nüfustan gelir ve dağıtım hattıyla beslenir
    m = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return b && {kind:b.kind, demand: 2 + (b.demand||0), external: __cd.sim.state.contracts.filter(c=>c.destId===id && !c.internal).length}; }", site["id"])
    ok(f"{name}: market tamamlanır, talebi var ve dış sipariş almaz", m and m["kind"] == "market" and m["demand"] > 0 and m["external"] == 0, json.dumps(m))
    await pg.evaluate("(id) => __cd.selectAndFocus({type:'building', id})", site["id"]); await pg.wait_for_timeout(1500)
    await pg.screenshot(path=str(OUT / f"{name}-6-market-tamam.png"))

    # 8-9) kaydet ve yeniden yükle: yol, bina, stok, para
    await pg.evaluate("__cd.ui.paused = true; __cd.bump()"); await pg.wait_for_timeout(300)
    snap_js = """JSON.stringify({ cash: Math.round(__cd.sim.state.cash), roads: __cd.sim.state.roadEdits.map(e=>e.i+':'+e.k).sort(),
      land: __cd.sim.state.land.owned.slice().sort(), b: __cd.sim.state.buildings.map(b=>b.id+':'+b.kind+':'+b.x+','+b.y+':'+JSON.stringify(b.stock)).sort(),
      contracts: __cd.sim.state.contracts.filter(c=>c.status==='open'||c.status==='accepted').length })"""
    await pg.evaluate("__cd.saveNow()"); await pg.wait_for_timeout(500)
    s1 = await pg.evaluate(snap_js)
    await pg.reload(); await pg.wait_for_timeout(2500)
    ok(f"{name}: ana menüde 'Devam et' görünür", await pg.get_by_role("button", name="Devam et").is_visible())
    # yüklenen durumu, oyun döngüsü ilerlemeden aynı anda oku (üretim saniyede stok değiştirir)
    s2 = await pg.evaluate("(async () => { await __cd.continueGame(); __cd.ui.paused = true; return " + snap_js + "; })()")
    if s1 != s2:
        import difflib
        a1, a2 = json.loads(s1), json.loads(s2)
        for k in a1:
            if a1[k] != a2[k]: print("  fark", k, str(a1[k])[:300], "\n   ->", str(a2[k])[:300])
    await pg.wait_for_timeout(800)
    ok(f"{name}: kaydet/yükle sonrası yol, arazi, binalar, stok ve para aynı", s1 == s2, "" if s1 == s2 else f"{s1[:200]} / {s2[:200]}")
    rendered = await pg.evaluate("([x,y]) => __cd.sim.map.tiles[y*__cd.sim.map.size+x]==='road'", [L["road2"]["b"]["x"], L["road2"]["b"]["y"]])
    ok(f"{name}: yüklenen haritada oyuncu yolu yerinde", rendered)
    await pg.screenshot(path=str(OUT / f"{name}-7-yukleme-sonrasi.png"))
    ok(f"{name}: sayfa hatası yok", not errs, "; ".join(errs[:3]))
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        await scenario(b, "telefon-dokunma", {"width": 844, "height": 390}, True)
        await scenario(b, "masaustu-fare", {"width": 1280, "height": 720}, False)
        await b.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} geçti")
    sys.exit(1 if failed else 0)

asyncio.run(main())
