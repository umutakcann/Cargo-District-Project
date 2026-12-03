# 2.9 iki parmakla döndürme + yakınlaştırma + kaydırma — uçtan uca (Chromium, CDP ile gerçek çoklu dokunma olayları;
# telefon yatay 844×390 emülasyonu; GERÇEK CİHAZ TESTİ DEĞİLDİR).
# Kontroller:
#  1) iki parmak çevrilip açılınca kamera döner ve yakınlaşır; parmak altındaki dünya noktası parmakla birlikte döner
#  2) yalnız sıkıştırma (≈3° titreme) döndürmez (ölü bölge)
#  3) hareket sırasında/sonunda bina seçilmez; inşa modunda yerleştirme/para değişmez
#  4) pusula düğmesi başlangıç yönüne döndürür; arayüz düğmesine dokunmak kamerayı oynatmaz
#  5) masaüstü: sağ tuşla sürükleme döndürür; sürüklemesiz sağ tık eskisi gibi geri/iptal
#  6) farklı dönüş açılarında kamera yerin üstünde; kare süresi ölçümü (yazılım GPU'su: yalnız göreli bilgi)
# Çalıştırma: npm run build:single && python3 tests/e2e/camera_gestures.py [çıktı] [--html dosya]
import asyncio, sys, json, math, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
args = sys.argv[1:]
HTML = ROOT / "dist-single/index.html"
if "--html" in args:
    i = args.index("--html"); HTML = pathlib.Path(args[i + 1]).resolve(); del args[i:i + 2]
OUT = pathlib.Path(args[0]) if args else ROOT / "screenshots" / "camera_gestures"
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

CAM = "(() => { const c=__cd.renderer.cam; return {yaw:c.yaw, zoom:c.zoom, tx:c.target.x, tz:c.target.z, camY:c.camera.position.y}; })()"

async def touch(cdp, typ, pts):
    await cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": [{"x": x, "y": y, "id": i, "radiusX": 6, "radiusY": 6, "force": 1} for i, (x, y) in enumerate(pts)]})

async def twist(pg, cdp, cx, cy, r0, r1, a0, a1, steps=24, ms=16):
    """İki parmak: merkez (cx,cy), yarıçap r0→r1, açı a0→a1 (radyan, ekran: saat yönü pozitif)."""
    def pts(r, a): return [(cx + r * math.cos(a), cy + r * math.sin(a)), (cx - r * math.cos(a), cy - r * math.sin(a))]
    await touch(cdp, "touchStart", pts(r0, a0))
    for k in range(1, steps + 1):
        f = k / steps
        await touch(cdp, "touchMove", pts(r0 + (r1 - r0) * f, a0 + (a1 - a0) * f)); await pg.wait_for_timeout(ms)
    await touch(cdp, "touchEnd", [])

async def frames(pg, n):
    f0 = await pg.evaluate("__cd.renderer.frameNo")
    for _ in range(400):
        if await pg.evaluate("__cd.renderer.frameNo") >= f0 + n: return
        await pg.wait_for_timeout(30)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")
        pg = await ctx.new_page(); await pg.add_init_script(path=str(ROOT / "tests/e2e/_dismiss_cards.js")); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        cdp = await ctx.new_cdp_session(pg)
        await pg.goto(HTML.as_uri() + "?debug=1"); await pg.wait_for_timeout(2000)
        await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(2500)
        await pg.evaluate("__cd.skipTutorial && __cd.skipTutorial()"); await frames(pg, 10)
        cx, cy = 470, 230
        # parmak A'nın başladığı yerdeki dünya noktası
        A0 = (cx + 90, cy)
        world = await pg.evaluate("([x,y]) => { const t=__cd.renderer.groundAt(x,y); return t && {x:t.x, z:t.z}; }", list(A0))
        c0 = await pg.evaluate(CAM)
        await pg.screenshot(path=str(OUT / "01-once.png"))
        # 1) 60° saat yönü döndür + aç (r 90→130)
        await twist(pg, cdp, cx, cy, 90, 130, 0, math.radians(60))
        await frames(pg, 6)
        c1 = await pg.evaluate(CAM)
        dyaw = math.degrees(c1["yaw"] - c0["yaw"])
        ok("iki parmak çevirme kamerayı döndürür (≈60°)", 45 <= abs(dyaw) <= 70, f"Δyaw={dyaw:.1f}°")
        ok("aynı harekette parmakları açmak yakınlaştırır", c1["zoom"] < c0["zoom"] * 0.85, f"zoom {c0['zoom']:.2f}->{c1['zoom']:.2f}")
        end = await pg.evaluate("([x,z]) => { const V=__cd.renderer.cam.camera.position.constructor; return __cd.renderer.project(new V(x,0,z)); }", [world["x"], world["z"]])
        fa = (cx + 130 * math.cos(math.radians(60)), cy + 130 * math.sin(math.radians(60)))
        # dönüş hedefin çevresinde olduğu için nokta parmağı tam izlemez; yönün doğru olduğunu (aynı yönde döndüğünü) ölç
        a_start = math.atan2(A0[1] - cy, A0[0] - cx); a_end = math.atan2(end["y"] - cy, end["x"] - cx)
        turned = math.degrees((a_end - a_start + math.pi) % (2 * math.pi) - math.pi)
        ok("parmak altındaki nokta parmaklarla aynı yönde döner (saat yönü)", turned > 20, f"noktanın ekranda dönüşü {turned:.1f}° (parmak 60°), son konum {end['x']:.0f},{end['y']:.0f} parmak {fa[0]:.0f},{fa[1]:.0f}")
        sel = await pg.evaluate("__cd.ui.selection")
        ok("hareket sırasında/sonunda hiçbir şey seçilmedi", sel is None, json.dumps(sel))
        await pg.screenshot(path=str(OUT / "02-dondurulmus-yakinlasmis.png"))
        # 2) yalnız sıkıştırma: 3° titreme döndürmez
        c2 = await pg.evaluate(CAM)
        await twist(pg, cdp, cx, cy, 130, 80, 0.3, 0.3 + math.radians(3))
        c3 = await pg.evaluate(CAM)
        ok("yalnız sıkıştırma (3° titreme) kamerayı döndürmez", abs(c3["yaw"] - c2["yaw"]) < 1e-6 and c3["zoom"] > c2["zoom"], f"Δyaw={math.degrees(c3['yaw']-c2['yaw']):.2f}°, zoom {c2['zoom']:.2f}->{c3['zoom']:.2f}")
        # 3) inşa modunda iki parmak: yerleştirme yok, para değişmez
        cash0 = await pg.evaluate("__cd.sim.state.cash"); nb0 = await pg.evaluate("__cd.sim.state.buildings.length")
        await pg.evaluate("__cd.chapterFocus({id:'x', chapter:'ch1', reward:{money:0,xp:0}, focus:'buildHouse'})"); await pg.wait_for_timeout(500)
        mode = await pg.evaluate("__cd.ui.mode")
        await twist(pg, cdp, cx, cy, 80, 110, 0, math.radians(-50))
        await frames(pg, 4)
        st = await pg.evaluate("({cash: __cd.sim.state.cash, n: __cd.sim.state.buildings.length, mode: __cd.ui.mode})")
        ok("inşa modunda iki parmak hareketi bina yerleştirmez, para değişmez", st["cash"] == cash0 and st["n"] == nb0 and st["mode"] == mode, json.dumps({"önce": [cash0, nb0, mode], "sonra": st}))
        await pg.evaluate("__cd.cancelPlace ? __cd.cancelPlace() : __cd.setMode('select')"); await pg.evaluate("__cd.setMode('select')")
        # 4) pusula: başlangıç yönü; arayüz düğmesine dokunma kamerayı oynatmaz
        before = await pg.evaluate(CAM)
        await pg.locator("[data-test=cam-reset-view]").tap()
        for _ in range(60):
            if abs(await pg.evaluate("__cd.renderer.cam.heading")) < 0.01: break
            await frames(pg, 2)
        after = await pg.evaluate(CAM)
        ok("pusula düğmesi başlangıç yönüne döndürür (konum korunur)", abs(await pg.evaluate("__cd.renderer.cam.heading")) < 0.01 and abs(after["tx"] - before["tx"]) < 1e-3 and abs(after["tz"] - before["tz"]) < 1e-3, json.dumps({"önce": before, "sonra": after})[:200])
        # 5) farklı açılarda kamera yerin üstünde, görüntü alınır
        ys = []
        for k, ang in enumerate([35, 80, 140]):
            await twist(pg, cdp, cx, cy, 100, 100, 0, math.radians(ang))
            await frames(pg, 4); ys.append(await pg.evaluate("__cd.renderer.cam.camera.position.y"))
            await pg.screenshot(path=str(OUT / f"03-aci-{k}.png"))
        ok("her dönüş açısında kamera yerin üstünde", all(y > 1 for y in ys), json.dumps([round(y, 1) for y in ys]))
        # 6) kare süresi (yazılım GPU'su): döndürme sırasında ortalama kare aralığı
        f0 = await pg.evaluate("[__cd.renderer.frameNo, performance.now()]")
        await twist(pg, cdp, cx, cy, 100, 100, 0, math.radians(90), steps=40, ms=25)
        f1 = await pg.evaluate("[__cd.renderer.frameNo, performance.now()]")
        fps = (f1[0] - f0[0]) / ((f1[1] - f0[1]) / 1000)
        ok("ölçüm: döndürme sırasında kare hızı kaydedildi (SwiftShader, cihaz değil)", fps > 0, f"{fps:.1f} kare/sn")
        (OUT / "olcum.json").write_text(json.dumps({"rotate_fps_swiftshader": round(fps, 1), "viewport": "844x390@2x"}, indent=1))
        ok("sayfa hatası yok", not errs, "; ".join(errs)[:200])
        await b.close()

        # 7) masaüstü fare: sağ tuşla sürükleme döndürür; sürüklemesiz sağ tık geri/iptal
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await (await b.new_context(viewport={"width": 1280, "height": 720}, locale="tr-TR")).new_page()
        await pg.add_init_script(path=str(ROOT / "tests/e2e/_dismiss_cards.js"))
        await pg.goto(HTML.as_uri() + "?debug=1"); await pg.wait_for_timeout(2000)
        await pg.get_by_role("button", name="Yeni Şehir").first.click(); await pg.wait_for_timeout(2500)
        y0 = await pg.evaluate("__cd.renderer.cam.yaw")
        await pg.mouse.move(640, 360); await pg.mouse.down(button="right")
        for k in range(12): await pg.mouse.move(640 + k * 15, 360); await pg.wait_for_timeout(16)
        await pg.mouse.up(button="right"); await frames(pg, 3)
        y1 = await pg.evaluate("__cd.renderer.cam.yaw")
        ok("masaüstü: sağ tuşla sürükleme kamerayı döndürür", abs(y1 - y0) > 0.5, f"Δyaw={math.degrees(y1-y0):.1f}°")
        await pg.evaluate("__cd.setMode('build')"); await pg.wait_for_timeout(300)
        await pg.mouse.click(640, 360, button="right"); await pg.wait_for_timeout(300)
        ok("masaüstü: sürüklemesiz sağ tık eskisi gibi geri/iptal (inşa modundan çıkar)", await pg.evaluate("__cd.ui.mode") == "select", await pg.evaluate("__cd.ui.mode"))
        await b.close()
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} passed")
    sys.exit(1 if fails else 0)

asyncio.run(main())
