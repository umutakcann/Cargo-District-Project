# 3.4 dünya: doğal kıyı + hareketli deniz, bulut gölgeleri, gerçek modelli yayalar, Tripo apartmanlar
# (Chromium + SwiftShader yazılım GPU'su, 896x414 @2x mobil emülasyon; GERÇEK CİHAZ TESTİ DEĞİLDİR).
#  - kıyı: kumsal, kayalar, palmiyeler, fener, 5 tekne sahnede; deniz yüzeyi zeminin doğu kenarına kadar
#  - kumsalda su çizgisi oyun akarken piksel olarak değişir, duraklatınca durur; dalga çukurunda çim görünmez
#  - tekneler oyun akarken ilerler, duraklatınca durur; fener ışığı gece açık, gündüz kapalı
#  - bulut gölgeleri oyun yakınlığında (zoom 6) görünür ve kayar; duraklatınca durur; hava efektleri kapalıyken yok
#  - yayalar: 8 karakter modeli (örnekli), yürürken kare (animasyon) ilerler; ekranda yaya pikselleri var
#  - yüksek grafikte Tripo apartmanlar sahnede; düşük grafikte kutu apartmanlar (model yok)
#  TEST KISAYOLLARI: yakın görüntüler için kamera sınırı ve projeksiyon elle ayarlanır (oyuncu bu kadar yaklaşamaz /
#  denize kayamaz); havayı sabitlemek için weather.forced (yalnız ?debug=1); gece için dayNight önizleme saati
#  (previewHour) kullanılır.
# Çalıştırma: npm run build:single && python3 tests/e2e/world_v34.py [çıktı] [--html dosya]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
args = sys.argv[1:]
HTML = ROOT / "dist-single/index.html"
if "--html" in args:
    i = args.index("--html"); HTML = pathlib.Path(args[i + 1]).resolve(); del args[i:i + 2]
OUT = pathlib.Path(args[0]) if args else ROOT / "screenshots" / "world_v34"
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

async def frames(pg, n):
    f0 = await pg.evaluate("__cd.renderer.frameNo")
    while await pg.evaluate("__cd.renderer.frameNo") < f0 + n: await pg.wait_for_timeout(30)

async def shot(pg, clip):
    return await pg.screenshot(clip=clip)

def diff(a, b):
    from PIL import Image, ImageChops
    import io
    A = Image.open(io.BytesIO(a)).convert("RGB"); B = Image.open(io.BytesIO(b)).convert("RGB")
    h = ImageChops.difference(A, B).histogram()
    tot = sum(i * v for i, v in enumerate(h[:256])) + sum(i * v for i, v in enumerate(h[256:512])) + sum(i * v for i, v in enumerate(h[512:]))
    return tot / (A.size[0] * A.size[1] * 3)

def green(png):
    from PIL import Image
    import io
    im = Image.open(io.BytesIO(png)).convert("RGB").resize((80, 40)); px = list(im.getdata())
    return sum(1 for r, g, b in px if g > 120 and g > r * 1.25 and g > b * 1.4) / len(px)

CAM = "([x,z,zm]) => { const c=__cd.renderer.cam; c['bounds'].min=-400; c['bounds'].max=400; c.reset(x,z,true); c.zoom=zm; c.zoomGoal=zm; c.resize(); }"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await (await b.new_context(viewport={"width": 896, "height": 414}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")).new_page()
        await pg.add_init_script(path=str(ROOT / "tests/e2e/_dismiss_cards.js"))
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(HTML.as_uri() + "?debug=1")
        await pg.get_by_role("button", name="Yeni Şehir").first.click()
        await pg.wait_for_function("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2", timeout=60000)
        await pg.evaluate("__cd.updateSettings({quality:'high', weather:false, dayNight:false, cityLife:true, crowd:'normal'})")
        await pg.wait_for_function("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2", timeout=60000); await frames(pg, 3)
        await pg.evaluate("document.querySelectorAll('.float-labels, .map-label').forEach(e=>e.style.visibility='hidden')")
        c = await pg.evaluate("""(()=>{ const w=__cd.renderer.world, c=w.coast; if(!c) return null; const names=[]; c.root.traverse(o=>names.push(o.name));
          let sea=null; w.root.traverse(o=>{ if(o.name==='sea'){ o.geometry.computeBoundingBox(); const bb=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); sea={x0:bb.min.x,x1:bb.max.x,z0:bb.min.z,z1:bb.max.z}; } });
          return {spec:c.spec, palms:c.palms.length, rocks:c.rocks.length, lh:c.lighthouse, boats:c.boats.map(b=>b.model), names:[...new Set(names)], sea, n:w.map.size}; })()""")
        ok("kıyı sahnede: kumsal, kayalar, palmiyeler, fener, 5 tekne", c and {"coast-beach", "coast-rocks", "prop-lighthouse"} <= set(c["names"]) and c["palms"] > 10 and len(c["boats"]) == 5, json.dumps({k: c[k] for k in ("palms", "rocks", "boats")}) if c else "yok")
        ok("deniz zeminin doğu kenarına ve haritanın kuzey/güneyinin ötesine uzanır", c and c["sea"]["x1"] > c["n"] + 150 and c["sea"]["z0"] < -100 and c["sea"]["z1"] > c["n"] + 100, json.dumps(c and c["sea"]))
        await pg.evaluate("if (__cd.ui.paused) __cd.togglePause()")
        # kumsal: kıyı çizgisinin ilk burnu (rıhtımdan uzak)
        bz = c["spec"]["z1"] + 22
        bx = await pg.evaluate("(z) => { const c=__cd.renderer.world.coast, s=c.spec; let o=0; for (const t of [[2.6,0.081,1.3],[1.25,0.197,0.4],[0.45,0.53,2.1]]) o+=t[0]*Math.sin(t[1]*z+t[2]); return s.quayX + o; }", bz)
        await pg.evaluate(CAM, [bx, bz, 1.6]); await frames(pg, 4)
        clip = {"x": 300, "y": 120, "width": 300, "height": 180}
        a = await shot(pg, clip); await frames(pg, 24); bb = await shot(pg, clip)
        run = diff(a, bb)
        gs = [green(a), green(bb)]
        await pg.screenshot(path=str(OUT / "kumsal_yakin.png"))
        await pg.evaluate("__cd.togglePause()"); await frames(pg, 3)
        a2 = await shot(pg, clip); await frames(pg, 10); b2 = await shot(pg, clip)
        paused = diff(a2, b2)
        await pg.evaluate("__cd.togglePause()")
        ok("kumsalda su çizgisi/köpük oyun akarken değişir", run > 0.5, f"ort. piksel farkı {run:.2f}")
        ok("duraklatınca deniz ve kumsal durur", paused < 0.15, f"{paused:.3f}")
        # açık deniz: dalga çukurunda çim görünmez
        await pg.evaluate(CAM, [c["spec"]["quayX"] + 10, bz, 3]); await frames(pg, 4)
        sea_clip = {"x": 250, "y": 100, "width": 400, "height": 220}
        gl = []
        for _ in range(5):
            gl.append(green(await shot(pg, sea_clip))); await frames(pg, 9)
        ok("açık denizde dalga çukurunda çim görünmez (5 kare)", max(gl) < 0.02, json.dumps([round(g, 3) for g in gl]))
        # tekneler
        bp = lambda: pg.evaluate("__cd.renderer.world.coast.boats.map(b=>[b.obj.position.x,b.obj.position.z])")
        p0 = await bp(); await frames(pg, 20); p1 = await bp()
        mv = [((x1 - x0) ** 2 + (z1 - z0) ** 2) ** 0.5 for (x0, z0), (x1, z1) in zip(p0, p1)]
        ok("tekneler oyun akarken ilerler", min(mv) > 0.01, json.dumps([round(m, 3) for m in mv]))
        await pg.evaluate("__cd.togglePause()"); await frames(pg, 2); q0 = await bp(); await frames(pg, 10); q1 = await bp()
        await pg.evaluate("__cd.togglePause()")
        ok("duraklatınca tekneler durur", q0 == q1, "")
        ship = (await pg.evaluate("__cd.renderer.world.coast.boats[0].obj.position.toArray()"))
        await pg.evaluate(CAM, [ship[0], ship[2], 5]); await frames(pg, 4)
        await pg.screenshot(path=str(OUT / "konteyner_gemisi.png"))
        await pg.evaluate(CAM, [c["spec"]["quayX"] - 4, (c["spec"]["z0"] + c["spec"]["z1"]) / 2, 14]); await frames(pg, 4)
        await pg.screenshot(path=str(OUT / "liman_kiyi_genel.png"))
        lh = c["lh"]
        await pg.evaluate(CAM, [lh["x"] + 1, lh["z"], 4]); await frames(pg, 4)
        beam_day = await pg.evaluate("__cd.renderer.world.coast.root.getObjectByName('lighthouse-beam').visible")
        await pg.screenshot(path=str(OUT / "fener_gunduz.png"))
        await pg.evaluate("__cd.updateSettings({dayNight:true})"); await pg.evaluate("__cd.renderer.previewHour = 23"); await frames(pg, 30)
        beam_night = await pg.evaluate("__cd.renderer.world.coast.root.getObjectByName('lighthouse-beam').visible")
        await pg.screenshot(path=str(OUT / "fener_gece.png"))
        await pg.evaluate("__cd.renderer.previewHour = null; __cd.updateSettings({dayNight:false})"); await frames(pg, 4)
        ok("fener ışığı gece açık, gündüz kapalı", (not beam_day) and beam_night, f"gündüz={beam_day} gece={beam_night}")

        # bulut gölgeleri (oyun yakınlığı)
        await pg.evaluate("__cd.updateSettings({weather:true})"); await frames(pg, 3)
        await pg.evaluate("__cd.renderer.weather.forced = {kind:'cloudy', cover:0.75, rain:0}")
        await pg.evaluate(CAM, [36, 36, 6]); await frames(pg, 30)
        s0 = await pg.evaluate("__cd.renderer.weather.cloudState()")
        await frames(pg, 30)
        s1 = await pg.evaluate("__cd.renderer.weather.cloudState()")
        ok("bulut gölgeleri zoom 6'da görünür (bulut kümeleri gizli)", s1["shadow"] > 0.12 and all(x["shadow"] for x in s1["clouds"]) and not any(x["visible"] for x in s1["clouds"]), f"gölge={s1['shadow']:.2f}")
        ok("bulutlar ve gölgeleri rüzgârla kayar", s1["drift"] > s0["drift"] + 0.05, f"{s0['drift']:.2f} → {s1['drift']:.2f}")
        full = {"x": 0, "y": 0, "width": 896, "height": 414}
        await pg.screenshot(path=str(OUT / "bulut_golgesi_zoom6.png"))
        await pg.evaluate("__cd.togglePause()"); await frames(pg, 3)
        d0 = (await pg.evaluate("__cd.renderer.weather.cloudState()"))["drift"]; await frames(pg, 10); d1 = (await pg.evaluate("__cd.renderer.weather.cloudState()"))["drift"]
        await pg.evaluate("__cd.togglePause()")
        ok("duraklatınca bulutlar durur", d0 == d1, "")
        await pg.evaluate(CAM, [36, 36, 20]); await frames(pg, 30)
        s2 = await pg.evaluate("__cd.renderer.weather.cloudState()")
        ok("uzaklaşınca bulut katmanı görünür", s2["opacity"] > 0.25 and any(x["visible"] for x in s2["clouds"]), f"opaklık={s2['opacity']:.2f}")
        await pg.screenshot(path=str(OUT / "bulutlar_zoom22.png"))
        await pg.evaluate("__cd.updateSettings({weather:false})"); await frames(pg, 3)
        off = await pg.evaluate("__cd.renderer.weather.root.visible")
        ok("hava efektleri kapalıyken bulut/gölge yok", off is False, "")

        # yayalar
        w = await pg.evaluate("""(()=>{ const a=__cd.renderer['ambient'], f=a['figs']; return {models:f.meshes.map(m=>m.name), count:f.count, vis:a.visiblePeds}; })()""")
        # 3.7: 5 Tripo karakteri (erkek, kadın, çocuk, yaşlı erkek, yaşlı kadın); düşük kalitede 4
        ok("yayalar gerçek karakter modelleriyle çiziliyor (3.7: 5 Tripo karakteri)", len(w["models"]) in (4, 5) and all(n.startswith("walker-") for n in w["models"]) and w["count"] > 10, json.dumps(w))
        fr = "(()=>{ const f=__cd.renderer['ambient']['figs']; return Array.from({length:8},(_,i)=>f.frameOf(i)); })()"
        f0 = await pg.evaluate(fr); await frames(pg, 6); f1 = await pg.evaluate(fr)
        ok("yürüyen yayaların animasyon karesi ilerler", sum(1 for x, y in zip(f0, f1) if abs(x - y) > 1e-3) >= 4, json.dumps([round(x, 2) for x in f1]))
        # görünür bir mahalle yayasının yakın görüntüsü
        pp = await pg.evaluate("(()=>{ const a=__cd.renderer['ambient']; for (let i=0;i<40;i++){ const p=a.pedPos(i); if(p) return p; } return null; })()")
        if pp:
            await pg.evaluate(CAM, [pp["x"], pp["z"], 1.4]); await frames(pg, 4)
            await pg.screenshot(path=str(OUT / "yaya_yakin.png"))
        # apartmanlar
        apt_hi = await pg.evaluate("(()=>{ let n=0; __cd.renderer.world.root.traverse(o=>{ if(o.name==='prop-apt_a') n=o.count; }); return n; })()")
        ok("yüksek grafikte Tripo apartmanlar sahnede", apt_hi >= 10, f"{apt_hi} bina")
        ap = await pg.evaluate("(()=>{ const d=__cd.renderer.world.map.decor.find(d=>d.kind==='apartment'&&d.lod>=0.4); return [d.x,d.y]; })()")
        await pg.evaluate(CAM, [ap[0], ap[1], 3]); await frames(pg, 4)
        await pg.screenshot(path=str(OUT / "apartmanlar_yuksek.png"))
        await pg.evaluate("__cd.updateSettings({quality:'low'})")
        await pg.wait_for_function("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2", timeout=60000); await frames(pg, 3)
        apt_lo = await pg.evaluate("(()=>{ let n=0; __cd.renderer.world.root.traverse(o=>{ if(o.name==='prop-apt_a') n++; }); return n; })()")
        lo_w = await pg.evaluate("__cd.renderer['ambient']['figs'].meshes.length")
        ok("düşük grafikte Tripo apartman yok (kutu apartman), yaya 4 model", apt_lo == 0 and lo_w == 4, f"apt={apt_lo} yaya modeli={lo_w}")
        ok("sayfa hatası yok", not errs, "; ".join(errs)[:300])
        await b.close()
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} passed")
    sys.exit(1 if fails else 0)

asyncio.run(main())
