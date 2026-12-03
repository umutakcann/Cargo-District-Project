# 3.3/3.4 Canlı Şehir + sevkiyat takibi + hareketli trafik (Chromium + SwiftShader, 896x414 @2x mobil emülasyon;
# GERÇEK CİHAZ TESTİ DEĞİLDİR).
#  - sözleşme ARAYÜZDEN kabul edilir ve araç ARAYÜZDEN atanır (Sözleşmeler → Kabul et → Aktif → Ata)
#  - Şirket → Canlı Şehir: sevkiyat kartı görünür; kaynak / araç / hedef düğmeleri haritada doğru nesneyi seçer,
#    paneli kapatır ve bilgi kartını açar; araç bilgi kartında aynı yolculuk kartı vardır
#  - trafik: model başına tek InstancedMesh (sedan/suv/hatchback), her araç bir yol hücresinde, sağ şeritte,
#    park araçlarıyla aynı ölçekte; duraklatınca durur
#  - teslimat sırasında (araç yüklü, hedefe giderken) kaydet → sayfayı yeniden yükle → Devam et: sözleşme,
#    araç durumu, yük ve konum aynı; oyun sürünce teslimat tamamlanır
#    TEST KISAYOLU: kayıt __cd.saveNow('manual') ile alınır (kaydet düğmesi akışı save_slots paketinde test edilir);
#    teslimata kadar beklemeyi kısaltmak için hız 4× seçilir (oyuncunun da seçebildiği hız)
#  - ekran görüntüleri: Canlı Şehir, araç kartı, trafik yakın inceleme (yakın görüntü TEST KISAYOLU: projeksiyon
#    oyuncu sınırının altına elle küçültülür)
# Çalıştırma: npm run build:single && python3 tests/e2e/living_city.py [çıktı] [--html dosya]
import asyncio, sys, json, pathlib, math
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
args = sys.argv[1:]
HTML = ROOT / "dist-single/index.html"
if "--html" in args:
    i = args.index("--html"); HTML = pathlib.Path(args[i + 1]).resolve(); del args[i:i + 2]
OUT = pathlib.Path(args[0]) if args else ROOT / "screenshots" / "living_city"
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

async def frames(pg, n):
    f0 = await pg.evaluate("__cd.renderer.frameNo")
    while await pg.evaluate("__cd.renderer.frameNo") < f0 + n: await pg.wait_for_timeout(30)

TRAFFIC = """() => { const r=__cd.renderer, map=r.world.map, n=map.size; const out={meshes:[], cars:[], parkedScale:null};
  const m=new (r.cam.camera.matrixWorld.constructor)();
  r['scene'].traverse(o => {
    if (o.isInstancedMesh && /^traffic-(sedan|suv|hatchback)$/.test(o.name)) { out.meshes.push({name:o.name, count:o.count, tris:o.geometry.index ? o.geometry.index.count/3 : o.geometry.attributes.position.count/3});
      for (let i=0;i<o.count;i++){ o.getMatrixAt(i,m); const e=m.elements; const x=e[12], y=e[13], z=e[14];
        const tx=Math.floor(x), tz=Math.floor(z); const sc=Math.hypot(e[0],e[1],e[2]), dx=e[0]/sc, dz=e[2]/sc; out.cars.push({model:o.name.slice(8), x, y, z, scale:sc, lane:Math.abs(((x%1)-0.5)*(-dz)+((z%1)-0.5)*dx), road: map.tiles[tz*n+tx]==='road'}); } }
    if (o.isInstancedMesh && o.name==='parked-sedan' && out.parkedScale===null && o.count) { o.getMatrixAt(0,m); out.parkedScale=Math.hypot(m.elements[0],m.elements[1],m.elements[2]); }
  });
  return out; }"""

STATE = """(id) => { const s=__cd.sim, c=s.state.contracts.find(c=>c.id===id); const v=c && c.vehicleId ? s.vehicle(c.vehicleId) : null;
  return {c: c && {status:c.status, delivered:c.delivered, vehicleId:c.vehicleId}, v: v && {id:v.id, state:v.state, cargo:v.cargo, product:v.cargoProduct, x:v.pos.x, y:v.pos.y, contractId:v.contractId},
    day: s.state.time?.day ?? null, cash: s.state.cash}; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 896, "height": 414}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")
        pg = await ctx.new_page()
        await pg.add_init_script(path=str(ROOT / "tests/e2e/_dismiss_cards.js"))
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(HTML.as_uri() + "?debug=1")
        await pg.get_by_role("button", name="Yeni Şehir").first.click()
        await pg.wait_for_function("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2", timeout=60000)
        await pg.wait_for_timeout(1500)

        # boş durum
        await pg.get_by_role("button", name="Şirket", exact=True).click(); await pg.wait_for_timeout(600)
        empty = await pg.locator(".living-district").inner_text()
        ok("Canlı Şehir varsayılan sekme; aktif iş yokken sözleşmelere yönlendirir", "Henüz aktif sevkiyat yok" in empty, "")
        await pg.get_by_role("button", name="Sözleşmelere git").last.click(); await pg.wait_for_timeout(500)
        ok("'Sözleşmelere git' sözleşme panelini açar", await pg.evaluate("__cd.ui.panel") == "contracts", await pg.evaluate("__cd.ui.panel"))

        # arayüzden kabul + ata
        cid = await pg.evaluate("__cd.sim.state.contracts.find(c=>c.status==='open').id")
        await pg.get_by_role("button", name="Kabul et").first.click(); await pg.wait_for_timeout(600)
        await pg.get_by_role("tab", name="Aktif").first.click(); await pg.wait_for_timeout(400)
        assign = pg.locator(".assign button:not([disabled])", has_text="Ata").first
        if await assign.count() == 0:
            # kart kapalıysa aç
            await pg.locator(f"[data-contract='{cid}'], .contract-card").first.click(); await pg.wait_for_timeout(400)
        await pg.locator(".assign button:not([disabled])", has_text="Ata").first.click(); await pg.wait_for_timeout(600)
        st = await pg.evaluate(STATE, cid)
        ok("sözleşme arayüzden kabul edildi ve araç atandı", st["c"] and st["c"]["vehicleId"] and st["c"]["status"] in ("accepted", "in_transit"), json.dumps(st))
        vid = st["c"]["vehicleId"]
        src, dst = await pg.evaluate("(id)=>{const c=__cd.sim.state.contracts.find(c=>c.id===id); return [c.sourceId,c.destId];}", cid)

        async def open_district():
            await pg.evaluate("__cd.setPanel('none')"); await pg.wait_for_timeout(200)
            await pg.get_by_role("button", name="Şirket", exact=True).click(); await pg.wait_for_timeout(500)
            await pg.get_by_role("tab", name="Canlı Şehir").or_(pg.get_by_role("button", name="Canlı Şehir")).first.click(); await pg.wait_for_timeout(400)

        await open_district()
        card = pg.locator(f".journey-card[data-journey='{cid}']")
        ok("aktif sevkiyat kartı görünüyor", await card.count() == 1, "")
        await pg.screenshot(path=str(OUT / "canli_sehir.png"))
        await card.scroll_into_view_if_needed(); await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(OUT / "canli_sehir_sevkiyat.png"))
        btn = card.locator(".journey-route button")
        sizes = await btn.evaluate_all("bs => bs.map(b => { const r=b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })")
        ok("yolculuk düğmeleri en az 44 px", len(sizes) == 3 and all(w >= 44 and h >= 44 for w, h in sizes), json.dumps(sizes))
        overflow = await pg.evaluate("(()=>{ const el=document.querySelector('.living-district'); return el.scrollWidth - el.clientWidth; })()")
        ok("Canlı Şehir yatayda taşmıyor", overflow <= 1, f"{overflow}px")

        for k, (label, want) in enumerate([("kaynak", {"type": "building", "id": src}), ("araç", {"type": "vehicle", "id": vid}), ("hedef", {"type": "building", "id": dst})]):
            if k: await open_district()
            await pg.locator(f".journey-card[data-journey='{cid}'] .journey-route button").nth(k).click(); await pg.wait_for_timeout(700)
            sel = await pg.evaluate("({sel: __cd.ui.selection, info: __cd.ui.infoOpen, panel: __cd.ui.panel})")
            ok(f"'{label}' düğmesi doğru nesneyi seçer, paneli kapatır, kartı açar", sel["sel"] == want and sel["info"] and sel["panel"] == "none", json.dumps(sel))
            if label == "araç":
                await frames(pg, 6)
                ok("araç bilgi kartında aynı yolculuk kartı var", await pg.locator(f".journey-card[data-journey='{cid}']").count() == 1, "")
                await pg.screenshot(path=str(OUT / "arac_bilgi_karti.png"))
        await pg.evaluate("__cd.select(null)")

        # trafik
        tr = await pg.evaluate(TRAFFIC)
        cars = tr["cars"]
        ok("trafik: model başına tek örnekli çizim (sedan/suv/hatchback)", sorted(m["name"] for m in tr["meshes"]) == ["traffic-hatchback", "traffic-sedan", "traffic-suv"] and len(cars) >= 5, json.dumps(tr["meshes"]))
        ok("trafik: her araç yol hücresinde", cars and all(c["road"] for c in cars), f"{sum(c['road'] for c in cars)}/{len(cars)}")
        ok("trafik: tekerler asfalt üstünde (y=0.04 = asfalt üst yüzü; model tekerleri y=0)", all(abs(c["y"] - 0.04) < 1e-6 for c in cars), f"{min(c['y'] for c in cars)}..{max(c['y'] for c in cars)}")
        sed = [c["scale"] for c in cars if c["model"] == "sedan"]
        ok("trafik sedan ölçeği park sedanıyla aynı", tr["parkedScale"] and sed and all(abs(s - tr["parkedScale"]) < 1e-3 for s in sed), f"trafik={sed[:1]} park={tr['parkedScale']}")
        # sağ şerit: hücre merkezinden ~0.2 sapma (kavşak dönüşleri hariç tutmak için ortanca)
        offs = sorted(c["lane"] for c in cars)
        med = offs[len(offs) // 2]
        ok("trafik: şerit kayması yol ortasından ~0.2 hücre (sağ şerit)", 0.12 < med < 0.28, f"ortanca {med:.3f}")
        await pg.evaluate("__cd.togglePause()"); await frames(pg, 2)
        a = await pg.evaluate(TRAFFIC); await frames(pg, 8); b2 = await pg.evaluate(TRAFFIC)
        still = all(abs(x["x"] - y["x"]) < 1e-6 and abs(x["z"] - y["z"]) < 1e-6 for x, y in zip(a["cars"], b2["cars"]))
        ok("duraklatınca trafik durur", still, "")
        await pg.evaluate("__cd.togglePause()"); await frames(pg, 2)
        a = await pg.evaluate(TRAFFIC); await frames(pg, 10); b2 = await pg.evaluate(TRAFFIC)
        moved = max(math.hypot(x["x"] - y["x"], x["z"] - y["z"]) for x, y in zip(a["cars"], b2["cars"]))
        ok("oyun akarken trafik hareket eder", moved > 0.02, f"en çok {moved:.3f}")
        # 3.4: trafik oyuncunun baktığı yerde toplanır (bütçe küçük olsa da ekranda araç olur)
        await pg.evaluate("(()=>{ const c=__cd.renderer.cam; c.reset(36,36,true); c.zoomTo(6); })()")
        await pg.wait_for_timeout(9000)
        near = await pg.evaluate("""() => { const r=__cd.renderer, c=r.cam, cc=c.camera; const R=Math.hypot((cc.right-cc.left)/2,(cc.top-cc.bottom)/2/Math.sin(55*Math.PI/180));
          const m=new (cc.matrixWorld.constructor)(); let near=0, all=0; r['scene'].traverse(o=>{ if(o.isInstancedMesh && /^traffic-(sedan|suv|hatchback)$/.test(o.name)) for(let i=0;i<o.count;i++){ o.getMatrixAt(i,m); all++; if(Math.hypot(m.elements[12]-c.target.x,m.elements[14]-c.target.z) < R*1.1+4) near++; } }); return {near, all, R}; }""")
        ok("trafik kamera çevresinde toplanır (ekran izdüşümü yarıçapı içinde)", near["near"] >= max(3, near["all"] - 1), json.dumps(near))
        # yakın inceleme: bir trafik aracının üstüne
        await pg.evaluate("__cd.updateSettings({quality:'high', weather:false, dayNight:false})")
        await pg.evaluate("__cd.togglePause()")
        t0 = (await pg.evaluate(TRAFFIC))["cars"][0]
        await pg.evaluate("([x,z]) => { const c=__cd.renderer.cam; c.reset(x,z,true); c.zoom=2.4; c.zoomGoal=2.4; c.resize(); }", [t0["x"], t0["z"]])
        await frames(pg, 4); await pg.screenshot(path=str(OUT / "trafik_yakin.png"))
        await pg.evaluate("([x,z]) => { const c=__cd.renderer.cam; c.reset(x,z,true); c.zoomTo(6); }", [t0["x"], t0["z"]])
        await pg.wait_for_timeout(1500); await frames(pg, 3); await pg.screenshot(path=str(OUT / "trafik_oyun_zoom6.png"))
        await pg.evaluate("__cd.togglePause()")

        # teslimat sırasında kaydet / yükle
        await pg.get_by_role("button", name="4×").click()
        mid = None
        for _ in range(240):
            s = await pg.evaluate(STATE, cid)
            if s["v"] and s["v"]["state"] == "to_delivery" and s["v"]["cargo"] > 0: mid = s; break
            await pg.wait_for_timeout(500)
        ok("araç yüklenip hedefe yola çıktı", mid is not None, json.dumps(mid))
        if mid:
            await pg.evaluate("__cd.togglePause()"); await frames(pg, 2)
            before = await pg.evaluate(STATE, cid)
            stage_before = await pg.evaluate("(id)=>{ const c=__cd.sim.state.contracts.find(c=>c.id===id); return c.status; }", cid)
            r = await pg.evaluate("__cd.saveNow('manual')")
            await pg.wait_for_timeout(500)
            key = await pg.evaluate("__cd.activeSaveKey()")
            await pg.reload(); await pg.wait_for_timeout(1500)
            await pg.locator("[data-test=menu-continue]").click()
            await pg.wait_for_function("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2", timeout=60000)
            after = await pg.evaluate(STATE, cid)
            same = after["c"] == before["c"] and after["v"] and before["v"] and all(after["v"][k] == before["v"][k] for k in ("id", "state", "cargo", "product", "contractId")) \
                and abs(after["v"]["x"] - before["v"]["x"]) < 0.05 and abs(after["v"]["y"] - before["v"]["y"]) < 0.05
            ok("yükledikten sonra sözleşme, araç durumu, yük ve konum aynı", same, json.dumps({"before": before, "after": after, "key": key}))
            await open_district()
            txt = await pg.locator(f".journey-card[data-journey='{cid}']").inner_text() if await pg.locator(f".journey-card[data-journey='{cid}']").count() else ""
            ok("yükledikten sonra sevkiyat kartı 'Yolda' ve araçtaki yük doğru", "Yolda" in txt and str(before["v"]["cargo"]) in txt, txt.replace("\n", " | ")[:160])
            await pg.evaluate("__cd.setPanel('none')")
            if await pg.evaluate("__cd.ui.paused"): await pg.evaluate("__cd.togglePause()")
            await pg.get_by_role("button", name="4×").click()
            done = None
            for _ in range(300):
                s = await pg.evaluate(STATE, cid)
                if s["c"]["delivered"] > before["c"]["delivered"]: done = s; break
                await pg.wait_for_timeout(500)
            ok("yükledikten sonra teslimat sürer ve teslim sayısı artar", done is not None, json.dumps(done or await pg.evaluate(STATE, cid)))
        ok("sayfa hatası yok", not errs, "; ".join(errs)[:300])
        await b.close()
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} passed")
    sys.exit(1 if fails else 0)

asyncio.run(main())
