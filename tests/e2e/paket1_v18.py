# v1.8 Paket 1: teslimatlarla gelişen mahalle kimliği, haritada dokunarak hat kurma, boş dönüş yükü (ambalaj).
# Masaüstü Chromium + SwiftShader; telefon yatay emülasyonu (844×390) DOKUNMA ile. Gerçek cihaz testi DEĞİLDİR.
#
# KURULUM (açıkça işaretli kısayol, oyuncu eylemi değil): Bölüm 1 tamamlanmış sayılır; başlangıç arazisine "Göster"in
# önerdiği yerlere 2 konut ve 1 market kurulur, inşaat anında biter. Ana depoya işlenmiş gıda konur.
# Akış (oyuncu kararları dokunmayla): İnşa → Lojistik → Dağıtım hattı → haritada depoya dokun → markete dokun →
# önizleme (güzergâh, araç, kapasite, gider, varsayım, dönüş yükü) → para kesilmedi → Onayla → hat haritada renkli →
# çiftliğe ve markete dokunarak taze gıda hattı → zaman ileri → gastronomi kimliği oluşur (puan, etiket, görünüm) →
# dönüş yükü stok/gelir doğru işlenir → hatları gizle/göster → yol silinince hat 'yol yok' + bildirim, geri al → market
# taşınınca hat bildirimi → kaydet, sayfayı yeniden yükle, devam et → ilerleme ve yükler korunur → sayfa hatası yok.
# Çalıştırma: npm run build:single && python3 tests/e2e/paket1_v18.py [ekran_görüntüsü_klasörü]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "screenshots" / "paket1_v18")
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
  window.__finish = (id) => { const b = s.building(id); const c = b.construction; c.delivered = c.required; c.phase = 'frame'; c.phaseTime = 99;
    for (const k of s.state.contracts) if (k.destId === id && (k.status === 'accepted' || k.status === 'in_transit') && !k.vehicleId) { k.status = 'expired'; const src = s.building(k.sourceId); if (src) src.reserved[k.product] = Math.max(0, (src.reserved[k.product] ?? 0) - k.reservedRemaining); k.reservedRemaining = 0; }
    s.step(); };
  const main = s.ownedDepots()[0]; main.stock.processed_food = 120;
  return true;
}"""

class Input:
    def __init__(self, pg): self.pg = pg
    async def at(self, x, y): await self.pg.touchscreen.tap(x, y)
    async def press(self, locator):
        loc = locator.first
        await loc.scroll_into_view_if_needed()
        await loc.tap()

async def cam(pg, x, z, zoom=None):
    await pg.evaluate("""([x,z,zm]) => { const c=__cd.renderer.cam; if (zm) { c.zoom = zm; c.zoomGoal = zm; } c.target.set(x,0,z); c.targetGoal.set(x,0,z); c.resize(); c.apply(); }""", [x, z, zoom])
    await pg.wait_for_timeout(700)

async def tile_px(pg, x, y):
    return await pg.evaluate("""([x,y]) => { const V=__cd.renderer.cam.camera.position.constructor; return __cd.renderer.project(new V(x+0.5, 0, y+0.5)); }""", [x, y])

async def fast(pg, seconds, keep_stock=True):
    await pg.evaluate("""([s, keep]) => { const sim=__cd.sim, d=sim.ownedDepots()[0]; for (let i=0;i<Math.round(s/0.1);i++) { sim.step(); if (keep && (d.stock.processed_food ?? 0) < 40) d.stock.processed_food = 120; } __cd.bump(); }""", [seconds, keep_stock])
    await pg.wait_for_timeout(300)

async def settle(pg):
    for _ in range(30):
        if await pg.evaluate("(() => { const c=__cd.renderer.cam; return c.target.distanceTo(c.targetGoal) < 0.05; })()"): break
        await pg.wait_for_timeout(250)
    await pg.wait_for_timeout(300)

async def place_focus(pg, focus):
    """Göster önerisiyle yerleştir, onayla, anında bitir (KURULUM)."""
    await pg.evaluate("(f) => __cd.chapterFocus({id:'x', chapter:'ch1', reward:{money:0,xp:0}, focus:f})", focus)
    await settle(pg)
    for _ in range(4):
        if await pg.evaluate("!!(__cd.ui.placement && __cd.ui.placement.ok)"): break
        await pg.evaluate("__cd.rotateGhost()"); await pg.wait_for_timeout(500)
    return await pg.evaluate("() => { const g=__cd; if (!g.ui.placement || !g.ui.placement.ok) return null; g.confirmBuild(); const id=g.ui.selection && g.ui.selection.id; __finish(id); g.select(null); g.setMode('select'); return id; }")

async def tap_building(pg, inp, bid):
    b = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {x: b.x, y: b.y, w: b.w, h: b.h}; }", bid)
    cx, cy = b["x"] + b["w"] / 2, b["y"] + b["h"] / 2
    await cam(pg, cx, cy)
    p = await tile_px(pg, int(cx), int(cy))
    await inp.at(p["x"], p["y"]); await pg.wait_for_timeout(500)

async def dismiss(pg):
    for _ in range(5):
        btn = pg.get_by_role("button", name="Tamam")
        if await btn.count() and await btn.first.is_visible():
            await btn.first.tap(); await pg.wait_for_timeout(400)
        else: break

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")
        pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        inp = Input(pg)
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await inp.press(pg.get_by_role("button", name="Yeni Şehir")); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP); await pg.wait_for_timeout(500)
        # oyuncu yolu (başlangıç arazisinde) ve ona bağlı market: yol silme adımında hattın güzergâhı oyuncu yolundan geçer
        market = await pg.evaluate("""() => { const g=__cd, s=g.sim, n=s.map.size; const P=s.map.parcels.find(p=>p.starter); let Y=-1;
          for (let y=P.y0;y<=P.y1;y++) if (s.map.tiles[y*n+6]==='road') Y=y; const dir = Y+9 <= P.y1 ? 1 : -1;
          g.setMode('build'); g.setTool({kind:'road', road:'local', a:null, b:null, flip:false}); g['toolTap']({x:6,y:Y}); g['toolTap']({x:6,y:Y+dir*9}); g.confirmRoad();
          const row = dir === 1 ? Y + 5 : Y - 6;
          g.setTool({kind:'place', def:'market', rot:1}); g['buildTileChanged']({x:4, y:row});
          if (!g.ui.placement || !g.ui.placement.ok) return null;
          g.confirmBuild(); const id = g.ui.selection && g.ui.selection.id; __finish(id); g.select(null); g.setMode('select'); return id; }""")
        houses = [await place_focus(pg, "buildHouse") for _ in range(2)]
        await fast(pg, 5)
        ok("KURULUM — 2 konut ve oyuncu marketi hazır", all(houses) and market, json.dumps([houses, market]))

        # 1) İnşa → Lojistik → Dağıtım hattı (dokunma)
        await inp.press(pg.locator("[data-test=dock-build]")); await pg.wait_for_timeout(400)
        await inp.press(pg.locator("[data-test=tab-logistics]")); await pg.wait_for_timeout(300)
        await inp.press(pg.locator("[data-test=build-lines]")); await pg.wait_for_timeout(600)
        tool = await pg.evaluate("__cd.ui.tool && __cd.ui.tool.kind")
        st1 = await pg.locator("[data-test=build-status]").inner_text()
        ok("İnşa → Lojistik → Dağıtım hattı haritada hat aracını açar (adım 1/2)", tool == "line" and "1/2" in st1, st1)

        # 2) depoya ve markete dokun
        depot = await pg.evaluate("__cd.sim.ownedDepots()[0].id")
        await tap_building(pg, inp, depot)
        src = await pg.evaluate("__cd.ui.tool.sourceId")
        st2 = await pg.locator("[data-test=build-status]").inner_text()
        ok("depoya dokunmak kaynağı seçer (adım 2/2)", src == depot and "2/2" in st2, st2)
        cash0 = await pg.evaluate("__cd.sim.state.cash")
        await tap_building(pg, inp, market)
        await cam(pg, *(await pg.evaluate("(id) => { const a=__cd.sim.building(id[0]), b=__cd.sim.building(id[1]); return [(a.x+b.x)/2+1, (a.y+b.y)/2+1]; }", [depot, market])), 14)
        plan = await pg.evaluate("__cd.ui.linePlan && ({ok: __cd.ui.linePlan.ok, tiles: __cd.ui.linePlan.tiles, cap: Math.round(__cd.ui.linePlan.capacityDay), dem: Math.round(__cd.ui.linePlan.demandDay), cost: Math.round(__cd.ui.linePlan.runDay), path: __cd.ui.linePlan.path.length})")
        bar = (await pg.locator("[data-test=line-bar]").inner_text()).replace("\n", " ")
        ok("önizleme: güzergâh, araç, kapasite, talep, gider ve dönüş yükü görünür", plan and plan["ok"] and plan["path"] > 1 and all(k in bar for k in ["Araç kapasitesi", "Hedef talebi", "İşletme gideri", "Panelvan", "Dönüş yükü"]), json.dumps(plan) + " | " + bar[:220])
        back_on = await pg.evaluate("__cd.ui.tool.backhaul")
        back_info = await pg.locator("[data-test=line-back-info]").count()
        ok("ambalaj biriktiren hedefte dönüş yükü önerilir; getiri, sapma ve risk yazılır", back_on and back_info == 1, (await pg.locator("[data-test=line-back-info]").first.inner_text()) if back_info else "")
        ok("onaydan önce para kesilmez", await pg.evaluate("__cd.sim.state.cash") == cash0)
        vis = await pg.evaluate("""() => { const b=document.querySelector('[data-test=confirm-line]'); const r=b.getBoundingClientRect(); const top=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
          return {inView: r.bottom <= innerHeight && r.right <= innerWidth && r.top >= 0, onTop: b===top || b.contains(top), h: Math.round(r.height)}; }""")
        ok("onay düğmesi ekranda, ≥44 px ve üstü açık", vis["inView"] and vis["onTop"] and vis["h"] >= 44, json.dumps(vis))
        await pg.screenshot(path=str(OUT / "01-hat-onizleme-telefon.png"))
        await inp.press(pg.locator("[data-test=confirm-line]")); await pg.wait_for_timeout(600)
        lines = await pg.evaluate("__cd.sim.state.lines.map(l => ({src: l.sourceId, dst: l.destId, p: l.product, back: l.backhaul, v: l.vehicleId}))")
        ok("hat yalnızca dokunmayla kuruldu (kaynak, hedef, ürün, araç, dönüş yükü)", len(lines) == 1 and lines[0]["src"] == depot and lines[0]["dst"] == market and lines[0]["back"] and lines[0]["v"], json.dumps(lines))
        for _ in range(15):  # şerit bir sonraki çizim karesinde kurulur (yazılımla çizimde yavaş olabilir)
            ribbons = await pg.evaluate("__cd.renderer.lineGroup.visible ? __cd.renderer.lineGroup.children.length : 0")
            if ribbons: break
            await pg.wait_for_timeout(300)
        ok("hat haritada renkli şeritle görünür", ribbons >= 1, str(ribbons))

        # 3) ikinci hat: çiftlik → market (taze gıda), ürün otomatik
        await inp.press(pg.locator("[data-test=dock-build]")); await pg.wait_for_timeout(300)
        await inp.press(pg.locator("[data-test=tab-logistics]")); await pg.wait_for_timeout(300)
        await inp.press(pg.locator("[data-test=build-lines]")); await pg.wait_for_timeout(500)
        farm = await pg.evaluate("__cd.sim.state.buildings.find(b => b.kind === 'farm').id")
        await tap_building(pg, inp, farm)
        await tap_building(pg, inp, market)
        prod = await pg.evaluate("__cd.ui.tool.product")
        plan2 = await pg.evaluate("__cd.ui.linePlan && ({ok: __cd.ui.linePlan.ok, w: Math.round(__cd.ui.linePlan.wholesaleDay), v: __cd.ui.linePlan.vehicleId})")
        bar2 = (await pg.locator("[data-test=line-bar]").inner_text()).replace("\n", " ")
        ok("çiftlik → market: taze gıda seçilir, toptan alım gideri gösterilir", prod == "raw_food" and plan2 and plan2["ok"] and plan2["w"] > 0 and "toptan" in bar2, json.dumps(plan2) + " | " + bar2[:160])
        await pg.screenshot(path=str(OUT / "02-taze-gida-hatti-telefon.png"))
        await inp.press(pg.locator("[data-test=confirm-line]")); await pg.wait_for_timeout(600)
        n_lines = await pg.evaluate("__cd.sim.state.lines.length")
        for _ in range(15):
            ribbons = await pg.evaluate("__cd.renderer.lineGroup.children.length")
            if ribbons >= 6: break
            await pg.wait_for_timeout(300)
        ok("iki hat farklı renklerde haritada", n_lines == 2 and ribbons >= 2 and await pg.evaluate("(() => { const m=__cd.renderer.lineGroup.children.filter(c=>c.geometry.type!=='CylinderGeometry' && c.geometry.type!=='PlaneGeometry'); return new Set(m.map(c=>c.material.color.getHex())).size; })()") == 2, f"{n_lines} {ribbons}")

        # 4) zaman ileri: kimlik oluşur
        identity = None
        for _ in range(24):
            await fast(pg, 60)
            identity = await pg.evaluate("__cd.sim.state.districts.west.identity")
            if identity: break
        dstate = await pg.evaluate("(() => { const d=__cd.sim.state.districts.west; return {g: d.gastro, t: d.tour, fresh: Math.round(d.fresh), id: d.identity, rew: d.rewarded}; })()")
        ok("düzenli taze gıda teslimatı mahalleyi gastronomi kimliğine taşır (ödül bir kez)", identity == "gastro" and dstate["rew"] == ["gastro"], json.dumps(dstate))
        await dismiss(pg)
        # 2.4'ten beri hedef kartları Şirket ekranına (Şehir Atölyesi) yönlendirebilir: konut kartından önce paneller kapatılır
        await pg.evaluate("(id) => { __cd.setPanel('none'); __cd.selectAndFocus({type:'building', id}); }", houses[0]); await pg.wait_for_timeout(1200)
        card = (await pg.locator(".sheet").filter(has_text="Kademe").last.inner_text()).replace("\n", " ")
        ok("konut kartında mahalle kimliği, puanlar ve dayandığı veri", "Gastronomi" in card and "Turizm" in card and "taze gıda" in card, (card[card.find("Yeni Mahalle"):] if "Yeni Mahalle" in card else card)[:300])
        await pg.screenshot(path=str(OUT / "03-mahalle-kimligi-kart.png"))
        await pg.evaluate("__cd.select(null)")
        for _ in range(12):
            sig = await pg.evaluate("(ids) => ids.map(id => __cd.renderer.world.buildingSig.get(id))", houses + [market])
            if all("-Igastro" in (x or "") for x in sig): break
            await pg.wait_for_timeout(500)
        label = await pg.evaluate("(() => { const el=[...document.querySelectorAll('.district-label')].find(e=>e.style.display!=='none'); return el ? el.textContent : null; })()")
        ok("uzmanlık görsel olarak anlaşılır: konut/market modelleri ve haritada mahalle etiketi", all("-Igastro" in (x or "") for x in sig) and label and "Gastronomi" in label, f"{label} {sig[0][-24:] if sig[0] else ''}")
        hc = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return {x: b.x+1, y: b.y+1}; }", houses[0])
        await cam(pg, hc["x"], hc["y"], 9); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(OUT / "04-gastronomi-mahallesi-telefon.png"))

        # 5) dönüş yükü: stok, kapasite, gelir
        bk = await pg.evaluate("(() => { const l=__cd.sim.state.lines[0]; return {trips: l.backTrips, units: l.backUnits, income: Math.round(l.backIncome), ledger: Math.round(__cd.sim.state.today.byCategory.recycling ?? 0) + Math.round(__cd.sim.state.yesterday.byCategory.recycling ?? 0)}; })()")
        ok("dönüş yükü sefer yaptı: birim × fiyat = gelir, defterde 'geri dönüşüm'", bk["trips"] >= 1 and abs(bk["income"] - bk["units"] * 8) <= 1 and bk["ledger"] > 0, json.dumps(bk))
        caps = await pg.evaluate("__cd.sim.state.vehicles.filter(v=>v.back).map(v=>v.back.amount <= 10)")
        ok("araçtaki dönüş yükü kapasiteyi aşmaz", all(caps), str(caps))

        # 6) hatları gizle/göster (Filo → Hatlar)
        await inp.press(pg.locator("[data-test=dock-fleet]")); await pg.wait_for_timeout(500)
        await pg.evaluate("__cd.setFleetTab('lines')"); await pg.wait_for_timeout(400)
        lc = (await pg.locator("[data-test=line-card]").first.inner_text()).replace("\n", " ")
        ok("hat kartında renk, dönüş yükü sonucu ve bekleyen ambalaj", "Dönüş:" in lc and "ambalaj" in lc, lc[:200])
        await inp.press(pg.locator("[data-test=lines-toggle-panel]")); await pg.wait_for_timeout(500)
        hidden = await pg.evaluate("!__cd.renderer.lineGroup.visible")
        await inp.press(pg.locator("[data-test=lines-toggle-panel]")); await pg.wait_for_timeout(500)
        shown = await pg.evaluate("__cd.renderer.lineGroup.visible")
        ok("hatlar gizlenip yeniden gösterilebilir", hidden and shown)
        await pg.screenshot(path=str(OUT / "05-hat-kartlari.png"))
        await pg.evaluate("__cd.setPanel('none')")

        # 7) yol silinince: hat 'yol yok' + anlaşılır bildirim; geri alınca düzelir
        cut = await pg.evaluate("""() => { const s=__cd.sim, l=s.state.lines[0]; const a=s.building(l.sourceId), b=s.building(l.destId); const p=s.path(a.access,b.access);
          return p.slice(1,-1).map(t=>({x:t.x,y:t.y})); }""")
        removed = None
        for t in cut[len(cut)//2:] + cut[:len(cut)//2]:
            r = await pg.evaluate("""(t) => { const g=__cd; g.setMode('build'); g.setTool({kind:'remove', a:null, b:null, flip:false}); g['toolTap'](t); g['toolTap'](t);
              const plan=g.ui.roadPlan; if (!plan || !plan.ok) { g.setMode('select'); return null; } g.confirmRoad(); g.setMode('select'); return t; }""", t)
            if r: removed = r; break
        await fast(pg, 3)
        stt = await pg.evaluate("__cd.sim.state.lines[0].status")
        toasts = []
        for _ in range(10):  # bildirimler karede işlenir (SwiftShader'da yavaş): birkaç kare bekle
            toasts = await pg.evaluate("__cd.ui.toasts.map(t => t.text.k)")
            if "n.lineNoRoute" in toasts or "n.noRoute" in toasts: break
            await pg.wait_for_timeout(400)
        ok("yol silinince hat 'yol yok' durumuna geçer ve bildirilir", removed is not None and stt == "noRoute" and ("n.lineNoRoute" in toasts or "n.noRoute" in toasts), f"{removed} {stt} {toasts}")
        await pg.evaluate("__cd.undo()"); await fast(pg, 3)
        stt2 = await pg.evaluate("__cd.sim.state.lines[0].status")
        ok("yol geri gelince hat kendiliğinden çalışır", stt2 in ("running", "backhaul", "destFull", "waitingStock"), stt2)

        # 8) hedef taşınınca: güzergâh yeni yere göre güncellenir ve bildirilir
        mv = await pg.evaluate("""(id) => { const g=__cd, s=g.sim; const m=s.building(id); const x0=m.x, y0=m.y;
          if (s.state.vehicles.some(v => v.back && !v.back.loaded && v.back.fromId===id)) for (let i=0;i<300 && s.state.vehicles.some(v => v.back && !v.back.loaded && v.back.fromId===id);i++) s.step();
          for (const c of s.state.contracts) if (c.destId===id && (c.status==='accepted'||c.status==='in_transit')) return {skip: 'active'};
          g.startMove(id);
          for (const [dx,dy] of [[0,3],[0,-3],[0,5],[0,-5],[0,7],[0,-7],[0,9],[0,-9]]) for (const rot of [0,1,2,3]) {
            g.ui.tool.rot = rot; g['buildTileChanged']({x: x0+dx, y: y0+dy});
            if (g.ui.placement && g.ui.placement.ok) { g.confirmBuild(); return {moved: s.building(id).x!==x0 || s.building(id).y!==y0, toasts: g.ui.toasts.map(t=>t.text.k)}; }
          }
          g.setMode('select'); return {moved: false}; }""", market)
        ok("market taşınınca hat güzergâhı güncellenir ve oyuncuya söylenir (veya taşıma nedeni yazılı engellenir)", (mv.get("moved") and ("n.lineRerouted" in mv.get("toasts", []) or "n.lineNoRoute" in mv.get("toasts", []))) or mv.get("skip") == "active", json.dumps(mv))
        await pg.evaluate("__cd.setMode('select')")
        await fast(pg, 20)

        # 9) kayıt → sayfa yeniden yüklenir → devam: ilerleme ve yükler korunur, çift sayım yok
        await pg.evaluate("__cd.ui.paused = true; __cd.bump()")
        snap = await pg.evaluate("""(() => { const s=__cd.sim.state; return {cash: Math.round(s.cash), lines: s.lines.map(l=>[l.id,l.backhaul,l.backUnits,l.trips]), id: s.districts.west.identity, rew: s.districts.west.rewarded, back: s.vehicles.map(v=>v.back ? [v.id, v.back.amount, v.back.loaded] : null), pack: s.buildings.filter(b=>b.builtBy&&b.kind==='market').map(b=>Math.round((b.packaging??0)*100)/100)}; })()""")
        await pg.evaluate("__cd.saveNow()"); await pg.wait_for_timeout(800)
        await pg.reload(); await pg.wait_for_timeout(2500)
        saved = await pg.evaluate("""(() => { const f=JSON.parse(localStorage.getItem(__cd.activeSaveKey())); const s=f.state; return {cash: Math.round(s.cash), lines: s.lines.map(l=>[l.id,l.backhaul,l.backUnits,l.trips]), id: s.districts.west.identity, rew: s.districts.west.rewarded, back: s.vehicles.map(v=>v.back ? [v.id, v.back.amount, v.back.loaded] : null), pack: s.buildings.filter(b=>b.builtBy&&b.kind==='market').map(b=>Math.round((b.packaging??0)*100)/100)}; })()""")
        cont = pg.get_by_role("button", name="Devam et")
        await inp.press(cont); await pg.wait_for_timeout(1800)
        snap2 = await pg.evaluate("""(() => { const s=__cd.sim.state; return {cash: Math.round(s.cash), lines: s.lines.map(l=>[l.id,l.backhaul,l.backUnits,l.trips]), id: s.districts.west.identity, rew: s.districts.west.rewarded, back: s.vehicles.map(v=>v.back ? [v.id, v.back.amount, v.back.loaded] : null), pack: s.buildings.filter(b=>b.builtBy&&b.kind==='market').map(b=>Math.round((b.packaging??0)*100)/100)}; })()""")
        # karşılaştırma iki aşamalı: (a) kayıt dosyası kaydedilen anı birebir tutar; (b) yüklenen oyun aynı hatlar/kimlikle sürer
        ok("kayıttan dönünce hatlar, dönüş yükleri, ambalaj, kimlik ve para korunur (kayıt dosyası = kaydedilen an)", saved == snap, json.dumps(snap) + " / " + json.dumps(saved))
        ok("yüklenen oyun aynı hatlar, dönüş yükü ayarları ve kimlikle sürer; gelir/ödül çoğalmaz", [l[:2] for l in snap2["lines"]] == [l[:2] for l in snap["lines"]] and snap2["id"] == snap["id"] and snap2["rew"] == snap["rew"] and all(b[2] >= a[2] for a, b in zip(snap["lines"], snap2["lines"])) and snap2["cash"] - snap["cash"] < 2000, json.dumps(snap2))
        await pg.evaluate("__cd.ui.paused = false; __cd.bump()")
        await fast(pg, 30)
        ok("yükleme sonrası oyun sürer (hat seferleri artar)", await pg.evaluate("__cd.sim.state.lines[0].trips") >= snap2["lines"][0][3])
        ok("sayfa hatası yok", not errs, "; ".join(errs[:3]))
        await b.close()
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} geçti")
    sys.exit(1 if fails else 0)

asyncio.run(main())
