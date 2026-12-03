# 3.2 kayıt yuvaları — zorunlu 10 senaryo, gerçek uygulama akışıyla (Chromium + SwiftShader; GERÇEK CİHAZ DEĞİL).
# Kalıcı tarayıcı profili kullanılır: sayfa yenileme ve tarayıcıyı kapatıp aynı adresten yeniden açma gerçekten yapılır.
# Test kısayolları (açıkça): simülasyonu hızlandırmak için sim.step döngüsü (fast); depolama hatası için localStorage.setItem
# geçici olarak hata fırlatacak biçimde değiştirilir; bozuk kayıt için kayıt anahtarı elle kesilir; eski sürüm kaydı için
# 3.1 biçimindeki tek yuva anahtarı (cd.save.main) elle yazılır.
# Çalıştırma: npm run build:single && python3 tests/e2e/save_slots.py [çıktı] [--html dosya]
import asyncio, sys, json, pathlib, shutil, tempfile
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
args = sys.argv[1:]
HTML = ROOT / "dist-single/index.html"
if "--html" in args:
    i = args.index("--html"); HTML = pathlib.Path(args[i + 1]).resolve(); del args[i:i + 2]
OUT = pathlib.Path(args[0]) if args else ROOT / "screenshots" / "save_slots"
OUT.mkdir(parents=True, exist_ok=True)
URL = HTML.as_uri() + "?debug=1"
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
results = []
def ok(name, cond, info=""):
    results.append((name, bool(cond), info)); print(("PASS " if cond else "FAIL ") + name, info, flush=True)

SNAP = """JSON.stringify({cash: Math.round(__cd.sim.state.cash*100)/100, time: Math.round(__cd.sim.state.time*10)/10, b: __cd.sim.state.buildings.map(b=>[b.id,b.kind,b.x,b.y,b.rot??0,b.construction?.delivered??null]),
  roads: __cd.sim.state.roadEdits.length, v: __cd.sim.state.vehicles.map(v=>[v.id,v.state,v.cargo]), c: __cd.sim.state.contracts.map(c=>[c.id,c.status,c.delivered]), land: __cd.sim.state.land.owned, lvl: __cd.sim.state.progress.level})"""
LAYOUT_JS = """() => { const sim = __cd.sim, n = sim.map.size; const p = sim.map.parcels.find(x => x.starter);
  let Y = -1; for (let y = p.y0; y <= p.y1; y++) if (sim.map.tiles[y*n+6] === 'road') Y = y;
  const dir = Y + 6 <= p.y1 ? 1 : -1; const hy = Y + dir*3 - (dir < 0 ? 1 : 0);
  return { a: {x:6, y:Y}, b: {x:6, y:Y+dir*6}, house: {x:7, y: Math.min(hy, hy+dir)} }; }"""

async def frames(pg, n):
    f0 = await pg.evaluate("__cd.renderer.frameNo")
    for _ in range(400):
        if await pg.evaluate("__cd.renderer.frameNo") >= f0 + n: return
        await pg.wait_for_timeout(30)
async def menu(pg):
    await pg.wait_for_function("window.__cd && __cd.ui.screen==='menu' && __cd.ui.slotsStatus!=='loading'", timeout=60000)
async def tile_px(pg, x, y):
    return await pg.evaluate("([x,y]) => { const V=__cd.renderer.cam.camera.position.constructor; return __cd.renderer.project(new V(x+0.5, 0, y+0.5)); }", [x, y])
async def focus(pg, x, z, zoom):
    await pg.evaluate("([x,z,zm]) => { const c=__cd.renderer.cam; c.zoom=zm; c.zoomGoal=zm; c.focus(x,z); }", [x, z, zoom])
    for _ in range(60):
        if await pg.evaluate("([x,z]) => Math.hypot(__cd.renderer.cam.target.x-x, __cd.renderer.cam.target.z-z)", [x, z]) < 0.02: break
        await pg.wait_for_timeout(150)
    await frames(pg, 3)
async def cont_eval(pg, sid=None):
    """Devam/Yükle ile aynı yol (game.continueGame), yüklemenin hemen ardından simülasyon durdurulup durum okunur."""
    arg = json.dumps(sid) if sid else "undefined"
    return await pg.evaluate("(async () => { await __cd.continueGame(" + arg + "); __cd.ui.paused = true; return " + SNAP + "; })()")
async def fast(pg, s):
    await pg.evaluate("(s) => { for (let i=0;i<Math.round(s/0.1);i++) __cd.sim.step(); }", s)

async def open_ctx(p, ud, vp=None):
    c = await p.chromium.launch_persistent_context(str(ud), args=ARGS, viewport=vp or {"width": 896, "height": 414}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR", accept_downloads=True)
    await c.add_init_script(path=str(ROOT / "tests/e2e/_dismiss_cards.js"))
    pg = c.pages[0] if c.pages else await c.new_page()
    return c, pg

async def main():
    ud = pathlib.Path(tempfile.mkdtemp(prefix="cd-slots-"))
    async with async_playwright() as p:
        c, pg = await open_ctx(p, ud)
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await menu(pg)
        ok("ilk açılış: kayıt yok → 'Devam Et' yok, 'Yeni Şehir' birincil", not await pg.locator("[data-test=menu-continue]").count() and "primary" in (await pg.locator("[data-test=menu-new]").get_attribute("class")))
        # ---------- 1) yeni şehir, yol + bina, kaynak değişimi, kaydet
        await pg.locator("[data-test=menu-new]").tap(); await pg.wait_for_function("__cd.ui.screen==='game'")
        await pg.evaluate("__cd.skipTutorial()"); await frames(pg, 3)
        L = await pg.evaluate(LAYOUT_JS)
        await pg.locator(".dock button", has_text="İnşa").first.click()
        await pg.get_by_role("tab", name="Yol").click(); await pg.locator("[data-test=road-local]").click()
        await focus(pg, 6.5, (L["a"]["y"] + L["b"]["y"]) / 2 + 0.5, 9)
        for pt in (L["a"], L["b"]):
            q = await tile_px(pg, pt["x"], pt["y"]); await pg.touchscreen.tap(q["x"], q["y"]); await pg.wait_for_timeout(300)
        await pg.locator("[data-test=confirm-road]").click(); await pg.wait_for_timeout(400)
        await pg.get_by_role("button", name="Kapat").first.click(); await pg.wait_for_timeout(200)
        await pg.get_by_role("tab", name="Konut").click(); await pg.locator("[data-test=build-house]").click()
        await focus(pg, L["house"]["x"] + 1, L["house"]["y"] + 1, 9)
        for _ in range(4):
            if await pg.evaluate("__cd.ui.placement && __cd.ui.placement.ok"): break
            await pg.locator("[data-test=rotate]").click(); await pg.wait_for_timeout(300)
        await pg.locator("[data-test=confirm-place]").click(); await pg.wait_for_timeout(500)
        site = await pg.evaluate("(() => { const b=__cd.sim.state.buildings.find(b=>b.kind==='site'); return b && b.id; })()")
        ok("1) yeni şehirde yol ve bina (şantiye) yerleştirildi", site is not None and await pg.evaluate("__cd.sim.state.roadEdits.length") > 0)
        await pg.evaluate("__cd.sim.state.cash += 1234.5")
        await pg.evaluate("__cd.setMode('select')")
        await pg.evaluate("__cd.togglePause(); __cd.setOverlay('pause')"); await frames(pg, 2)
        await pg.locator("[data-test=pause-save]").click(); await pg.wait_for_function("!__cd.ui.saving")
        snapA = await pg.evaluate(SNAP); idA = await pg.evaluate("__cd.ui.active.id"); nameA = await pg.evaluate("__cd.ui.active.name")
        toast = await pg.evaluate("__cd.ui.toasts.map(t=>t.text?.k ?? t.msg?.k ?? JSON.stringify(t)).join('|')")
        ok("1) Kaydet: başarı yalnız yazım sonrası; yuva oluştu", await pg.evaluate("!__cd.ui.saveError") and await pg.evaluate(f"!!localStorage.getItem('cd.slot.{idA}.0')"), toast[:120])
        await pg.screenshot(path=str(OUT / "1-kaydet.png"))
        # ---------- 2) sayfayı yenile
        await pg.reload(); await menu(pg)
        cont = pg.locator("[data-test=menu-continue]")
        ok("2) yenileme sonrası 'Devam Et' şehir adıyla görünür", await cont.count() == 1 and nameA in await cont.inner_text(), await cont.inner_text() if await cont.count() else "")
        await pg.screenshot(path=str(OUT / "2-yenileme-menu.png"))
        await cont.tap(); await pg.wait_for_function("__cd.ui.screen==='game'")
        tapped = await pg.evaluate("__cd.ui.active && __cd.ui.active.id")
        await pg.evaluate("__cd.toMainMenu(true)"); await menu(pg)
        ok("2) aynı durum geri yüklendi (para, zaman, binalar, yollar, araçlar, sözleşmeler)", tapped == idA and await cont_eval(pg) == snapA)
        # ---------- 3) sekmeyi/tarayıcıyı kapat, aynı adresten aç
        await c.close()
        c, pg = await open_ctx(p, ud); pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await menu(pg)
        ok("3) tarayıcı kapatılıp açılınca Devam Et ile aynı şehir", await pg.locator("[data-test=menu-continue]").count() == 1 and await cont_eval(pg) == snapA and await pg.evaluate("__cd.ui.active.id") == idA)
        # ---------- 5) aktif sevkiyat + inşaat sırasında kaydet/yükle
        await pg.evaluate("__cd.togglePause()")
        await pg.evaluate("(id) => { const g=__cd; g.select({type:'building', id}); }", site); await frames(pg, 2)
        btn = pg.locator(".sheet").get_by_role("button", name="Malzeme taşı").first
        if await btn.count(): await btn.click(); await pg.wait_for_timeout(300)
        for _ in range(60):
            await fast(pg, 1)
            if await pg.evaluate("__cd.sim.state.vehicles.some(v=>v.state==='to_delivery' && v.cargo>0)"): break
        mid = await pg.evaluate("__cd.sim.state.vehicles.some(v=>v.state==='to_delivery' && v.cargo>0)")
        await pg.evaluate("if (!__cd.ui.paused) __cd.togglePause()")
        await pg.evaluate("__cd.saveNow('manual')"); await pg.wait_for_function("!__cd.ui.saving")
        s5 = await pg.evaluate(SNAP)
        await pg.reload(); await menu(pg)
        same = await cont_eval(pg) == s5
        for _ in range(90):
            await fast(pg, 2)
            if await pg.evaluate("(id) => (__cd.sim.building(id)?.construction?.phase ?? 'done') !== 'materials'", site): break
        cons = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return b && b.construction ? {d:b.construction.delivered, r:b.construction.required} : {kind:b?.kind}; }", site)
        ok("5) yük araçtayken kaydet/yükle: durum aynı, malzeme gereğinden fazla teslim edilmez", mid and same and (cons.get("d") is None or cons["d"] <= cons["r"]), json.dumps(cons))
        await pg.evaluate("__cd.saveNow('manual')"); await pg.wait_for_function("!__cd.ui.saving")
        snapA = await pg.evaluate(SNAP)
        # ---------- 4) ikinci şehir; şehirler arasında geçiş
        await pg.evaluate("__cd.toMainMenu()"); await menu(pg)
        await pg.locator("[data-test=menu-new]").tap(); await pg.wait_for_function("__cd.ui.screen==='game'")
        await pg.evaluate("__cd.skipTutorial(); __cd.sim.state.cash = 4242; if (!__cd.ui.paused) __cd.togglePause()")
        await pg.evaluate("__cd.saveNow('manual')"); await pg.wait_for_function("!__cd.ui.saving")
        idB = await pg.evaluate("__cd.ui.active.id"); snapB = await pg.evaluate(SNAP)
        await pg.evaluate("__cd.setOverlay('cities')"); await frames(pg, 2)
        ok("4) Kayıtlı Şehirler'de iki ayrı şehir", await pg.locator("[data-test=slot-card]").count() == 2 and idA != idB)
        await pg.screenshot(path=str(OUT / "4-sehirler-oyun-ici.png"))
        await pg.locator(f"[data-slot='{idA}'] .slot-main").click(); await pg.locator("[data-test=slot-load]").click()
        await pg.wait_for_function(f"__cd.ui.active && __cd.ui.active.id==='{idA}'")
        a_click = await pg.evaluate("Math.round(__cd.sim.state.cash)")
        a_ok = await cont_eval(pg, idA) == snapA
        b_ok = await cont_eval(pg, idB) == snapB
        a2 = await cont_eval(pg, idA)
        ok("4) A ↔ B geçişte veriler karışmaz (kart + Seçili Şehri Yükle ile de)", a_ok and b_ok and json.loads(a2)["cash"] != 4242 and a_click != 4242, f"{a_ok} {b_ok}")
        snapB = await cont_eval(pg, idB)
        # ---------- 9) ekran yönü değişimi
        await pg.evaluate("__cd.sim.__marker = 'ayni-oturum'")
        await pg.set_viewport_size({"width": 414, "height": 896}); await pg.wait_for_timeout(600)
        if await pg.get_by_role("button", name="Dikeyde devam et").count(): await pg.get_by_role("button", name="Dikeyde devam et").click()
        await pg.set_viewport_size({"width": 896, "height": 414}); await pg.wait_for_timeout(600)
        st9 = json.loads(await pg.evaluate(SNAP)); sb = json.loads(snapB)
        ok("9) yön değişiminde oyun ve durum korunur (aynı oturum, binalar/yollar aynı, zaman geri gitmez)", await pg.evaluate("__cd.ui.screen") == "game" and await pg.evaluate("__cd.sim.__marker") == "ayni-oturum" and st9["b"] == sb["b"] and st9["roads"] == sb["roads"] and st9["time"] >= sb["time"] and await pg.evaluate("__cd.ui.active.id") == idB)
        await pg.evaluate("__cd.ui.paused = true")
        # ---------- 6a) depolama hatası (kota): sağlam kayıt korunur, açık mesaj
        before = await pg.evaluate(f"localStorage.getItem('cd.slot.{idB}.0')")
        await pg.evaluate("(() => { window.__realSet = Storage.prototype.setItem; Storage.prototype.setItem = function(){ const e=new Error('full'); e.name='QuotaExceededError'; throw e; }; return true; })()")
        await pg.evaluate("__cd.sim.state.cash = 99")
        r = await pg.evaluate("__cd.saveNow('manual')")
        kind = await pg.evaluate("__cd.ui.saveErrorKind")
        await pg.evaluate("(() => { Storage.prototype.setItem = window.__realSet; return true; })()")
        ok("6) kota hatasında kayıt başarısız sayılır, hata türü 'quota', eski kayıt bozulmaz", r is False and kind == "quota" and await pg.evaluate(f"localStorage.getItem('cd.slot.{idB}.0')") == before, str(kind))
        await pg.screenshot(path=str(OUT / "6-kota-hatasi.png"))
        await pg.evaluate("__cd.sim.state.cash = 4242")
        # ---------- 6b) bozuk güncel kayıt → yedekten açılır, bozuk metin silinmez
        await pg.evaluate("__cd.saveNow('manual')"); await pg.wait_for_function("!__cd.ui.saving")
        await pg.evaluate(f"localStorage.setItem('cd.slot.{idA}.0', localStorage.getItem('cd.slot.{idA}.0').slice(0, 300))")
        await pg.reload(); await menu(pg)
        await pg.evaluate(f"__cd.continueGame('{idA}')"); await pg.wait_for_function("__cd.ui.screen==='game'")
        rec = await pg.evaluate("__cd.ui.recovered"); raw_len = await pg.evaluate(f"localStorage.getItem('cd.slot.{idA}.0').length")
        ok("6) bozuk güncel kayıtta son sağlam yedek açılır; bozuk metin sessizce silinmez", rec == "backup" and raw_len == 300, f"{rec} {raw_len}")
        # ---------- 8) dışa aktar → içe aktar
        await pg.evaluate("if (!__cd.ui.paused) __cd.togglePause()")
        await pg.evaluate("__cd.toMainMenu()"); await menu(pg)
        await pg.locator("[data-test=menu-cities]").tap(); await frames(pg, 2)
        await pg.locator(f"[data-slot='{idB}'] .slot-main").click()
        async with pg.expect_download() as dl:
            await pg.locator("[data-test=slot-export]").click()
        path = await (await dl.value).path()
        exported = pathlib.Path(path).read_text()
        await pg.locator("[data-test=slot-import-input]").set_input_files(str(path)); await frames(pg, 2)
        await pg.locator("[data-test=slot-import-confirm]").click(); await pg.wait_for_timeout(800)
        n3 = await pg.locator("[data-test=slot-card]").count()
        newest = await pg.evaluate(f"__cd.ui.slots.find(s=>s.id!=='{idA}' && s.id!=='{idB}')")
        ok("8) dışa aktarılan dosya içe aktarılınca yeni yuvada aynı şehir (mevcutlar değişmedi)", n3 == 3 and newest and newest["cash"] == 4242 and json.loads(exported).get("format") == "cargo-district-city", json.dumps(newest)[:160] if newest else "")
        bad = pathlib.Path(tempfile.mkdtemp()) / "bozuk.json"; bad.write_text('{"format":"cargo-district-city","save":{"version":11,"state":{}}}')
        await pg.locator("[data-test=slot-import-input]").set_input_files(str(bad)); await frames(pg, 2)
        ok("8) hatalı dosya reddedilir, kayıt sayısı değişmez", await pg.locator("[data-test=slot-card]").count() == 3 and await pg.evaluate("__cd.ui.modal && __cd.ui.modal.kind") == "message")
        await pg.evaluate("__cd.closeModal()")
        await pg.screenshot(path=str(OUT / "8-sehirler-menu.png"))
        # ---------- 10) silme: yalnız seçilen şehir; yeni oyun diğerlerini etkilemez
        keysA = await pg.evaluate(f"Object.keys(localStorage).filter(k=>k.startsWith('cd.slot.{idA}.')).map(k=>[k,localStorage.getItem(k)])")
        await pg.locator(f"[data-slot='{newest['id']}'] .slot-more").click()
        await pg.locator(f"[data-slot='{newest['id']}'] [data-test=slot-delete]").click()
        body = await pg.locator(".dialog").inner_text()
        await pg.locator("[data-test=slot-delete-confirm]").click(); await pg.wait_for_timeout(500)
        keysA2 = await pg.evaluate(f"Object.keys(localStorage).filter(k=>k.startsWith('cd.slot.{idA}.')).map(k=>[k,localStorage.getItem(k)])")
        ok("10) silme onayı şehrin adını gösterir; yalnız o şehir silinir, diğerinin anahtarları aynı", newest["name"] in body and await pg.locator("[data-test=slot-card]").count() == 2 and keysA == keysA2, body[:80])
        await pg.locator("[data-test=slot-new]").click(); await pg.wait_for_function("__cd.ui.screen==='game'")
        await pg.wait_for_function("__cd.ui.slots.length===3", timeout=15000)
        ok("10) Yeni Şehir mevcut kayıtları silmez", await pg.evaluate(f"!!localStorage.getItem('cd.slot.{idA}.1') && !!localStorage.getItem('cd.slot.{idB}.0')"))
        await c.close()
        # ---------- 7) eski sürüm kaydı (3.1 tek yuva anahtarı) dönüştürülür; özgün anahtar silinmez
        ud2 = pathlib.Path(tempfile.mkdtemp(prefix="cd-legacy-"))
        c, pg = await open_ctx(p, ud2); pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await menu(pg)
        legacy = exported and json.dumps(json.loads(exported)["save"])
        await pg.evaluate("(t) => { for (const k of Object.keys(localStorage)) if (k.startsWith('cd.slot')) localStorage.removeItem(k); localStorage.setItem('cd.save.main', t); }", legacy)
        await pg.reload(); await menu(pg)
        sl = await pg.evaluate("__cd.ui.slots.map(s=>[s.name,s.cash,s.origin])")
        ok("7) eski tek yuvalı kayıt 'Şehrim' yuvasına dönüşür, eski anahtar yerinde kalır", sl and sl[0][1] == 4242 and await pg.evaluate("!!localStorage.getItem('cd.save.main')"), json.dumps(sl))
        await pg.locator("[data-test=menu-continue]").tap(); await pg.wait_for_function("__cd.ui.screen==='game'")
        ok("7) dönüştürülen şehir açılır", await pg.evaluate("Math.round(__cd.sim.state.cash)") == 4242)
        # ---------- 6c) açılışta depo okunamıyor: "kayıt yok" sayılmaz, hiçbir anahtar silinmez, yeni şehir eski veriyi ezmez
        keys_before = await pg.evaluate("JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k).length]))")
        await c.close()
        c, pg = await open_ctx(p, ud2); pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.add_init_script("(() => { const g = Storage.prototype.getItem; window.__unblock = () => { Storage.prototype.getItem = g; }; Storage.prototype.getItem = function(k){ if (String(k).startsWith('cd.slot') || String(k).startsWith('cd.save')) { const e = new Error('blocked'); e.name = 'SecurityError'; throw e; } return g.call(this, k); }; })()")
        await pg.goto(URL); await menu(pg)
        st = await pg.evaluate("__cd.ui.slotsStatus")
        alert = await pg.locator(".mm-alert").count()
        new_primary = "primary" in (await pg.locator("[data-test=menu-new]").get_attribute("class"))
        await pg.screenshot(path=str(OUT / "6c-okunamadi.png"))
        await pg.locator("[data-test=menu-new]").tap(); await pg.wait_for_function("__cd.ui.screen==='game'"); await pg.wait_for_timeout(1500)
        await pg.evaluate("__cd.saveNow('manual')")
        await pg.evaluate("__unblock()")
        keys_after = await pg.evaluate("JSON.stringify(Object.keys(localStorage).sort().filter(k=>!k.startsWith('cd.slots.v1')||true).map(k=>[k,localStorage.getItem(k).length]))")
        lost = [k for k in json.loads(keys_before) if k not in json.loads(keys_after)]
        ok("6) okuma hatasında durum 'okunamadı' + uyarı; Yeni Şehir öne çıkarılmaz; yeni şehir mevcut kayıtları silmez/ezmez", st == "unreadable" and alert == 1 and not new_primary and not lost, f"{st} kayıp={lost[:3]}")
        ok("sayfa hatası yok", not errs, "; ".join(errs[:3]))
        await c.close()
        shutil.rmtree(ud, ignore_errors=True); shutil.rmtree(ud2, ignore_errors=True)
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} passed")
    sys.exit(1 if fails else 0)

asyncio.run(main())
