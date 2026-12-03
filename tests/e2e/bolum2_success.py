# Bölüm 2 · Nehir Mahallesi başarı senaryosu ve v1.7 inşa araçları
# (masaüstü Chromium + SwiftShader; telefon yatay emülasyonu dokunmayla, masaüstü fareyle).
# Gerçek cihaz testi DEĞİLDİR. Bekleme süreleri simülasyonu ileri sararak kısaltılır; oyuncu kararları arayüzden verilir.
#
# KURULUM (oyuncu eylemi değil, açıkça işaretli kısayollar): Bölüm 1 tamamlanmış sayılır; oyuncunun batıdaki marketi ve
# ona giden hattı oyun API'siyle kurulur (inşaat anında biter); köprü projesi başlatılıp anında tamamlanır (gerçek
# köprü açılış kodu çalışır); şirket seviyesi 3 yapılır (itfaiye/sağlık seçenekleri).
#
# Akış: görev çipi Bölüm 2'yi gösterir → "Göster" arazi aracını doğu parseliyle açar → satın al → "Göster" yol aracı ve
# işaret → iki dokunuşla bağlı yol (önizleme "ağa bağlı") → fazladan yol + "Geri al" (tam iade) → 2 konut (Göster ile önerilen
# yer, malzeme taşıma) → konut kartında "neden gelişmiyor" → park ve okul (kapsama önizlemesi) → Nehir kıyısına market ve ona
# ikinci hat → konut 2. kademe (model değişir) → araç satın al → eğlence merkezi → eğlenceye hat (2 sefer, bilet geliri) → depo kararı penceresi →
# ana depoyu genişlet → bölüm tamam: Nehir Meydanı açılır → yangın hasarı kartından onarım → kaydet/yükle → her şey korunur.
# Çalıştırma: npm run build:single && python3 tests/e2e/bolum2_success.py [ekran_görüntüsü_klasörü]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "screenshots" / "bolum2")
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

SETUP = """async () => {
  const g = __cd, s = g.sim;
  s.state.cash = 40000; s.state.progress.level = 3; s.state.progress.xp = 300;
  s.state.chapter.claimed = ['road','houseSite','haul','houseDone','needMarket','market','line','capacity','bridgeSupply','bridgeDone'];
  s.state.chapter.completed = true;
  window.__finish = (id) => { const b = s.building(id); const c = b.construction; c.delivered = c.required; c.phase = 'frame'; c.phaseTime = 99; s.step(); };
  // oyuncunun marketi (Bölüm 1 sonucu) — "Göster" önerisiyle yer, onay, anında tamam
  g.chapterFocus({ id: 'market', chapter: 'ch1', reward: {money: 0, xp: 0}, focus: 'buildMarket' });
  return true;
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

async def cam(pg, x, z, zoom=None):
    """Kamerayı anında konumlar (SwiftShader'da kare hızı düşük: animasyon beklenmez)."""
    await pg.evaluate("""([x,z,zm]) => { const c=__cd.renderer.cam; if (zm) { c.zoom = zm; c.zoomGoal = zm; } c.target.set(x,0,z); c.targetGoal.set(x,0,z); c.resize(); c.apply(); }""", [x, z, zoom])
    await pg.wait_for_timeout(700)

async def tile_px(pg, x, y):
    return await pg.evaluate("""([x,y]) => { const V=__cd.renderer.cam.camera.position.constructor; return __cd.renderer.project(new V(x+0.5, 0, y+0.5)); }""", [x, y])

async def fast(pg, seconds):
    await pg.evaluate("(s) => { for (let i=0;i<Math.round(s/0.1);i++) __cd.sim.step(); }", seconds)
    await pg.wait_for_timeout(250)

async def claimed2(pg):
    return await pg.evaluate("__cd.sim.state.chapter2.claimed.slice()")

async def settle(pg, tries=30):
    """Kamera "Göster" hedefine varana dek bekle (SwiftShader'da kare hızı düşük; hayalet ekran merkezini izler)."""
    for _ in range(tries):
        if await pg.evaluate("(() => { const c=__cd.renderer.cam; return c.target.distanceTo(c.targetGoal) < 0.05; })()"): break
        await pg.wait_for_timeout(250)
    await pg.wait_for_timeout(300)

async def wait_placement(pg, tries=12):
    await settle(pg)
    for _ in range(tries):
        if await pg.evaluate("!!(__cd.ui.placement && __cd.ui.placement.ok)"): return True
        await pg.wait_for_timeout(300)
    return False

async def haul_until(pg, inp, site_id, max_rounds=60, done_js=None):
    """Şantiye (veya v2.0 konut yükseltmesi) kartındaki "Malzeme taşı" ile boştaki aracı ata, zamanı ileri sar."""
    for _ in range(max_rounds):
        if done_js and await pg.evaluate(done_js): return True
        if not done_js and await pg.evaluate("(id) => { const b=__cd.sim.building(id); return !!b && !b.construction; }", site_id): return True
        waiting = await pg.evaluate("(id) => __cd.sim.state.contracts.some(c=>c.internal&&c.destId===id&&c.status==='accepted'&&!c.vehicleId)", site_id)
        idle = await pg.evaluate("__cd.sim.state.vehicles.some(v=>!v.lineId&&!v.contractId&&(v.state==='idle'||v.state==='returning'))")
        if waiting and idle:
            if (await pg.evaluate("__cd.ui.selection && __cd.ui.selection.id")) != site_id:
                await pg.evaluate("(id) => __cd.select({type:'building', id})", site_id); await pg.wait_for_timeout(250)
            btn = (await sheet(pg, inp)).get_by_role("button", name="Malzeme taşı")
            if await btn.count() and await btn.first.is_enabled():
                await inp.press(btn); await pg.wait_for_timeout(250)
        await fast(pg, 10)
    return await pg.evaluate("(id) => { const b=__cd.sim.building(id); return !!b && !b.construction; }", site_id)

async def go(pg, inp):
    loc = pg.locator("[data-test=chapter-go]")
    if not (await loc.count() and await loc.first.is_visible()):
        st = await pg.evaluate("({panel: __cd.ui.panel, mode: __cd.ui.mode, sel: __cd.ui.selection, modal: __cd.ui.modal && __cd.ui.modal.kind, overlay: __cd.ui.overlay})")
        print("  (görev çipi görünmüyor:", json.dumps(st), ")", flush=True)
    await inp.press(loc); await pg.wait_for_timeout(900)

async def place_confirm(pg, inp):
    """Göster'in açtığı yerleştirme: önerilen yerde geçerli olunca onay düğmesi."""
    good = await wait_placement(pg)
    if not good:
        for _ in range(4):
            await inp.press(pg.locator("[data-test=rotate]")); await pg.wait_for_timeout(400)
            if await pg.evaluate("!!(__cd.ui.placement && __cd.ui.placement.ok)"): good = True; break
    n0 = await pg.evaluate("__cd.sim.state.buildings.length")
    if good: await inp.press(pg.locator("[data-test=confirm-place]")); await pg.wait_for_timeout(500)
    sid = await pg.evaluate("__cd.ui.selection && __cd.ui.selection.id")
    return good and await pg.evaluate("__cd.sim.state.buildings.length") == n0 + 1, sid

async def scenario(b, name, vp, touch):
    ctx = await b.new_context(viewport=vp, device_scale_factor=2 if touch else 1, is_mobile=touch, has_touch=touch, locale="tr-TR")
    pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    inp = Input(pg, touch)
    await pg.goto(URL); await pg.wait_for_timeout(2500)
    await inp.press(pg.get_by_role("button", name="Yeni Şehir")); await pg.wait_for_timeout(1500)

    # ---------------- KURULUM
    await pg.evaluate(SETUP); await pg.wait_for_timeout(1500)
    for _ in range(10):
        if await pg.evaluate("!!(__cd.ui.placement && __cd.ui.placement.ok)"): break
        await pg.wait_for_timeout(300)
    mk = await pg.evaluate("""() => { const g=__cd; g.confirmBuild(); const id=g.ui.selection && g.ui.selection.id; if (!id) return null; __finish(id); g.select(null); return id; }""")
    await pg.evaluate("(id) => __cd.openLineEditor(id)", mk); await pg.wait_for_timeout(400)
    await inp.press(pg.locator("[data-test=line-save]")); await pg.wait_for_timeout(300)
    await pg.evaluate("""() => { const g=__cd, s=g.sim; g.setPanel('none'); g.startBridgeProject(); const br=s.state.buildings.find(b=>b.construction&&b.construction.def==='bridge'); __finish(br.id);
      g.select(null); g.bump(); }""")
    await fast(pg, 2)
    ok(f"{name}: KURULUM — oyuncu marketi, hattı ve açık köprü hazır", mk and await pg.evaluate("__cd.sim.state.bridge") == "done" and await pg.evaluate("__cd.sim.state.lines.length") == 1, str(mk))

    # 1) görev çipi Bölüm 2'yi gösterir
    chip = await pg.locator(".objective.chapter").inner_text()
    ok(f"{name}: görev çipi Bölüm 2 · Görev 1/10 ve ödülü gösterir", "Bölüm 2" in chip and "1/10" in chip and "arazi" in chip, chip.replace("\n", " | "))
    await pg.screenshot(path=str(OUT / f"{name}-01-bolum2-basliyor.png"))

    # 2) arazi: Göster → arazi aracı doğu parseliyle açılır → satın al
    await go(pg, inp)
    land = await pg.evaluate("__cd.ui.tool && __cd.ui.tool.kind === 'land' ? __cd.ui.tool.selected : null")
    east = await pg.evaluate("(id) => { const p=__cd.sim.map.parcels.find(q=>q.id===id); return p ? p.x0 >= __cd.sim.map.eastX : false; }", land)
    ok(f"{name}: 'Göster' arazi aracını Nehir kıyısındaki parselle açar", land is not None and east, str(land))
    await pg.screenshot(path=str(OUT / f"{name}-02-arazi.png"))
    await inp.press(pg.locator("[data-test=buy-land]")); await pg.wait_for_timeout(400)
    await fast(pg, 2)
    ok(f"{name}: parsel alındı, görev tamam", "rLand" in await claimed2(pg))
    await pg.evaluate("__cd.setMode('select')")

    # 3) yol: Göster → yol aracı + işaret; iki dokunuşla bağlı yol
    await go(pg, inp)
    tool = await pg.evaluate("__cd.ui.tool && __cd.ui.tool.kind")
    beacon = await pg.evaluate("({v: __cd.renderer.beacon.visible, x: __cd.renderer.beacon.position.x, z: __cd.renderer.beacon.position.z})")
    ok(f"{name}: 'Göster' yol aracını açar ve haritada başlangıcı işaretler", tool == "road" and beacon["v"], json.dumps(beacon))
    S = {"x": int(beacon["x"]), "y": int(beacon["z"])}
    E = await pg.evaluate("""(S) => { const s=__cd.sim, n=s.map.size; const P=s.map.parcels.filter(p=>s.state.land.owned.includes(p.id) && p.x0>=s.map.eastX)[0];
      for (const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]) { let k=0, x=S.x, y=S.y; while (k<9) { const nx=x+dx, ny=y+dy; if (nx<P.x0||nx>P.x1||ny<P.y0||ny>P.y1) break; const i=ny*n+nx;
        if (s.map.tiles[i]!=='grass' && s.map.tiles[i]!=='lot') break; if (s.map.blocked[i]) break; if (s.state.buildings.some(b=>nx>=b.x&&nx<b.x+b.w&&ny>=b.y&&ny<b.y+b.h)) break; x=nx; y=ny; k++; }
        if (k>=4) return {x, y}; } return null; }""", S)
    ok(f"{name}: önerilen başlangıçtan parsele en az 4 hücrelik boş hat var", E is not None, json.dumps(E))
    await cam(pg, S["x"] + 0.5, S["y"] + 0.5, 8)
    pa = await tile_px(pg, S["x"], S["y"]); await inp.at(pa["x"], pa["y"]); await pg.wait_for_timeout(350)
    await cam(pg, E["x"] + 0.5, E["y"] + 0.5)
    pb = await tile_px(pg, E["x"], E["y"]); await inp.at(pb["x"], pb["y"]); await pg.wait_for_timeout(450)
    await cam(pg, (S["x"] + E["x"]) / 2 + 0.5, (S["y"] + E["y"]) / 2 + 0.5)
    cash0 = await pg.evaluate("__cd.sim.state.cash")
    plan = await pg.evaluate("__cd.ui.roadPlan && ({ok: __cd.ui.roadPlan.ok, connects: __cd.ui.roadPlan.connects, cost: __cd.ui.roadPlan.cost})")
    hint = await pg.locator(".build-bar").inner_text()
    ok(f"{name}: yol önizlemesi: maliyet, 'ağa bağlı' ve para onaydan önce kesilmez", plan and plan["ok"] and plan["connects"] and await pg.evaluate("__cd.sim.state.cash") == cash0, json.dumps(plan) + " | " + hint.replace("\n", " "))
    await pg.screenshot(path=str(OUT / f"{name}-03-yol-onizleme.png"))
    await inp.press(pg.locator("[data-test=confirm-road]")); await pg.wait_for_timeout(400)
    await fast(pg, 2)
    ok(f"{name}: bağlı yol yapıldı, görev tamam", "rRoad" in await claimed2(pg))
    # geri alma: fazladan kısa yol → "Geri al" → tam iade, hücreler eski haline
    side = await pg.evaluate("""(E) => { const s=__cd.sim, n=s.map.size; for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const x=E.x+dx*2, y=E.y+dy*2, x1=E.x+dx, y1=E.y+dy;
        const free = (x,y) => s.map.tiles[y*n+x]!=='road' && s.map.tiles[y*n+x]!=='water' && !s.map.blocked[y*n+x] && s.ownsTile(x,y) && !s.state.buildings.some(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h);
        if (free(x1,y1) && free(x,y)) return {x,y}; } return null; }""", E)
    tool_a = await pg.evaluate("__cd.ui.tool && __cd.ui.tool.a")
    if side and tool_a:
        # oyun duraklatılır: araç giderleri karşılaştırmayı bozmasın
        await pg.evaluate("__cd.ui.paused = true; __cd.bump()")
        await cam(pg, side["x"] + 0.5, side["y"] + 0.5)
        pc = await tile_px(pg, side["x"], side["y"]); await inp.at(pc["x"], pc["y"]); await pg.wait_for_timeout(400)
        c1 = await pg.evaluate("__cd.sim.state.cash")
        await inp.press(pg.locator("[data-test=confirm-road]")); await pg.wait_for_timeout(400)
        c2 = await pg.evaluate("__cd.sim.state.cash")
        await inp.press(pg.locator("[data-test=undo]")); await pg.wait_for_timeout(400)
        c3 = await pg.evaluate("__cd.sim.state.cash")
        still = await pg.evaluate("(p) => __cd.sim.map.tiles[p.y*__cd.sim.map.size+p.x]", side)
        await pg.evaluate("__cd.ui.paused = false; __cd.bump()")
        ok(f"{name}: 'Geri al' son yolu tam iadeyle kaldırır", c2 < c1 and abs(c3 - c1) < 0.01 and still != "road", f"{c1:.0f}→{c2:.0f}→{c3:.0f} {still}")
    else:
        ok(f"{name}: 'Geri al' son yolu tam iadeyle kaldırır", False, f"yan yer yok {side} {tool_a}")
    await pg.evaluate("__cd.setMode('select')")

    # 4) iki konut: Göster önerdiği yerde onay, malzeme taşı
    houses = []
    for k in range(2):
        await go(pg, inp)
        placed, sid = await place_confirm(pg, inp)
        if k == 0: await pg.screenshot(path=str(OUT / f"{name}-04-konut-yerlesim.png"))
        ok(f"{name}: konut {k+1} önerilen yere kuruldu", placed, str(sid))
        if sid: houses.append(sid)
        if sid: await haul_until(pg, inp, sid)
    await fast(pg, 3)
    ok(f"{name}: Nehir kıyısında 2 konut tamam, görev tamam", "rHomes" in await claimed2(pg), str(houses))

    # 5) konut kartı: neden gelişmiyor (eksikler ve çözüm düğmeleri)
    await pg.evaluate("(id) => __cd.selectAndFocus({type:'building', id})", houses[0]); await pg.wait_for_timeout(600)
    card = await (await sheet(pg, inp)).inner_text()
    ok(f"{name}: konut kartı kademe, memnuniyet ve eksik hizmetleri (park, okul) söyler", "Mahalle evi" in card and "Neden gelişmiyor" in card and "Park" in card and "Okul" in card, card[:160].replace("\n", " | "))
    await pg.screenshot(path=str(OUT / f"{name}-05-neden-gelismiyor.png"))
    await pg.evaluate("__cd.select(null)")

    # 6) park ve okul: kapsama önizlemesi
    for task, label in (("rPark", "park"), ("rSchool", "okul")):
        await go(pg, inp)
        await wait_placement(pg)
        cov = await pg.evaluate("__cd.ui.coverage")
        marks = await pg.evaluate("__cd.renderer.marks.count")
        ok(f"{name}: {label} önizlemesi kapsanan konutları ve menzili gösterir", cov and cov["houses"] >= 1 and (marks > 0 or cov["access"] == "walk"), json.dumps(cov) + f" marks={marks}")
        if task == "rPark": await pg.screenshot(path=str(OUT / f"{name}-06-park-kapsama.png"))
        else: await pg.screenshot(path=str(OUT / f"{name}-07-okul-kapsama.png"))
        placed, sid = await place_confirm(pg, inp)
        if sid: await haul_until(pg, inp, sid)
        await fast(pg, 3)
        ok(f"{name}: {label} kuruldu ve görev tamam", placed and task in await claimed2(pg), str(sid))

    # 7) talep arttı: Nehir Mahallesine kendi marketi ve ona ikinci hat (şehir marketi hatla beslenemez)
    await pg.evaluate("(id) => __cd.selectAndFocus({type:'building', id})", houses[0]); await pg.wait_for_timeout(500)
    mrow = await (await sheet(pg, inp)).locator(".need-list li").first.inner_text()
    await pg.evaluate("__cd.select(null)")
    await go(pg, inp)
    placed, rm = await place_confirm(pg, inp)
    if rm: await haul_until(pg, inp, rm)
    ok(f"{name}: Nehir kıyısına market kuruldu (konut kartı market durumunu söyler)", placed and rm, f"{rm} | {mrow}".replace("\n", " "))
    await go(pg, inp)
    ed2 = await pg.evaluate("__cd.ui.lineEdit && __cd.ui.lineEdit.draft")
    free = await pg.evaluate("(__cd.sim.state.vehicles.find(v=>!v.lineId)||{}).id")
    if free: await pg.evaluate("(id) => __cd.editLineDraft({vehicleId: id})", free)
    ok(f"{name}: 'Göster' Nehir marketine hat düzenleyicisini açar", ed2 and ed2["destId"] == rm, json.dumps(ed2))
    await inp.press(pg.locator("[data-test=line-save]")); await pg.wait_for_timeout(400)
    for _ in range(40):
        if "rLine2" in await claimed2(pg): break
        await fast(pg, 15)
    ok(f"{name}: Nehir marketine ikinci hat sefer yaptı, görev tamam", "rLine2" in await claimed2(pg), f"hat={await pg.evaluate('__cd.sim.state.lines.length')}")
    await pg.evaluate("__cd.setPanel('none')")

    # 8) v2.0: koşullar sağlanınca konut "Yükseltilebilir" olur (kendiliğinden yükselmez); oyuncu Göster → önizleme →
    #    onay (para bir kez) → malzeme gerçek araçla taşınır → iş süresi → 2. kademe; model değişir
    for _ in range(24):
        if await pg.evaluate("(ids) => ids.some(id => { const b=__cd.sim.building(id); return b.dev && b.dev.ready; })", houses): break
        # KISAYOL (açıkça): konutlara hizmet veren marketin rafı tazelenir — bu adım yükseltme akışını ölçer, tedariki değil
        await pg.evaluate("(ids) => { for (const id of ids) { const h=__cd.sim.building(id); const m=__cd.sim.building(typeof h.svc?.market === 'string' ? h.svc.market : null); if (m) m.stock.processed_food = Math.max(m.stock.processed_food||0, 40); } }", houses)
        await fast(pg, 5)
    ok(f"{name}: konut kendiliğinden yükselmedi, 'Yükseltilebilir' oldu", await pg.evaluate("(ids) => ids.every(id => (__cd.sim.building(id).level||1) === 1) && ids.some(id => __cd.sim.building(id).dev.ready)", houses),
       json.dumps(await pg.evaluate("(ids) => ids.map(id => { const b=__cd.sim.building(id); return {id, lvl: b.level, dev: b.dev, up: b.upgrade||null, svc: b.svc}; })", houses)))
    await go(pg, inp); await pg.wait_for_timeout(600)
    ok(f"{name}: görev 'Göster' yükseltme önizlemesini açar", await pg.locator("[data-test=confirm-upgrade]").count() > 0)
    await pg.screenshot(path=str(OUT / f"{name}-08-yukseltme-onizleme.png"))
    await inp.press(pg.locator("[data-test=confirm-upgrade]")); await pg.wait_for_timeout(400)
    up = await pg.evaluate("(ids) => ids.find(id => __cd.sim.building(id).upgrade) || null", houses)
    # her iki araç hatta: yükseltme malzemesi için oyuncu filo panelinden bir kamyonet daha alır (gerçek satın alma, oyun parası)
    if not await pg.evaluate("__cd.sim.state.vehicles.some(v=>!v.lineId&&!v.contractId)"):
        await pg.evaluate("() => { const g=__cd; g.buy('van', g.sim.ownedDepots()[0].id); }")
    if up: await haul_until(pg, inp, up, done_js=f"__cd.sim.building('{up}').level === 2")
    for _ in range(12):
        if "rUpgrade" in await claimed2(pg): break
        await fast(pg, 10)
    lv = await pg.evaluate("(ids) => ids.map(id => __cd.sim.building(id).level)", houses)
    await pg.wait_for_timeout(600)
    sig = []
    for _ in range(12):  # çizim karede güncellenir (SwiftShader'da yavaş): birkaç kare bekle
        sig = await pg.evaluate("(ids) => ids.map(id => __cd.renderer.world.buildingSig.get(id))", houses)
        if any("L2" in (x or "") for x in sig): break
        await pg.wait_for_timeout(500)
    ok(f"{name}: market+park+okul ile konut Bahçeli konuta gelişti, görev tamam", 2 in lv and "rUpgrade" in await claimed2(pg), f"{lv}")
    ok(f"{name}: gelişen konutun modeli kademeyle değişti", any("L2" in (x or "") for x in sig), str(sig))
    up = houses[lv.index(2)] if 2 in lv else houses[0]
    hb = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {x:b.x+b.w/2, y:b.y+b.h/2}; }", up)
    await cam(pg, hb["x"], hb["y"], 5)
    await pg.screenshot(path=str(OUT / f"{name}-08-gelisen-konut.png"))

    # 9) araç satın al (Filo) → eğlence merkezi → düzenli tedarik
    await inp.press(pg.locator("[data-test=dock-fleet]")); await pg.wait_for_timeout(400)
    await inp.press(pg.get_by_role("tab", name="Araç al")); await pg.wait_for_timeout(300)
    nv0 = await pg.evaluate("__cd.sim.state.vehicles.length")
    await inp.press((await sheet(pg, inp)).get_by_role("button", name="Satın al")); await pg.wait_for_timeout(400)
    ok(f"{name}: Filo panelinden araç satın alındı", await pg.evaluate("__cd.sim.state.vehicles.length") == nv0 + 1)
    await pg.evaluate("__cd.setPanel('none')")
    await go(pg, inp)
    placed, fun = await place_confirm(pg, inp)
    if fun: await haul_until(pg, inp, fun)
    await fast(pg, 3)
    ok(f"{name}: eğlence merkezi kuruldu, görev tamam", placed and "rFun" in await claimed2(pg), str(fun))
    await go(pg, inp)
    ed = await pg.evaluate("__cd.ui.lineEdit && __cd.ui.lineEdit.draft")
    ok(f"{name}: 'Göster' eğlence merkezine hat düzenleyicisini açar (ürün: tüketim malı)", ed and ed["destId"] == fun and ed["product"] == "goods", json.dumps(ed))
    free = await pg.evaluate("(__cd.sim.state.vehicles.find(v=>!v.lineId)||{}).id")
    if free: await pg.evaluate("(id) => __cd.editLineDraft({vehicleId: id})", free)
    await inp.press(pg.locator("[data-test=line-save]")); await pg.wait_for_timeout(400)
    for _ in range(40):
        if "rFunSupply" in await claimed2(pg): break
        await fast(pg, 15)
    await fast(pg, 30)
    tickets = await pg.evaluate("(__cd.sim.state.today.byCategory.fun_tickets||0) + (__cd.sim.state.yesterday.byCategory.fun_tickets||0)")
    ok(f"{name}: eğlenceye 2 sefer, bilet geliri oluştu, görev tamam", "rFunSupply" in await claimed2(pg) and tickets > 0, f"bilet={tickets:.0f}")
    await pg.evaluate("__cd.setPanel('none')")

    # 10) depo kararı: pencere iki seçeneği karşılaştırır → ana depoyu genişlet
    await pg.evaluate("__cd.setPanel('none'); __cd.select(null)")
    await go(pg, inp)
    modal = await pg.locator(".depot-choice").inner_text() if await pg.locator(".depot-choice").count() else ""
    ok(f"{name}: depo kararı penceresi iki seçeneği bedel ve sonucuyla gösterir", "Doğuya yeni depo" in modal and "Ana depoyu genişlet" in modal and "hücre" in modal, modal[:120].replace("\n", " | "))
    await pg.screenshot(path=str(OUT / f"{name}-09-depo-karari.png"))
    await inp.press(pg.locator("[data-test=depot-expand]")); await pg.wait_for_timeout(600)
    # 2.5'ten beri her depo yükseltmesi malzeme + işçilik süren bir depo işidir ve aynı anda tek iş yürür:
    # kapasite ve rampa sırayla başlatılır, simülasyon saati ilerletilir (malzeme/süre kısayolu yok).
    # eksik malzeme depo iş kartındaki "Malzeme taşı" düğmesiyle gerçek araçla getirilir (oyuncu eylemi)
    for _ in range(80):
        if "rDepot" in await claimed2(pg): break
        haul = pg.locator(".works-card .btn.primary")
        if await haul.count() and await haul.first.is_enabled(): await inp.press(haul.first); await pg.wait_for_timeout(300)
        for up_btn in await pg.locator(".upgrades .btn.primary").all():
            if await up_btn.is_enabled(): await inp.press(up_btn); await pg.wait_for_timeout(300); break
        await fast(pg, 8)
    await fast(pg, 3)
    c2 = await pg.evaluate("({claimed: __cd.sim.state.chapter2.claimed.length, done: __cd.sim.state.chapter2.completed, flags: __cd.sim.state.chapter2.flags, plaza: __cd.sim.state.buildings.find(b=>b.kind==='plaza').open})")
    ok(f"{name}: depo kararı verildi; Bölüm 2 tamam, Nehir Meydanı açıldı", "rDepot" in await claimed2(pg) and c2["done"] and c2["plaza"], json.dumps(c2))
    pl = await pg.evaluate("() => { const b=__cd.sim.state.buildings.find(b=>b.kind==='plaza'); return {x:b.x+1, y:b.y+1}; }")
    await pg.evaluate("__cd.select(null); __cd.setPanel('none')")
    await cam(pg, pl["x"], pl["y"] + 2, 6)
    await pg.screenshot(path=str(OUT / f"{name}-10-nehir-meydani.png"))
    await cam(pg, pl["x"] + 4, pl["y"] + 4, 12)
    await pg.screenshot(path=str(OUT / f"{name}-11-nehir-mahallesi.png"))

    # 11) yangın hasarı kartından onarım (KURULUM: hasar durumu verilir; olasılık birim testte ölçülür)
    await pg.evaluate("(id) => { const h=__cd.sim.building(id); h.fire={phase:'damaged', t:0, covered:false}; __cd.selectAndFocus({type:'building', id}); }", houses[0])
    await pg.wait_for_timeout(600)
    cr = await pg.evaluate("__cd.sim.state.cash")
    rep = (await sheet(pg, inp)).get_by_role("button", name="Onar")
    if await rep.count(): await inp.press(rep); await pg.wait_for_timeout(400)
    ok(f"{name}: yangın hasarı kartında onarım düğmesi çalışır (oyun içi para)", await pg.evaluate("(id) => !__cd.sim.building(id).fire", houses[0]) and await pg.evaluate("__cd.sim.state.cash") < cr)
    await pg.evaluate("__cd.select(null)")

    # 12) kaydet / yükle
    before = await pg.evaluate("""() => { const s=__cd.sim.state; return JSON.stringify({c2: s.chapter2.completed, lv: s.buildings.filter(b=>b.kind==='house').map(b=>b.level), svc: s.buildings.filter(b=>['park','school','fun'].includes(b.kind)).length, lines: s.lines.length, plaza: s.buildings.find(b=>b.kind==='plaza').open, edits: s.roadEdits.length}); }""")
    await pg.evaluate("__cd.saveNow()"); await pg.wait_for_timeout(500)
    await pg.reload(); await pg.wait_for_timeout(2500)
    await inp.press(pg.get_by_role("button", name="Devam et")); await pg.wait_for_timeout(1500)
    after = await pg.evaluate("""() => { const s=__cd.sim.state; return JSON.stringify({c2: s.chapter2.completed, lv: s.buildings.filter(b=>b.kind==='house').map(b=>b.level), svc: s.buildings.filter(b=>['park','school','fun'].includes(b.kind)).length, lines: s.lines.length, plaza: s.buildings.find(b=>b.kind==='plaza').open, edits: s.roadEdits.length}); }""")
    ok(f"{name}: kayıttan dönünce yollar, binalar, kademeler, hatlar, bölüm ve meydan korunur", before == after, f"{before} / {after}")
    ok(f"{name}: sayfa hatası yok", not errs, "; ".join(errs[:3]))
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        await scenario(b, "telefon-dokunma", {"width": 844, "height": 390}, True)
        await scenario(b, "masaustu-fare", {"width": 1280, "height": 720}, False)
        await b.close()
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} geçti")
    sys.exit(1 if fails else 0)

asyncio.run(main())
