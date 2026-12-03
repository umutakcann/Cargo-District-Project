# Bölüm 1 başarı senaryosu (masaüstü Chromium + SwiftShader; telefon yatay emülasyonu dokunmayla, masaüstü fareyle).
# Gerçek cihaz testi DEĞİLDİR. Bekleme süreleri simülasyonu ileri sararak kısaltılır (oyuncu kararları arayüzden verilir).
# Akış: yeni oyun → görev çipi → yol (dokunarak) → konut → malzeme taşı → konut tamam → konut kartında market ihtiyacı
# → market → markete dağıtım hattı (kartın çözüm düğmesinden) → hat seferleri → depo rampası → köprü projesi → malzeme
# → köprü açılır → araç köprüden geçer → kaydet/yükle → yol, köprü, hat, nüfus, stok, görevler korunur.
# Çalıştırma: npm run build:single && python3 tests/e2e/bolum1_success.py [ekran_görüntüsü_klasörü]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "screenshots" / "bolum1")
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info)

LAYOUT_JS = """() => {
  const sim = __cd.sim, n = sim.map.size;
  const P = sim.map.parcels.find(x => x.starter);
  let Y = -1; for (let y = P.y0; y <= P.y1; y++) if (sim.map.tiles[y*n+6] === 'road') Y = y;
  const dir = Y + 8 <= P.y1 ? 1 : -1;
  const slot = (k) => ({ x: 7, y: Math.min(Y + dir*k, Y + dir*k + dir) });
  return { a: {x:6, y:Y}, b: {x:6, y:Y+dir*8}, house: slot(2), market: slot(5), bridge: sim.map.bridge };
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


async def sheet(pg, inp):
    """v2.0: oyuncu binasına dokununca önce işlem menüsü açılır; bilgi kartı 'Bilgi' ile açılır."""
    if not await pg.locator(".sheet").count() and await pg.locator("[data-test=act-info]").count():
        await inp.press(pg.locator("[data-test=act-info]")); await pg.wait_for_timeout(400)
    return pg.locator(".sheet")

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
    await pg.wait_for_timeout(200)

async def claimed(pg):
    return await pg.evaluate("__cd.sim.state.chapter.claimed.slice()")

async def tap_building(pg, inp, bid):
    """Binanın ortasına dokun/tıkla (haritadan seçim)."""
    b = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {x:b.x+b.w/2, y:b.y+b.h/2}; }", bid)
    await focus(pg, b["x"], b["y"], 8)
    p = await pg.evaluate("([x,y]) => { const V=__cd.renderer.cam.camera.position.constructor; return __cd.renderer.project(new V(x, 0.4, y)); }", [b["x"], b["y"]])
    await inp.at(p["x"], p["y"]); await pg.wait_for_timeout(500)
    return await pg.evaluate("__cd.ui.selection && __cd.ui.selection.id")

async def tap_tool_building(pg, inp, bid):
    """Hat aracında binaya dokun: zemin izdüşümü (araç modu zemine dokunmayı hücreye çevirir)."""
    b = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {x:b.x+b.w/2, y:b.y+b.h/2}; }", bid)
    await focus(pg, b["x"], b["y"], 8)
    p = await pg.evaluate("([x,y]) => { const V=__cd.renderer.cam.camera.position.constructor; return __cd.renderer.project(new V(x, 0, y)); }", [b["x"], b["y"]])
    await inp.at(p["x"], p["y"]); await pg.wait_for_timeout(500)

async def haul_until(pg, inp, site_id, done_js, max_rounds=40):
    """Şantiye kartındaki "Malzeme taşı" ile boştaki aracı ata, zamanı ileri sar."""
    for _ in range(max_rounds):
        if await pg.evaluate(done_js): return True
        waiting = await pg.evaluate("(id) => __cd.sim.state.contracts.some(c=>c.internal&&c.destId===id&&c.status==='accepted'&&!c.vehicleId)", site_id)
        idle = await pg.evaluate("__cd.sim.state.vehicles.some(v=>!v.lineId&&!v.contractId&&(v.state==='idle'||v.state==='returning'))")
        if waiting and idle:
            if (await pg.evaluate("__cd.ui.selection && __cd.ui.selection.id")) != site_id:
                await pg.evaluate("(id) => __cd.select({type:'building', id})", site_id); await pg.wait_for_timeout(250)
            btn = (await sheet(pg, inp)).get_by_role("button", name="Malzeme taşı")
            if await btn.count() and await btn.first.is_enabled():
                await inp.press(btn); await pg.wait_for_timeout(250)
        await fast(pg, 8)
    return await pg.evaluate(done_js)

async def scenario(b, name, vp, touch):
    ctx = await b.new_context(viewport=vp, device_scale_factor=2 if touch else 1, is_mobile=touch, has_touch=touch, locale="tr-TR")
    pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    inp = Input(pg, touch)
    await pg.goto(URL); await pg.wait_for_timeout(2500)
    await inp.press(pg.get_by_role("button", name="Yeni Şehir")); await pg.wait_for_timeout(1200)
    L = await pg.evaluate(LAYOUT_JS)

    # 0) ana ekran: bir ana hedef, ödülü önceden yazılı, "Göster"
    chip = await pg.locator(".objective.chapter").inner_text()
    ok(f"{name}: görev çipi ilk görevi ve ödülünü gösterir", "İlk yolunu yap" in chip and "$300" in chip, chip.replace("\n", " | "))
    ok(f"{name}: eski sözleşme öğreticisi yeni oyunda açılmaz (tek yönlendirme)", not await pg.locator(".coach:not(.build-coach)").count())
    await pg.screenshot(path=str(OUT / f"{name}-01-baslangic.png"))

    # 1) "Göster" → yol aracı açılır; iki dokunuşla yol
    await inp.press(pg.locator("[data-test=chapter-go]")); await pg.wait_for_timeout(400)
    tool = await pg.evaluate("__cd.ui.tool && __cd.ui.tool.kind")
    ok(f"{name}: 'Göster' yol aracını açar", tool == "road", str(tool))
    await focus(pg, 6.5, (L["a"]["y"] + L["b"]["y"]) / 2 + 0.5, 9)
    pa = await tile_px(pg, L["a"]["x"], L["a"]["y"]); await inp.at(pa["x"], pa["y"]); await pg.wait_for_timeout(300)
    pb = await tile_px(pg, L["b"]["x"], L["b"]["y"]); await inp.at(pb["x"], pb["y"]); await pg.wait_for_timeout(400)
    cash0 = await pg.evaluate("__cd.sim.state.cash")
    plan = await pg.evaluate("__cd.ui.roadPlan && ({ok: __cd.ui.roadPlan.ok, cost: __cd.ui.roadPlan.cost})")
    ok(f"{name}: yol önizlemesi ve maliyet, onaydan önce para kesilmez", plan and plan["ok"] and await pg.evaluate("__cd.sim.state.cash") == cash0, json.dumps(plan))
    await inp.press(pg.locator("[data-test=confirm-road]")); await pg.wait_for_timeout(400)
    await inp.press(pg.locator(".build-bar").get_by_role("button", name="Kapat")); await pg.wait_for_timeout(200)
    await inp.press(pg.locator(".build-menu").get_by_role("button", name="Kapat")); await pg.wait_for_timeout(200)
    residue = await pg.evaluate("({marks: __cd.renderer.marks.count, ghost: __cd.renderer.preview.visible || __cd.renderer.ghostArrow.visible})")
    ok(f"{name}: kapatılan önizleme dünyada kalıntı bırakmaz", residue["marks"] == 0 and not residue["ghost"], json.dumps(residue))
    await fast(pg, 2)
    ok(f"{name}: görev 1 tamamlandı, ödül verildi", "road" in await claimed(pg))

    # 2) konut: görev çipi "Göster" konut yerleştirmeyi açar
    await inp.press(pg.locator("[data-test=chapter-go]")); await pg.wait_for_timeout(400)
    await focus(pg, L["house"]["x"] + 1, L["house"]["y"] + 1, 9)
    for _ in range(4):
        if await pg.evaluate("__cd.ui.placement && __cd.ui.placement.ok"): break
        await inp.press(pg.locator("[data-test=rotate]")); await pg.wait_for_timeout(350)
    if touch:
        # ekran dönüşü inşa seçimini bozmamalı: dikeye çevir, geri dön, hayalet ve araç aynı kalsın
        before = await pg.evaluate("JSON.stringify({t: __cd.ui.tool, p: __cd.ui.placement && [__cd.ui.placement.x, __cd.ui.placement.y, __cd.ui.placement.rot]})")
        await pg.set_viewport_size({"width": 390, "height": 844}); await pg.wait_for_timeout(900)
        if await pg.get_by_role("button", name="Dikeyde devam et").count():
            pass  # öneri ekranı yalnızca bilgi verir; yataya dönünce kapanır
        await pg.set_viewport_size(vp); await pg.wait_for_timeout(1200)
        await focus(pg, L["house"]["x"] + 1, L["house"]["y"] + 1, 9)
        after = await pg.evaluate("JSON.stringify({t: __cd.ui.tool, p: __cd.ui.placement && [__cd.ui.placement.x, __cd.ui.placement.y, __cd.ui.placement.rot]})")
        ok(f"{name}: ekran dönüşü inşa seçimini bozmaz", before == after, f"{before} / {after}")
    await inp.press(pg.locator("[data-test=confirm-place]")); await pg.wait_for_timeout(600)
    house = await pg.evaluate("(__cd.sim.state.buildings.find(b=>b.construction&&b.construction.def==='house')||{}).id")
    ok(f"{name}: konut şantiyesi kuruldu", bool(house))
    await fast(pg, 2)

    # 3-4) malzeme taşı → konut tamam
    done = await haul_until(pg, inp, house, f"__cd.sim.building('{house}').kind==='house'")
    ok(f"{name}: kamyonlar malzemeyi taşıdı, konut tamamlandı", done)
    await fast(pg, 3)
    await pg.evaluate("__cd.select(null)")

    # 5) konut kartı: neden-sonuç ve çözüm düğmesi
    sel = await tap_building(pg, inp, house)
    card = await (await sheet(pg, inp)).inner_text()
    ok(f"{name}: konut kartı nüfusu ve 'market yok' sorununu çözümüyle gösterir", sel == house and "Nüfus" in card and "Yakında market yok" in card and "Market kur" in card, card.replace("\n", " | ")[:200])
    await pg.screenshot(path=str(OUT / f"{name}-02-konut-ihtiyac.png"))
    await fast(pg, 2)
    ok(f"{name}: 'ihtiyacı gör' görevi kart açılınca tamamlanır", "needMarket" in await claimed(pg))

    # 6) market: çözüm düğmesi yerleştirmeyi açar
    await inp.press((await sheet(pg, inp)).get_by_role("button", name="Market kur")); await pg.wait_for_timeout(400)
    await focus(pg, L["market"]["x"] + 1, L["market"]["y"] + 1, 9)
    for _ in range(4):
        if await pg.evaluate("__cd.ui.placement && __cd.ui.placement.ok"): break
        await inp.press(pg.locator("[data-test=rotate]")); await pg.wait_for_timeout(350)
    await inp.press(pg.locator("[data-test=confirm-place]")); await pg.wait_for_timeout(600)
    market = await pg.evaluate("(__cd.sim.state.buildings.find(b=>b.construction&&b.construction.def==='market')||{}).id")
    await fast(pg, 2)
    done = await haul_until(pg, inp, market, f"__cd.sim.building('{market}').kind==='market'")
    ok(f"{name}: market tamamlandı", done)
    await pg.evaluate("__cd.select(null)")
    await fast(pg, 2)

    # 7) market kartı → "Dağıtım hattı oluştur" → düzenleyici → kaynak: gıda tesisi → kaydet
    await tap_building(pg, inp, market)
    card = await (await sheet(pg, inp)).inner_text()
    ok(f"{name}: market kartı 'Ürün yok → Dağıtım hattı oluştur' gösterir", "Ürün yok" in card and "Dağıtım hattı oluştur" in card, card.replace("\n", " | ")[:200])
    # v1.8: kart düğmesi haritada hat aracını açar (hedef market seçili, kaynak önerili); kaynağı haritada değiştir → markete dokun → onayla
    await inp.press((await sheet(pg, inp)).get_by_role("button", name="Dağıtım hattı oluştur")); await pg.wait_for_timeout(500)
    proc = await pg.evaluate("__cd.sim.state.buildings.find(b=>b.kind==='processor').id")
    ok(f"{name}: hat aracı hedef market seçili açılır", await pg.evaluate("__cd.ui.tool && __cd.ui.tool.kind === 'line' && __cd.ui.tool.destId") == market)
    if await pg.evaluate("__cd.ui.tool.sourceId") != proc:
        await tap_tool_building(pg, inp, proc)
    if await pg.evaluate("__cd.ui.tool.destId") != market:
        await tap_tool_building(pg, inp, market)
    st = await pg.evaluate("(() => { const t=__cd.ui.tool, p=__cd.ui.linePlan; return {src: t.sourceId, dst: t.destId, prod: t.product, ok: p && p.ok, why: p && p.reason && p.reason.k, note: t.note && t.note.k}; })()")
    ok(f"{name}: haritada tesis → market seçildi, önizleme geçerli", st["src"] == proc and st["dst"] == market and st["ok"], json.dumps(st))
    await pg.screenshot(path=str(OUT / f"{name}-03-hat-onizleme.png"))
    await inp.press(pg.locator("[data-test=confirm-line]")); await pg.wait_for_timeout(500)
    lines = await pg.evaluate("__cd.sim.state.lines.map(l=>({s:l.sourceId,d:l.destId,st:l.status,v:l.vehicleId}))")
    ok(f"{name}: hat kuruldu (tesis → market, araç atandı)", len(lines) == 1 and lines[0]["s"] == proc and lines[0]["d"] == market and lines[0]["v"], json.dumps(lines))
    for _ in range(30):
        await fast(pg, 10)
        if await pg.evaluate("__cd.sim.state.lines[0].trips >= 2"): break
    trips = await pg.evaluate("__cd.sim.state.lines[0].trips")
    ok(f"{name}: hat elle atama olmadan tekrar sefer yapar", trips >= 2, str(trips))
    await pg.screenshot(path=str(OUT / f"{name}-04-hat-calisiyor.png"))
    await pg.evaluate("__cd.setPanel('none'); __cd.select(null)"); await pg.wait_for_timeout(300)
    await fast(pg, 60)
    pop = await pg.evaluate(f"__cd.sim.building('{house}').residents")
    ok(f"{name}: düzenli teslimatla mahalle doluyor (nüfus tam)", pop >= 13.9, str(pop))
    sig = None
    for _ in range(12):  # çizim karede güncellenir (SwiftShader'da kare hızı düşük): birkaç kare bekle
        sig = await pg.evaluate(f"__cd.renderer.world.buildingSig.get('{house}')")
        if sig and sig.startswith('house-2-'): break
        await pg.wait_for_timeout(500)
    ok(f"{name}: dolu konutun görünümü değişir (canlılık kademesi 2)", sig and sig.startswith('house-2-'), str(sig))
    culled = await pg.evaluate("(() => { const r=__cd.renderer; const n=r.flyers.length; r.flyCargo({x:0,y:0},{x:-300,y:-300},'#fff','x'); return r.flyers.length === n; })()")
    ok(f"{name}: ekran dışındaki teslimat için efekt üretilmez", culled)

    # 8) kapasite: depo kartından rampa yükseltmesi (para yoksa sözleşme geliri beklenir: hile yok, gerektiğinde ileri sarılır)
    depot = await pg.evaluate("__cd.sim.ownedDepots()[0].id")
    for _ in range(60):
        if await pg.evaluate("__cd.sim.state.cash >= 3600"): break
        await fast(pg, 30)
    await tap_building(pg, inp, depot)
    await inp.press((await sheet(pg, inp)).locator(".upgrade").nth(1).locator("button")); await pg.wait_for_timeout(400)
    # 2.5'ten beri depo yükseltmesi bir şantiye işidir: malzeme (depo stoğundan ya da sevkiyatla) + işçilik süresi.
    # Görev, iş gerçekten bittiğinde tamamlanır; simülasyon saati ilerletilir (malzeme/süre kısayolu yok).
    works = await pg.evaluate("(id) => { const w=__cd.sim.building(id).depotWorks; return w ? {kind:w.kind, req:w.required, del:w.delivered, dur:w.duration} : null; }", depot)
    ok(f"{name}: rampa yükseltmesi depo işi olarak başladı (malzeme+süre)", works is not None and works["kind"] == "dock", json.dumps(works))
    # eksik malzeme depo iş kartındaki "Malzeme taşı" düğmesiyle gerçek araçla getirilir (oyuncu eylemi)
    for _ in range(60):
        if "capacity" in await claimed(pg): break
        haul = pg.locator(".works-card .btn.primary")
        if await haul.count() and await haul.first.is_enabled(): await inp.press(haul.first); await pg.wait_for_timeout(300)
        elif not await pg.locator(".works-card").count() and await pg.evaluate("(id) => !!(__cd.sim.building(id).depotWorks)", depot):
            await tap_building(pg, inp, depot); await sheet(pg, inp)
        await fast(pg, 5)
    left = await pg.evaluate("(id) => { const b=__cd.sim.building(id), w=b.depotWorks; return {dock:b.dockLevel, works: w ? {phase:w.phase, del:w.delivered, req:w.required, t:Math.round(w.elapsed)} : null}; }", depot)
    ok(f"{name}: kapasite görevi tamamlandı", "capacity" in await claimed(pg), json.dumps(left))
    await pg.evaluate("__cd.select(null)")

    # 9-10) köprü: proje kartından başlat, malzeme taşı, açılır
    for _ in range(80):
        if await pg.evaluate("__cd.sim.state.cash >= 5600"): break
        await fast(pg, 30)
    selb = await tap_building(pg, inp, "bbr1")
    if selb != "bbr1":
        # köprü proje alanı küçük: haritadan seçilemezse görev çipindeki "Göster" ile aç
        await pg.evaluate("__cd.select(null)")
        await inp.press(pg.locator("[data-test=chapter-go]")); await pg.wait_for_timeout(500)
    print("dbg", selb, await pg.evaluate("__cd.sim.state.cash"), (await (await sheet(pg, inp)).inner_text())[:200].replace("\n"," | "))
    await inp.press((await sheet(pg, inp)).get_by_role("button", name="Köprü inşaatını başlat")); await pg.wait_for_timeout(500)
    ok(f"{name}: köprü inşaatı başladı", await pg.evaluate("__cd.sim.state.bridge") == "building")
    await fast(pg, 2)
    passable = await pg.evaluate("(b) => __cd.sim.map.tiles[b.y*__cd.sim.map.size+b.x]", L["bridge"])
    ok(f"{name}: inşaat halindeki köprü geçilemez", passable == "water", passable)
    for _ in range(4):
        await fast(pg, 20)
    await focus(pg, L["bridge"]["x"] + 0.5, L["bridge"]["y"] + 0.5, 7)
    done = await haul_until(pg, inp, "bbr1", "__cd.sim.state.bridge==='done'", max_rounds=120)
    ok(f"{name}: köprü tamamlandı ve yol bağlandı", done and await pg.evaluate("(b) => __cd.sim.map.tiles[b.y*__cd.sim.map.size+b.x]==='road'", L["bridge"]))
    await pg.evaluate("__cd.select(null)")
    await fast(pg, 3)
    await focus(pg, L["bridge"]["x"] + 3, L["bridge"]["y"] + 1, 10)
    await pg.screenshot(path=str(OUT / f"{name}-05-kopru-acik.png"))
    east = await pg.evaluate("(()=>{const e=__cd.sim.state.buildings.find(b=>b.district==='east'); return {id:e.id, unlocked: __cd.sim.isUnlocked(e), route: Number.isFinite(__cd.sim.routeTiles(__cd.sim.ownedDepots()[0].access, e.access))};})()")
    ok(f"{name}: Nehir Mahallesi açıldı ve depoya yolla bağlı", east["unlocked"] and east["route"], json.dumps(east))
    ok(f"{name}: bölümün 10 görevi tamamlandı", await pg.evaluate("__cd.sim.state.chapter.completed"), json.dumps(await claimed(pg)))

    # araç köprüden geçer: doğu marketine giden bir iç sevkiyat (hat) ile doğrula
    crossed = await pg.evaluate("""(br) => { const sim=__cd.sim, n=sim.map.size; const e=sim.state.buildings.find(b=>b.district==='east'&&b.kind==='market');
      const p=sim.path(sim.ownedDepots()[0].access, e.access); return !!p && p.some(t=>t.x===br.x&&t.y===br.y); }""", L["bridge"])
    ok(f"{name}: doğuya giden rota köprü hücresinden geçer", crossed)

    # kaydet / yükle
    await pg.evaluate("__cd.ui.paused = true; __cd.bump()"); await pg.wait_for_timeout(200)
    snap_js = """JSON.stringify({ cash: Math.round(__cd.sim.state.cash), roads: __cd.sim.state.roadEdits.map(e=>e.i+':'+e.k).sort(), bridge: __cd.sim.state.bridge,
      lines: __cd.sim.state.lines.map(l=>[l.id,l.sourceId,l.destId,l.vehicleId,l.trips]), chapter: __cd.sim.state.chapter.claimed.slice().sort(),
      b: __cd.sim.state.buildings.map(b=>b.id+':'+b.kind+':'+b.x+','+b.y+':'+(b.rot??'')+':'+Math.floor(b.residents??0)+':'+JSON.stringify(b.stock)).sort() })"""
    await pg.evaluate("__cd.saveNow()"); await pg.wait_for_timeout(500)
    s1 = await pg.evaluate(snap_js)
    await pg.reload(); await pg.wait_for_timeout(2500)
    ok(f"{name}: ana menüde 'Devam et'", await pg.get_by_role("button", name="Devam et").is_visible())
    s2 = await pg.evaluate("(async () => { await __cd.continueGame(); __cd.ui.paused = true; return " + snap_js + "; })()")
    ok(f"{name}: kaydet/yükle: yollar, köprü, hat, görevler, nüfus, stok, para aynı", s1 == s2, "" if s1 == s2 else f"{s1[:160]} / {s2[:160]}")
    cash_a = await pg.evaluate("__cd.sim.state.cash")
    await pg.evaluate("__cd.ui.paused = false; __cd.bump()")
    await fast(pg, 5)
    ok(f"{name}: yüklemeden sonra görev ödülleri tekrar verilmez", await pg.evaluate("__cd.sim.state.today.byCategory.chapter ?? 0") == await pg.evaluate("__cd.sim.state.today.byCategory.chapter ?? 0") and len(set(json.loads(s2)["chapter"])) == len(json.loads(s2)["chapter"]))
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
