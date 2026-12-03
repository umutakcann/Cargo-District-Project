# 2.8 su görünümü — çok kareli kontrol (Chromium + SwiftShader; yazılım GPU'su, GERÇEK CİHAZ/GPU TESTİ DEĞİLDİR).
# Deniz, kanal, gölet ve havuz için: kamera suyun üstüne getirilir, iki farklı kamera yönünde, belirli kare aralığıyla
# iki görüntü alınır ve su bölgesindeki piksel farkı ölçülür.
#  - oyun çalışırken: fark > eşik (yüzey/ışık deseni hareket ediyor; tek ekran görüntüsü değil)
#  - duraklatınca: fark ≈ 0 (su ortam saatine bağlı, duraklatmada durur)
#  - azaltılmış hareket: fark ≈ 0
# Bu ölçüm hareketin VARLIĞINI kanıtlar; estetik kaliteyi veya telefon GPU maliyetini ölçmez.
# Çalıştırma: npm run build:single && python3 tests/e2e/water_motion.py [çıktı] [--html dosya]
import asyncio, sys, json, pathlib, io
from playwright.async_api import async_playwright
from PIL import Image, ImageChops, ImageStat

ROOT = pathlib.Path(__file__).resolve().parents[2]
args = sys.argv[1:]
HTML = ROOT / "dist-single/index.html"
if "--html" in args:
    i = args.index("--html"); HTML = pathlib.Path(args[i + 1]).resolve(); del args[i:i + 2]
OUT = pathlib.Path(args[0]) if args else ROOT / "screenshots" / "water_motion"
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

FIND = """(kind) => { const r=__cd.renderer, w=r.world.water; const mat=w[kind]; let hit=null;
  r['scene'].traverse(o => { if (hit || !o.isMesh) return; const ms=Array.isArray(o.material)?o.material:[o.material];
    if (!ms.includes(mat) && !(kind==='pond' && ms.includes(w.pondDepth))) return;
    const m=new o.matrixWorld.constructor(); const p=new (r.cam.camera.position.constructor)();
    // örnekli ağlarda kameranın erişebildiği alana (sınırlara kıstırılmış hedef) en yakın örnek: kenardaki deniz ortalanamaz
    if (o.isInstancedMesh) { if (!o.count) return; const cam=r.cam, bd=cam['bounds']; let best=Infinity;
      for (let i=0;i<o.count;i++){ o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); const q=new (r.cam.camera.position.constructor)().setFromMatrixPosition(m);
        const cx=Math.min(bd.max,Math.max(bd.min,q.x)), cz=Math.min(bd.max,Math.max(bd.min,q.z)); const d=Math.hypot(q.x-cx,q.z-cz)*100+Math.hypot(q.x-__cd.sim.map.size/2,q.z-__cd.sim.map.size/2)*.01;
        if (d<best){best=d;p.copy(q);} } }
    // tek büyük yüzey (deniz): sınır kutusunda harita merkezine en yakın nokta, kenardan 1,5 birim içeride
    else { o.geometry.computeBoundingBox(); const bb=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); const c=__cd.sim.map.size/2;
      const cl=(v,a,b)=>Math.min(b,Math.max(a,v)); p.set(cl(c,bb.min.x+1.5,bb.max.x-1.5),(bb.min.y+bb.max.y)/2,cl(c,bb.min.z+1.5,bb.max.z-1.5));
      // 3.4 doğal kıyı: deniz düzlemi kıyının kara tarafına da uzanır (orada gölgelendiricide kesilir); su noktası rıhtım önü
      const co=r.world.coast; if (co) p.set(co.spec.quayX+1.5, p.y, (co.spec.z0+co.spec.z1)/2); }
    hit={x:p.x, y:p.y, z:p.z}; });
  return hit; }"""

async def frames(pg, n):
    f0 = await pg.evaluate("__cd.renderer.frameNo")
    for _ in range(600):
        if await pg.evaluate("__cd.renderer.frameNo") >= f0 + n: return
        await pg.wait_for_timeout(50)

async def settle_cam(pg):
    """Kamera kayması/yakınlaşması bitene kadar bekle: ölçülen fark kamera hareketi değil, su olmalı."""
    for _ in range(200):
        if await pg.evaluate("(() => { const c=__cd.renderer.cam; return Math.abs(c.zoom-c['zoomGoal'])<1e-3 && c.target.distanceTo(c.targetGoal)<1e-3 && Math.abs(c.yaw-c['yawGoal'])<1e-3; })()"): break
        await pg.wait_for_timeout(100)
    await frames(pg, 4)

async def shot(pg, clip):
    return Image.open(io.BytesIO(await pg.screenshot(clip=clip))).convert("RGB")

def grass(img):
    """Çim yeşili piksel oranı (deniz kırpımında zemin suyu delip görünürse artar)."""
    px = list(img.getdata())
    return sum(1 for r, g, b in px if g > 140 and r < 150 and b < 110 and g > r + 25) / len(px)

def diff(a, b):
    return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="tr-TR")
        pg = await ctx.new_page(); await pg.add_init_script(path=str(ROOT / "tests/e2e/_dismiss_cards.js")); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(HTML.as_uri() + "?debug=1"); await pg.wait_for_timeout(2000)
        await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(2500)
        await pg.evaluate("__cd.updateSettings({quality:'high', weather:false, dayNight:false, cityLife:false})")
        await pg.evaluate("if (__cd.ui.paused) __cd.togglePause()")
        report = {}
        for kind in ["sea", "canal", "pond", "pool"]:
            pos = await pg.evaluate(FIND, kind)
            if not pos:
                ok(f"{kind}: sahnede bulundu", False, "yok"); continue
            for yaw_i, yaw in enumerate([0, 1]):
                await pg.evaluate("([x,z,k]) => { const c=__cd.renderer.cam; c.reset(x, z, true); c.zoomTo(5); for (let i=0;i<k;i++) __cd.rotate(1); }", [pos["x"], pos["z"], yaw])
                await settle_cam(pg)
                c = await pg.evaluate("([x,y,z]) => { const V=__cd.renderer.cam.camera.position.constructor; return __cd.renderer.project(new V(x,y,z)); }", [pos["x"], pos["y"], pos["z"]])
                cw, ch = (28, 20) if kind == "pool" else (80, 60)
                clip = {"x": min(844 - cw, max(0, c["x"] - cw / 2)), "y": min(390 - ch, max(0, c["y"] - ch / 2)), "width": cw, "height": ch}
                cam0 = await pg.evaluate("(() => { const c=__cd.renderer.cam; return [c.zoom, c.target.x, c.target.z, c.yaw]; })()")
                a = await shot(pg, clip); await frames(pg, 20); bb = await shot(pg, clip)
                cam1 = await pg.evaluate("(() => { const c=__cd.renderer.cam; return [c.zoom, c.target.x, c.target.z, c.yaw]; })()")
                run = diff(a, bb)
                if kind == "sea":
                    # dalga çukuru zemin düzleminin altına inerse yeşil zemin suyun üstünde görünür (2.7.0 hatası)
                    gs = [grass(a), grass(bb)]
                    for _ in range(4):
                        await frames(pg, 9); gs.append(grass(await shot(pg, clip)))
                    ok(f"sea (yön {yaw_i}): dalga çukurunda zemin suyun üstüne çıkmaz (6 kare)", max(gs) < 0.02, json.dumps([round(g, 3) for g in gs]))
                ok(f"{kind} (yön {yaw_i}): ölçüm sırasında kamera sabit (fark kamera hareketinden değil)", max(abs(u - v) for u, v in zip(cam0, cam1)) < 1e-4, json.dumps([cam0, cam1]))
                inview = 0 <= c["x"] <= 844 and 0 <= c["y"] <= 390
                ok(f"{kind} (yön {yaw_i}): su noktası ekranda", inview, json.dumps(c))
                await pg.evaluate("if (!__cd.ui.paused) __cd.togglePause()"); await frames(pg, 4)
                pa = await shot(pg, clip); await frames(pg, 20); pb = await shot(pg, clip)
                paused = diff(pa, pb)
                await pg.evaluate("if (__cd.ui.paused) __cd.togglePause()")
                big = await pg.screenshot()
                (OUT / f"{kind}_yaw{yaw_i}.png").write_bytes(big)
                a.resize((240, 180)).save(OUT / f"{kind}_yaw{yaw_i}_t0.png"); bb.resize((240, 180)).save(OUT / f"{kind}_yaw{yaw_i}_t1.png")
                report[f"{kind}_{yaw_i}"] = {"run": round(run, 2), "paused": round(paused, 3), "at": pos, "screen": c}
                ok(f"{kind} (yön {yaw_i}): çalışırken su bölgesi kareler arasında değişir", run > 0.4, f"ort. piksel farkı {run:.2f}")
                ok(f"{kind} (yön {yaw_i}): duraklatınca su durur", paused < 0.15, f"ort. piksel farkı {paused:.3f}")
        # azaltılmış hareket: deniz sabit
        await pg.evaluate("__cd.updateSettings({reducedMotion:true})"); await frames(pg, 10)
        pos = await pg.evaluate(FIND, "sea")
        if pos:
            await pg.evaluate("([x,z]) => { const c=__cd.renderer.cam; c.reset(x, z, true); c.zoomTo(5); }", [pos["x"], pos["z"]]); await settle_cam(pg)
            c = await pg.evaluate("([x,y,z]) => { const V=__cd.renderer.cam.camera.position.constructor; return __cd.renderer.project(new V(x,y,z)); }", [pos["x"], pos["y"], pos["z"]])
            clip = {"x": min(844 - 80, max(0, c["x"] - 40)), "y": min(390 - 60, max(0, c["y"] - 30)), "width": 80, "height": 60}
            a = await shot(pg, clip); await frames(pg, 20); bb = await shot(pg, clip)
            ok("azaltılmış hareket: deniz sabit kalır", diff(a, bb) < 0.15, f"{diff(a, bb):.3f}")
        ok("sayfa hatası yok", not errs, "; ".join(errs)[:200])
        (OUT / "water_report.json").write_text(json.dumps(report, indent=1))
        await b.close()
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} passed")
    sys.exit(1 if fails else 0)

asyncio.run(main())
