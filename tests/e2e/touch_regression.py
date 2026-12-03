# Dokunmatik regresyon senaryoları (masaüstü Chromium, mobil emülasyon). Gerçek cihaz testi DEĞİLDİR.
# Çalıştırma: npm run build:single && python3 tests/e2e/touch_regression.py
import asyncio, json
from playwright.async_api import async_playwright

URL = __import__("pathlib").Path(__file__).resolve().parents[2].joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = "/tmp/cd-touch-shots"
__import__("os").makedirs(OUT, exist_ok=True)
results = []

def check(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name + (f" ({info})" if info else ""), flush=True)

async def touch(cdp, typ, pts):
    await cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(pts)]})

async def drag(cdp, x0, y0, x1, y1, steps=8):
    await touch(cdp, "touchStart", [(x0, y0)])
    for k in range(1, steps + 1):
        await touch(cdp, "touchMove", [(x0 + (x1 - x0) * k / steps, y0 + (y1 - y0) * k / steps)])
        await asyncio.sleep(0.02)
    await touch(cdp, "touchEnd", [])

async def tap(cdp, x, y):
    await touch(cdp, "touchStart", [(x, y)])
    await asyncio.sleep(0.05)
    await touch(cdp, "touchEnd", [])

async def ev(pg, js):
    return await pg.evaluate(js)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="tr-TR")
        pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); pg.set_default_timeout(60000)
        errs = []
        pg.on("pageerror", lambda e: errs.append(f"PAGEERROR {e}"))
        pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        cdp = await ctx.new_cdp_session(pg)
        await pg.goto(URL)
        await pg.wait_for_timeout(2500)
        await pg.get_by_role("button", name="Yeni Şehir").click()
        await pg.wait_for_timeout(1500)
        # v1.6: yeni oyunda yönlendirme Bölüm 1 görevleriyle yapılır; eski sözleşme öğreticisi (taşınan kayıtlarda
        # sürebilir) burada açıkça başlatılarak dokunma davranışı test edilmeye devam eder
        await ev(pg, "(__cd.sim.state.tutorial = {step: 0, active: true, completed: false}, __cd.bump(), true)")

        # 1) sürükleme haritayı kaydırır, seçim yapmaz
        before = await ev(pg, "({x: __cd.renderer.cam.target.x, z: __cd.renderer.cam.target.z})")
        await drag(cdp, 420, 200, 300, 150)
        await pg.wait_for_timeout(500)
        after = await ev(pg, "({x: __cd.renderer.cam.target.x, z: __cd.renderer.cam.target.z, sel: __cd.ui.selection})")
        moved = abs(after["x"] - before["x"]) + abs(after["z"] - before["z"])
        check("touch drag pans camera", moved > 1, f"moved={moved:.2f}")
        check("drag does not select", after["sel"] is None)
        step = await ev(pg, "__cd.sim.state.tutorial.step")
        check("tutorial advances after panning", step >= 1, f"step={step}")
        # 3.8: sonraki öğretici adımında rehber ekranı karartıp yalnız Sözleşmeler düğmesini açık bırakır (tasarım gereği;
        # guide_v38.py test eder). Haritadaki dokunma/sıkıştırma testleri için öğretici burada kapatılır.
        await ev(pg, "(__cd.skipTutorial(), true)")

        # 2) sıkıştırma yakınlaştırır
        z0 = await ev(pg, "__cd.renderer.cam.zoom")
        await touch(cdp, "touchStart", [(380, 200), (460, 200)])
        for k in range(1, 9):
            await touch(cdp, "touchMove", [(380 - k * 12, 200), (460 + k * 12, 200)])
            await asyncio.sleep(0.03)
        await touch(cdp, "touchEnd", [])
        await pg.wait_for_timeout(600)
        z1 = await ev(pg, "__cd.renderer.cam.zoom")
        sel = await ev(pg, "__cd.ui.selection")
        check("pinch zooms in", z1 < z0 - 1, f"{z0:.1f}->{z1:.1f}")
        check("pinch does not select", sel is None)

        # 3) dokunma depoyu seçer
        await ev(pg, "__cd.recenter()")
        await pg.wait_for_timeout(2500)
        # SwiftShader'da ilk karelerde ana iş parçacığı 1 sn'yi aşabiliyor: dokunma süre sınırını (450 ms) aşan
        # sentetik dokunuş seçim yapmaz. Bu ortam yavaşlığıdır; dokunuş en çok 3 kez denenir (konum aynı).
        sel = None
        for _ in range(3):
            box = await pg.locator(".bldg-label.owned").bounding_box()
            await tap(cdp, box["x"] + box["width"] / 2, box["y"] + box["height"] + 18)
            await pg.wait_for_timeout(500)
            sel = await ev(pg, "__cd.ui.selection")
            if sel: break
        check("tap selects depot", sel is not None and sel.get("type") == "building", json.dumps(sel))
        await pg.screenshot(path=f"{OUT}/10_depot_selected.png")

        # 4) geri (ESC/Android geri) seçimi kapatır
        await pg.keyboard.press("Escape")
        await pg.wait_for_timeout(200)
        check("back closes selection", await ev(pg, "__cd.ui.selection") is None)

        # 5) sözleşme kabul + atama + teslim (dokunmatik düğmelerle)
        await pg.get_by_role("button", name="Sözleşmeler").first.tap()
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=f"{OUT}/11_contracts.png")
        await pg.get_by_role("button", name="Kabul et").first.tap()
        await pg.get_by_role("tab", name="Aktif").tap()
        await pg.get_by_role("button", name="Ata").first.tap()
        await pg.wait_for_timeout(300)
        st = await ev(pg, "__cd.sim.state.contracts.filter(c=>c.status==='in_transit').length")
        check("contract assigned via touch", st == 1)
        await pg.get_by_role("button", name="Aracı takip et").first.tap() if await pg.get_by_role("button", name="Aracı takip et").count() else None
        # simülasyonu hızlandır
        await ev(pg, "(()=>{const s=__cd.sim;for(let i=0;i<3000;i++){s.step();if(s.state.completedContracts>0)break;}})()")
        await pg.wait_for_timeout(800)
        done = await ev(pg, "__cd.sim.state.completedContracts")
        check("delivery completed", done == 1)
        await pg.screenshot(path=f"{OUT}/12_delivered.png")

        # 6) ödüllü reklam: sponsor bonusu (sahte reklam)
        await ev(pg, "__cd.ui.panel='none'; __cd.bump()")
        await pg.wait_for_timeout(200)
        await pg.get_by_role("button", name="Sözleşmeler").first.tap()
        await pg.get_by_role("tab", name="Geçmiş").tap()
        cash0 = await ev(pg, "__cd.sim.state.cash")
        sponsor = pg.get_by_role("button", name="Sponsor bonusu")
        check("sponsor button visible", await sponsor.count() == 1)
        await sponsor.first.tap()
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=f"{OUT}/13_rewarded_offer.png")
        await pg.get_by_role("button", name="Reklamı izle").tap()
        await pg.wait_for_timeout(400)
        paused = await ev(pg, "__cd.simRunning")
        t0 = await ev(pg, "__cd.sim.state.time")
        await pg.screenshot(path=f"{OUT}/14_mock_ad.png")
        await pg.wait_for_timeout(5600)
        t1 = await ev(pg, "__cd.sim.state.time")
        check("sim paused during ad", (not paused) and abs(t1 - t0) < 1e-6, f"{t0}->{t1}")
        await pg.get_by_role("button", name="Ödülü al").tap()
        await pg.wait_for_timeout(500)
        cash1 = await ev(pg, "__cd.sim.state.cash")
        check("sponsor reward granted once", cash1 > cash0, f"{cash0:.0f}->{cash1:.0f}")
        check("sponsor button gone", await pg.get_by_role("button", name="Sponsor bonusu").count() == 0)

        # 7) erken kapatma ödül vermez (teklif yenileme)
        await pg.get_by_role("tab", name="Açık").tap()
        await pg.get_by_role("button", name="Teklifleri yenile").tap()
        await pg.get_by_role("button", name="Reklamı izle").tap()
        await pg.wait_for_timeout(500)
        refreshes0 = await ev(pg, "__cd.sim.state.progress.refreshesToday")
        await pg.get_by_role("button", name="Erken kapat").tap()
        await pg.wait_for_timeout(400)
        refreshes1 = await ev(pg, "__cd.sim.state.progress.refreshesToday")
        check("closing ad early gives no reward", refreshes0 == refreshes1 == 0)

        # 8) arka plan / ön plan: duraklatma ve sıçramasız dönüş
        await ev(pg, "__cd.ui.panel='none'; __cd.ui.paused=false; __cd.bump()")
        await pg.wait_for_timeout(300)
        tA = await ev(pg, "__cd.sim.state.time")
        await ev(pg, "Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
        await pg.wait_for_timeout(2500)
        tB = await ev(pg, "__cd.sim.state.time")
        saved = await ev(pg, "!!localStorage.getItem(__cd.activeSaveKey())")
        await ev(pg, "Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
        await pg.wait_for_timeout(1500)
        tC = await ev(pg, "__cd.sim.state.time")
        ov = await ev(pg, "__cd.ui.overlay")
        check("background freezes sim", abs(tB - tA) < 0.5, f"{tA:.1f}->{tB:.1f}")
        check("background triggers save", saved)
        check("foreground shows pause menu, no time jump", ov == "pause" and abs(tC - tB) < 0.5, f"{ov} {tB:.1f}->{tC:.1f}")
        await pg.screenshot(path=f"{OUT}/15_pause.png")

        # 9) mağaza: reklamları kaldır (sahte mağaza)
        await pg.get_by_role("button", name="Mağaza").tap()
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f"{OUT}/16_store.png")
        await pg.get_by_role("button", name="Test satın alımı").first.tap()
        await pg.wait_for_timeout(1200)
        noads = await ev(pg, "__cd.services.entitlements.has('no_ads')")
        check("mock purchase grants no_ads", noads)
        await pg.screenshot(path=f"{OUT}/17_purchase_result.png")
        await pg.keyboard.press("Escape")
        # geçiş reklamı reklamsız hakla gösterilmez
        shown = await ev(pg, "(async()=>{__cd['policy'].activeSeconds=5000; return await __cd.interstitialOpportunity('day_summary_closed')})()")
        check("no interstitial with remove-ads", shown is False)
        # geri: mağaza → duraklat → oyun
        await pg.keyboard.press("Escape"); await pg.keyboard.press("Escape")
        await pg.wait_for_timeout(200)
        check("back chain returns to game", await ev(pg, "__cd.ui.overlay") == "none")

        # 10) inşa modu: dokunma yerleştirmez, onay düğmesi yerleştirir
        await ev(pg, "__cd.sim.state.progress.level=3; __cd.sim.state.cash=50000; __cd.bump()")
        await pg.get_by_role("button", name="İnşa").tap()
        await pg.wait_for_timeout(300)
        # inşa menüsü → Lojistik → Depo (malzemeyle inşa edilir)
        await pg.get_by_role("tab", name="Lojistik").tap()
        await pg.wait_for_timeout(200)
        await pg.locator("[data-test=build-depot]").tap()
        await pg.wait_for_timeout(300)
        spot = await ev(pg, """(()=>{const s=__cd.sim;const n=s.map.size;for(let y=0;y<n;y++)for(let x=0;x<n;x++){if(s.map.tiles[y*n+x]!=='lot')continue;
          let ok=true;for(const [dx,dy] of [[0,0],[1,0],[0,1],[1,1]]) if(s.map.tiles[(y+dy)*n+x+dx]!=='lot') ok=false; if(!ok)continue;
          const near=[[x,y-1],[x+1,y-1],[x,y+2],[x+1,y+2],[x-1,y],[x-1,y+1],[x+2,y],[x+2,y+1]].some(([a,b])=>s.map.tiles[b*n+a]==='road'); if(near) return {x,y};} return null})()""")
        n0 = await ev(pg, "__cd.sim.state.buildings.length")
        await tap(cdp, 300, 250)
        await pg.wait_for_timeout(400)
        check("tap in build mode does not place", await ev(pg, "__cd.sim.state.buildings.length") == n0)
        await ev(pg, f"__cd.renderer.cam.focus({spot['x']}+1, {spot['y']}+1)")
        await pg.wait_for_timeout(1500)
        status = await pg.locator(".build-status").inner_text()
        for _ in range(4):
            if "Uygun" in status: break
            await pg.locator("[data-test=rotate]").tap(); await pg.wait_for_timeout(400)
            status = await pg.locator(".build-status").inner_text()
        await pg.screenshot(path=f"{OUT}/18_build.png")
        check("ghost under crosshair is valid (after rotating if needed)", "Uygun" in status, status)
        await pg.locator("[data-test=confirm-place]").tap()
        await pg.wait_for_timeout(500)
        check("confirm places depot construction site", await ev(pg, "__cd.sim.state.buildings.length") == n0 + 1)

        # 11) kalıcılık: yeniden yükle ve devam et
        await ev(pg, "__cd.saveNow()")
        await pg.wait_for_timeout(500)
        cash_saved = await ev(pg, "Math.round(__cd.sim.state.cash)")
        await pg.reload(); await pg.wait_for_timeout(2500)
        await pg.get_by_role("button", name="Devam et").tap()
        await pg.wait_for_timeout(1500)
        cash_loaded = await ev(pg, "Math.round(__cd.sim.state.cash)")
        deps = await ev(pg, "__cd.sim.ownedDepots().length + __cd.sim.state.buildings.filter(b=>b.kind==='site' && b.construction.def==='depot').length")
        check("reload + continue restores state (depot site kept)", cash_loaded == cash_saved and deps == 2, f"{cash_saved} vs {cash_loaded}, depots={deps}")
        check("remove-ads entitlement survives reload (mock store ledger)", await ev(pg, "__cd.services.entitlements.has('no_ads')"))

        # 12) İngilizce + büyük metin
        await ev(pg, "__cd.updateSettings({lang:'en', textSize:'large'})")
        await pg.wait_for_timeout(800)
        await pg.screenshot(path=f"{OUT}/19_en_large.png")
        txt = await pg.locator(".dock").inner_text()
        check("english UI", "Contracts" in txt, txt.replace("\n", " "))

        print("ERRORS:", errs[:10])
        await b.close()
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} passed")

asyncio.run(main())
