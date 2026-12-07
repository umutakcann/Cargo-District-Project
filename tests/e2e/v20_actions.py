# v2.0 bina işlem menüsü, taşıma/döndürme/kaldırma ve oyuncu onaylı yükseltme — uçtan uca (Chromium + SwiftShader,
# telefon yatay 844×390 ve tablet 1180×820 emülasyonu; GERÇEK CİHAZ TESTİ DEĞİLDİR).
# KURULUM KISAYOLLARI (açıkça işaretli): para/seviye verilir, Bölüm 1 tamamlanmış sayılır, köprü ve yeni binaların
# inşaatı anında biter (__finish), depo stoğu tazelenir. Yükseltme malzemesi GERÇEK araçla taşınır (kısayol yok);
# yalnızca ilk kontrolde süre kısaltmak için simülasyon hızlı adımlanır.
# Çalıştırma: npm run build:single && python3 tests/e2e/v20_actions.py [klasör]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else ROOT / "screenshots" / "v20_actions")
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

SETUP = (ROOT / "tests/e2e/compare_shots.py").read_text().split('SETUP = """')[1].split('"""')[0]

PLACE = """async (focus) => { const g=__cd; g.chapterFocus({id:'x', chapter:'ch1', reward:{money:0,xp:0}, focus});
  await new Promise(r=>setTimeout(r,400));
  for (let k=0;k<4 && !(g.ui.placement&&g.ui.placement.ok);k++) g.rotateGhost();
  if (!(g.ui.placement&&g.ui.placement.ok)) { const t=g.renderer.cam.targetGoal;
    outer: for (let r=0;r<=3;r++) for (let dy=-r;dy<=r;dy++) for (let dx=-r;dx<=r;dx++) for (let k=0;k<4;k++) { g['buildTileChanged']({x:Math.floor(t.x)+dx,y:Math.floor(t.z)+dy}); if (g.ui.placement&&g.ui.placement.ok) break outer; g.rotateGhost(); } }
  if (!g.ui.placement || !g.ui.placement.ok) return null;
  g.confirmBuild(); const id=g.ui.selection&&g.ui.selection.id; if (id) __finish(id); g.select(null); g.setMode('select'); return id; }"""

STEP = """([sec]) => { const g=__cd, sim=g.sim, d=sim.ownedDepots()[0];
  for (let i=0;i<Math.round(sec/0.1);i++) { sim.step(); if ((d.stock.processed_food ?? 0) < 60) d.stock.processed_food = 160; if ((d.stock.materials ?? 0) < 60) d.stock.materials = 120;
    for (const m of sim.state.buildings) if (m.kind==='market' && m.builtBy) { m.stock.processed_food = Math.max(m.stock.processed_food ?? 0, 30); } }
  g.bump(); }"""

REACH = """(sel) => { const out = []; for (const b of document.querySelectorAll(sel)) { const r=b.getBoundingClientRect(); if (!r.width) continue;
  const top=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
  out.push({t:(b.getAttribute('data-test')||'').slice(0,20), inView: r.top>=0 && r.left>=0 && r.bottom<=innerHeight+0.5 && r.right<=innerWidth+0.5, onTop: b===top||b.contains(top), h: Math.round(r.height), w: Math.round(r.width)}); } return out; }"""

async def poll(pg, expr, arg=None, ms=4000):
    """Koşul gerçekleşene kadar bekler (yavaş yazılım GPU'sunda kare gecikmesi için)."""
    for _ in range(ms // 200):
        v = await pg.evaluate(expr, arg)
        if v: return v
        await pg.wait_for_timeout(200)
    return await pg.evaluate(expr, arg)

async def settle(pg, sel):
    """Konum iki ölçümde aynı olana kadar bekle (zorla dokunmada eski konuma basmamak için)."""
    seq = []
    for _ in range(40):
        seq.append(await pg.evaluate("(s) => JSON.stringify(document.querySelector(s)?.getBoundingClientRect())", sel))
        if len(seq) >= 3 and seq[-1] == seq[-2] == seq[-3]: return
        await pg.wait_for_timeout(1000)

async def more(pg):
    """UI-2 (3.35.0): Taşı / Döndür / Kaldır bağlamsal kartın "Diğer" menüsünde."""
    if not await pg.evaluate("!!document.querySelector('[data-test=sel-more]')"):
        await pg.locator("[data-test=act-more]").tap(); await pg.wait_for_timeout(300)


async def run(p, w, h, label):
    b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")
    pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.set_default_timeout(60000)
    await pg.goto(URL); await pg.wait_for_timeout(2500)
    await pg.evaluate("__cd.updateSettings({quality: 'medium', weather: false})")
    await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(1500)
    await pg.evaluate(SETUP)
    await pg.evaluate("""() => { const g=__cd, s=g.sim; g.startBridgeProject(); const br=s.state.buildings.find(b=>b.construction&&b.construction.def==='bridge'); if (br) __finish(br.id); g.select(null); for (let i=0;i<40;i++) s.step(); }""")
    ids = {}
    for k, f in [("h1", "buildHouse"), ("m", "buildMarket"), ("h2", "buildHouse"), ("park", "buildPark"), ("school", "buildSchool")]:
        ids[k] = await pg.evaluate(PLACE, f)
    ok(f"{label}: kurulum binaları yerleşti", all(ids.values()), json.dumps(ids))
    await pg.evaluate(STEP, [10])
    # etkileşim kontrolleri sırasında oyun duraklatılır (süre testleri STEP ile ilerletir)
    await pg.evaluate("if (!__cd.ui.paused) __cd.togglePause()")

    # ---- 1) seçim: işlem menüsü, turkuaz çerçeve, menü ekranda ve dokunulabilir; bilgi kartı kapalı
    await pg.evaluate("(id) => { const g=__cd, b=g.sim.building(id); g.renderer.cam.focus(b.x+b.w/2, b.y+b.h/2); g.select({type:'building', id}); }", ids["h1"])
    await pg.wait_for_timeout(900)
    acts = await pg.evaluate("[...document.querySelectorAll('[data-test=action-menu] .am-row [data-test^=act-]')].map(e=>e.getAttribute('data-test'))")
    ok(f"{label}: UI-2 kartında birincil işlemler (yükselt, bilgi)", acts == ["act-upgrade", "act-info"], str(acts))
    await more(pg)
    acts2 = await pg.evaluate("[...document.querySelectorAll('[data-test=sel-more] [data-test^=act-]')].map(e=>e.getAttribute('data-test'))")
    ok(f"{label}: 'Diğer' menüsünde taşı, döndür, kaldır", acts2 == ["act-move", "act-rotate", "act-remove"], str(acts2))
    rs = await pg.evaluate(REACH, "[data-test=action-menu] [data-test^=act-]")
    ok(f"{label}: menü düğmeleri ekranda, üstte ve en az 44px", rs and all(r["inView"] and r["onTop"] and r["h"] >= 44 for r in rs), json.dumps(rs)[:200])
    # bina grubu kademe değişiminde yeniden kurulabilir: dikdörtgen hazır olana kadar birkaç kare bekle
    await poll(pg, "(id) => !!__cd.renderer.buildingScreenRect(id)", ids["h1"])
    cover = await pg.evaluate("""(id) => { const r=__cd.renderer.buildingScreenRect(id); if (!r) return { overlap: -1, rect: null }; const m=document.querySelector('[data-test=action-menu]').getBoundingClientRect();
        const ix = Math.max(0, Math.min(r.x1, m.right) - Math.max(r.x0, m.left)), iy = Math.max(0, Math.min(r.y1, m.bottom) - Math.max(r.y0, m.top));
        return { overlap: (ix*iy) / Math.max(1,(r.x1-r.x0)*(r.y1-r.y0)) }; }""", ids["h1"])
    ok(f"{label}: menü seçili binanın en çok %15'ini örter", 0 <= cover["overlap"] <= 0.15, json.dumps(cover))
    ok(f"{label}: bilgi kartı seçimde kapalı, menüden açılır", await pg.evaluate("!__cd.ui.infoOpen && !document.querySelector('.sheet-right')"))
    await pg.screenshot(path=str(OUT / f"{label}-1-menu.png"))
    await pg.locator("[data-test=act-info]").tap(); await pg.wait_for_timeout(500)
    ok(f"{label}: Bilgi kartı açar (kapasite/ihtiyaçlar)", await pg.evaluate("__cd.ui.infoOpen && !!document.querySelector('.sheet-right .house-level')"))
    await pg.screenshot(path=str(OUT / f"{label}-2-bilgi.png"))
    await pg.evaluate("__cd.closeInfo()")
    await settle(pg, "[data-test=act-upgrade]")  # menü bilgi kartı kapanınca yer değiştirir (yazılım GPU'sunda kareler yavaş)

    # ---- 2) pasif işlemin nedeni: yükseltme koşulu yokken
    dis = await pg.evaluate("document.querySelector('[data-test=act-upgrade]').getAttribute('aria-disabled') === 'true'")
    await pg.locator("[data-test=act-upgrade]").tap(force=True); await pg.wait_for_timeout(300)
    if dis:
        why = await poll(pg, "document.querySelector('[data-test=action-why]')?.textContent || ''")
        ok(f"{label}: pasif 'Yükselt' nedenini yazar", len(why) > 8, why)
    else:
        ok(f"{label}: etkin 'Yükselt' önizlemeyi açar (para kesilmez)", await pg.evaluate("!!document.querySelector('.upgrade-dlg')"))
        await pg.evaluate("__cd.closeModal()"); await pg.wait_for_timeout(200)

    # ---- 3) boş alana dokununca menü kapanır
    await pg.evaluate("__cd.select(null)"); await pg.wait_for_timeout(300)
    ok(f"{label}: seçim kalkınca menü kapanır", await pg.evaluate("!document.querySelector('[data-test=action-menu]')"))

    # ---- 4) taşıma: hayalet, ayak izi; iptal eski yeri korur, para değişmez
    before = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {x:b.x,y:b.y,rot:b.rot||0,cash:__cd.sim.state.cash, access:b.access}; }", ids["h2"])
    await pg.evaluate("(id) => __cd.select({type:'building', id})", ids["h2"]); await pg.wait_for_timeout(400)
    await more(pg)
    await pg.locator("[data-test=act-move]").tap(); await pg.wait_for_timeout(300)
    await poll(pg, "!!__cd.renderer['ghost'] && __cd.renderer['ghost'].visible && __cd.renderer['marks'].count >= 4")
    ghost = await pg.evaluate("({tool: __cd.ui.tool && __cd.ui.tool.kind, move: __cd.ui.tool && __cd.ui.tool.moveId, ghost: !!__cd.renderer['ghost'] && __cd.renderer['ghost'].visible, marks: __cd.renderer['marks'].count})")
    ok(f"{label}: Taşı hayalet model ve ayak izi gösterir", ghost["tool"] == "place" and ghost["move"] == ids["h2"] and ghost["ghost"] and ghost["marks"] >= 4, json.dumps(ghost))
    await pg.screenshot(path=str(OUT / f"{label}-3-tasi.png"))
    await pg.locator("[data-test=cancel-place]").tap(); await pg.wait_for_timeout(400)
    after = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {x:b.x,y:b.y,rot:b.rot||0,cash:__cd.sim.state.cash, access:b.access}; }", ids["h2"])
    ok(f"{label}: İptal konum, yön, bağlantı ve parayı korur", before == after, json.dumps([before, after]))

    # ---- 5) döndürme: önizleme + onay, para yalnızca onayda ve bir kez
    await pg.evaluate("(id) => __cd.select({type:'building', id})", ids["h2"]); await pg.wait_for_timeout(300)
    await more(pg)
    await pg.locator("[data-test=act-rotate]").tap(); await pg.wait_for_timeout(900)
    rot = await pg.evaluate("({p: __cd.ui.placement && {ok: __cd.ui.placement.ok, cost: __cd.ui.placement.cost, reason: __cd.ui.placement.reason && __cd.ui.placement.reason.k}, cash: __cd.sim.state.cash})")
    ok(f"{label}: Döndür önizlemesinde para kesilmez", rot["cash"] == before["cash"], json.dumps(rot))
    await pg.screenshot(path=str(OUT / f"{label}-4-dondur.png"))
    if rot["p"] and rot["p"]["ok"]:
        await pg.locator("[data-test=confirm-place]").tap(); await pg.wait_for_timeout(400)
        r2 = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {rot:b.rot||0, cash:__cd.sim.state.cash, conn: __cd.sim.connected(b.access)}; }", ids["h2"])
        ok(f"{label}: onayda 90° döner, bedel bir kez kesilir", r2["rot"] == (before["rot"] + 1) % 4 and abs((before["cash"] - r2["cash"]) - rot["p"]["cost"]) < 1, json.dumps(r2))
    else:
        # bu konumda dönmüş giriş yola bakmıyor olabilir: geçersiz alan açıklamasıyla gösterilir, onay pasif
        dis = await pg.evaluate("document.querySelector('[data-test=confirm-place]').disabled")
        ok(f"{label}: uygun olmayan döndürme nedeniyle pasif", dis and rot["p"] and rot["p"]["reason"], json.dumps(rot))
        await pg.locator("[data-test=cancel-place]").tap(); await pg.wait_for_timeout(300)

    # ---- 6) kaldırma önizlemesi: market (raf stoğu, bağlı konutlar) — kaybolacak içerik ve iade; iptal edince bina kalır
    await pg.evaluate("(id) => { const g=__cd,b=g.sim.building(id); b.stock.processed_food = Math.max(12, b.stock.processed_food||0); g.renderer.cam.focus(b.x+b.w/2,b.y+b.h/2); g.select({type:'building', id}); }", ids["m"]); await pg.wait_for_timeout(700)
    await more(pg)
    await pg.locator("[data-test=act-remove]").tap(); await pg.wait_for_timeout(400)
    prev = await pg.evaluate("document.querySelector('[data-test=demolish-preview]')?.textContent || ''")
    ok(f"{label}: yıkım önizlemesi iade, raf stoğu ve etkilenen konutları yazar", "İade" in prev and "Raftaki" in prev and "konut" in prev, prev[:200])
    await pg.screenshot(path=str(OUT / f"{label}-5-kaldir.png"))
    await pg.locator(".dialog-actions .btn:not(.danger)").first.tap(); await pg.wait_for_timeout(300)
    ok(f"{label}: önizlemeden vazgeçince bina ve stok yerinde", await pg.evaluate("(id) => { const b=__cd.sim.building(id); return !!b && (b.stock.processed_food||0) >= 12; }", ids["m"]))
    # aktif teslimat varken: kaldır/taşı açıklamayla engellenir (yük kaybolmaz)
    await pg.evaluate("(m) => { const g=__cd; g.setMode('build'); g.startLineTool(); g['lineTapBuilding'](g.sim.ownedDepots()[0]); g['lineTapBuilding'](g.sim.building(m)); g.confirmLineTool(); g.setMode('select'); }", ids["m"])
    busy = False
    for _ in range(30):
        await pg.evaluate(STEP, [1])
        if await pg.evaluate("(id) => __cd.sim.state.contracts.some(c => c.destId===id && c.vehicleId && (c.status==='accepted'||c.status==='in_transit'||c.loaded>0))", ids["m"]): busy = True; break
    await pg.evaluate("(id) => { const g=__cd; g.select(null); g.select({type:'building', id}); }", ids["m"]); await pg.wait_for_timeout(500)
    if busy:
        await more(pg)
        await pg.locator("[data-test=act-remove]").tap(force=True); await pg.wait_for_timeout(300)
        why = await pg.evaluate("document.querySelector('[data-test=action-why]')?.textContent || ''")
        ok(f"{label}: aktif teslimatta Kaldır pasif ve nedenini yazar", len(why) > 8 and not await pg.evaluate("!!document.querySelector('[data-test=demolish-preview]')"), why)
        await pg.screenshot(path=str(OUT / f"{label}-5b-kaldir-engelli.png"))
    else:
        ok(f"{label}: aktif teslimat oluştu (kurulum)", False, "sefer başlamadı")

    # ---- 7) oyuncu onaylı yükseltme: hazır olana kadar KENDİLİĞİNDEN yükselmez
    await pg.evaluate(STEP, [60])
    hs = await pg.evaluate("(ids) => ids.map(id => { const b=__cd.sim.building(id); return {id, lvl:b.level, ready: !!(b.dev&&b.dev.ready), miss: b.svc}; })", [ids["h1"], ids["h2"]])
    ready = [x for x in hs if x["ready"]]
    ok(f"{label}: koşullar sağlanınca 'Yükseltilebilir' olur, kademe değişmez", ready and all(x["lvl"] == 1 for x in hs), json.dumps(hs)[:300])
    if ready:
        hid = ready[0]["id"]
        await pg.evaluate("(id) => { const g=__cd,b=g.sim.building(id); g.renderer.cam.focus(b.x+b.w/2,b.y+b.h/2); g.select({type:'building', id}); }", hid); await pg.wait_for_timeout(700)
        hot = await pg.evaluate("document.querySelector('[data-test=act-upgrade]')?.className || ''")
        ok(f"{label}: menüde 'Yükselt' vurgulu", "is-hot" in hot, hot)
        await pg.screenshot(path=str(OUT / f"{label}-6-yukseltilebilir.png"))
        await pg.locator("[data-test=act-upgrade]").tap(); await pg.wait_for_timeout(800)
        dlg = await pg.evaluate("({imgs: document.querySelectorAll('.upgrade-dlg img').length, text: document.querySelector('.upgrade-dlg')?.textContent || ''})")
        ok(f"{label}: yükseltme önizlemesi: iki görünüm, kapasite, gider, malzeme, inşaat etkisi", dlg["imgs"] == 2 and "22" in dlg["text"] and "malzeme" in dlg["text"], dlg["text"][:200])
        await pg.screenshot(path=str(OUT / f"{label}-7-onizleme.png"))
        cash0 = await pg.evaluate("__cd.sim.state.cash")
        await pg.locator("[data-test=confirm-upgrade]").tap(); await pg.wait_for_timeout(500)
        st1 = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {u: b.upgrade, cash: __cd.sim.state.cash, lvl: b.level}; }", hid)
        ok(f"{label}: onayda para bir kez kesilir, yükseltme başlar", st1["u"] and abs(cash0 - st1["cash"] - 600) < 1 and st1["lvl"] == 1, json.dumps(st1)[:200])
        # malzemeyi araçla taşı (gerçek teslimat)
        await pg.evaluate("(id) => { __cd.select({type:'building', id}); }", hid); await pg.wait_for_timeout(300)
        await pg.locator("[data-test=act-haul]").tap(); await pg.wait_for_timeout(300)
        # kayıt ve yeniden yükleme yükseltme sürerken
        for _ in range(12):
            await pg.evaluate(STEP, [5])
            if await pg.evaluate("(id) => { const u=__cd.sim.building(id).upgrade; return !u || u.delivered > 0; }", hid): break
        mid = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {d: b.upgrade && b.upgrade.delivered, paid: b.upgrade && b.upgrade.paid, cash: __cd.sim.state.cash}; }", hid)
        await pg.evaluate("async () => { await __cd.saveNow(); }")
        await pg.reload(); await pg.wait_for_timeout(2500)
        await pg.get_by_role("button", name="Devam et").first.tap(); await pg.wait_for_timeout(1500)
        re = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {u: !!b.upgrade, d: b.upgrade && b.upgrade.delivered, paid: b.upgrade && b.upgrade.paid, cash: __cd.sim.state.cash, lvl: b.level}; }", hid)
        ok(f"{label}: kaydet/yükle: yükseltme, teslim edilen malzeme ve para korunur", re["u"] and mid["d"] > 0 and re["d"] == mid["d"] and re["paid"] == mid["paid"] and re["cash"] >= mid["cash"] - 1, json.dumps([mid, re]))
        await pg.evaluate("if (!__cd.ui.paused) __cd.togglePause()")
        # tamamlanana kadar (gerekirse kalan sevkiyata araç ata)
        done = False
        for _ in range(40):
            await pg.evaluate("(id) => { const g=__cd; if (g.quickDeliveryCheck(id).ok) g.quickDelivery(id); }", hid)
            await pg.evaluate(STEP, [10])
            if await pg.evaluate("(id) => __cd.sim.building(id).level === 2", hid): done = True; break
        ok(f"{label}: malzeme teslim ve iş süresi sonunda 2. kademe", done)
        fin = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {u: b.upgrade||null, res: b.residents, mats: b.stock.materials||0, cash: __cd.sim.state.cash}; }", hid)
        ok(f"{label}: tamamlanınca yükseltme kapanır, konutta malzeme stoğu kalmaz", fin["u"] is None and fin["mats"] == 0, json.dumps(fin))
        await pg.evaluate("(id) => { const g=__cd,b=g.sim.building(id); g.renderer.cam.focus(b.x+b.w/2,b.y+b.h/2); g.select(null); }", hid); await pg.wait_for_timeout(800)
        await pg.screenshot(path=str(OUT / f"{label}-8-yukseldi.png"))
    ok(f"{label}: sayfa hatası yok", not errs, "; ".join(errs[:2]))
    await b.close()

async def main():
    async with async_playwright() as p:
        if "--tablet" not in sys.argv: await run(p, 844, 390, "telefon")
        await run(p, 1180, 820, "tablet")
    passed = sum(1 for r in results if r[1])
    print(f"\n{passed}/{len(results)} geçti")
    sys.exit(0 if passed == len(results) else 1)

asyncio.run(main())
