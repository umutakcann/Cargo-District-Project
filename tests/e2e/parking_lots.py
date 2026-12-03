# 2.9 otoparklar ve park araçları (Chromium + SwiftShader, 844x390@2x mobil emülasyon; GERÇEK CİHAZ TESTİ DEĞİLDİR).
#  - "lots" bloklarında otopark katmanları ve model başına tek InstancedMesh araç çizimi var (kutu araba yok)
#  - araç sayısı / çizim çağrısı makul; araçlar asfaltın üstüne oturuyor (örnek y = asfalt üstü)
#  - bir park hücresine yol yapılınca o hücreye değen araçlar gizlenir, kaldırılınca geri gelir
#    TEST KISAYOLU: yol, inşa arayüzü yerine map.tiles doğrudan değiştirilip refreshClearings çağrılarak taklit edilir
#    (yol kurma akışı phase1_city/touch_regression paketlerinde ayrıca test ediliyor).
#  - otopark ekran görüntüsü kaydedilir
# Çalıştırma: npm run build:single && python3 tests/e2e/parking_lots.py [çıktı] [--html dosya]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
args = sys.argv[1:]
HTML = ROOT / "dist-single/index.html"
if "--html" in args:
    i = args.index("--html"); HTML = pathlib.Path(args[i + 1]).resolve(); del args[i:i + 2]
OUT = pathlib.Path(args[0]) if args else ROOT / "screenshots" / "parking_lots"
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

INFO = """() => { const r=__cd.renderer, w=r.world; const cars=[], layers=[]; let boxCars=0;
  r['scene'].traverse(o => { if (o.isInstancedMesh && /^parked-(sedan|suv|hatchback)$/.test(o.name)) cars.push({name:o.name, count:o.count, tris:o.geometry.index.count/3});
    if (o.isInstancedMesh && /^parking-|^park-path/.test(o.name)) layers.push(o.name); });
  const m=new (r.cam.camera.matrixWorld.constructor)(); let minY=1e9, maxY=-1e9;
  r['scene'].traverse(o => { if (o.isInstancedMesh && /^parked-(sedan|suv|hatchback)$/.test(o.name)) for (let i=0;i<o.count;i++){ o.getMatrixAt(i,m); const y=m.elements[13]; minY=Math.min(minY,y); maxY=Math.max(maxY,y);} });
  return {blocks: w.parking.length, cars, layers, minY, maxY}; }"""

PROBE = """() => { const r=__cd.renderer, w=r.world, n=w.map.size;
  // ilk aracın kaydedildiği hücre: decorAt içinde cars- örnekli ağına ait ilk giriş
  for (const [t, arr] of w.decorAt) for (const e of arr) if (/^parked-(sedan|suv|hatchback)$/.test(e.im.name) && w.map.tiles[t]==='lot') return {t, name:e.im.name, i:e.i};
  return null; }"""

SCALE = """([name,i]) => { let im=null; __cd.renderer['scene'].traverse(o => { if (o.name===name) im=o; });
  const m=new (__cd.renderer.cam.camera.matrixWorld.constructor)(); im.getMatrixAt(i,m); return Math.hypot(m.elements[0],m.elements[1],m.elements[2]); }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await (await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")).new_page()
        await pg.add_init_script(path=str(ROOT / "tests/e2e/_dismiss_cards.js"))
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(HTML.as_uri() + "?debug=1"); await pg.wait_for_timeout(2000)
        await pg.get_by_role("button", name="Yeni Şehir").first.click(); await pg.wait_for_timeout(2500)
        info = await pg.evaluate(INFO)
        total = sum(c["count"] for c in info["cars"])
        ok("otopark blokları var", info["blocks"] >= 3, f"blok={info['blocks']}")
        ok("otopark katmanları (asfalt/çizgi/kaldırım/yeşil)", {"parking-asphalt", "parking-marks", "parking-sidewalk", "parking-green"} <= set(info["layers"]), ",".join(sorted(set(info["layers"]))))
        ok("araçlar model başına tek örnekli çizim (sedan/suv/hatchback)", len(info["cars"]) == 3 and total > 30, json.dumps(info["cars"]))
        ok("uzak LOD kullanılıyor (araç başına ≤ 600 üçgen)", all(c["tris"] <= 600 for c in info["cars"]), "")
        ok("araçlar asfalt üstüne oturuyor (örnek y = asfalt üstü 0.016; model tekerleri y=0)", abs(info["minY"] - 0.016) < 1e-6 and abs(info["maxY"] - 0.016) < 1e-6, f"{info['minY']}..{info['maxY']}")
        pr = await pg.evaluate(PROBE)
        ok("park aracı hücre kaydı var", pr is not None, json.dumps(pr))
        if pr:
            s0 = await pg.evaluate(SCALE, [pr["name"], pr["i"]])
            await pg.evaluate("(t) => { const w=__cd.renderer.world; w.map.tiles[t]='road'; w.refreshClearings(__cd.sim.buildings ?? []); }", pr["t"])
            s1 = await pg.evaluate(SCALE, [pr["name"], pr["i"]])
            await pg.evaluate("(t) => { const w=__cd.renderer.world; w.map.tiles[t]='lot'; w.refreshClearings(__cd.sim.buildings ?? []); }", pr["t"])
            s2 = await pg.evaluate(SCALE, [pr["name"], pr["i"]])
            ok("hücreye yol yapılınca araç gizlenir, kaldırılınca geri gelir", s0 > 0.1 and s1 < 1e-6 and abs(s2 - s0) < 1e-6, f"{s0:.3f} → {s1:.3f} → {s2:.3f}")
        await pg.evaluate("__cd.updateSettings({quality:'high', weather:false, dayNight:false})")
        for k, (x, z) in enumerate([(31, 31.5), (20.5, 41.5), (51, 41.5)]):
            await pg.evaluate("([x,z]) => { const c=__cd.renderer.cam; c.reset(x,z,true); c.zoomTo(7); }", [x, z]); await pg.wait_for_timeout(1800)
            await pg.screenshot(path=str(OUT / f"otopark_{k}.png"))
        ok("sayfa hatası yok", not errs, "; ".join(errs)[:200])
        await b.close()
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} passed")
    sys.exit(1 if fails else 0)

asyncio.run(main())
