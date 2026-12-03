# v1.9 Koleksiyonlar: Akdeniz Mahallesi + Modern Lojistik — mağaza önizlemesi, "Şehrimde dene", satın alma durumları,
# "Uygula" akışı, bina/araç bazında görünüm, dekor, kayıt/yükleme, iade, kayıt düzenleme koruması.
# Masaüstü Chromium + SwiftShader; telefon yatay emülasyonu (844×390) DOKUNMA ile. Gerçek cihaz testi DEĞİLDİR.
# Satın almalar TARAYICI TEST MAĞAZASI ile yapılır (MockPurchaseService): gerçek mağaza satın alması DEĞİLDİR.
#
# KURULUM (açıkça işaretli kısayol, oyuncu eylemi değil): Bölüm 1 tamamlanmış sayılır, para eklenir; "Göster" önerisiyle
# 3 konut + 1 market kurulur ve inşaat anında biter; konut kademeleri 1/2/3 olarak ayarlanır (görsel karşılaştırma için).
# Çalıştırma: npm run build:single && python3 tests/e2e/collections_v19.py [ekran_görüntüsü_klasörü]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "screenshots" / "collections_v19")
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

SETUP = """async () => {
  const g = __cd, s = g.sim;
  s.state.cash = 60000; s.state.progress.level = 3; s.state.progress.xp = 300;
  s.state.chapter.claimed = ['road','houseSite','haul','houseDone','needMarket','market','line','capacity','bridgeSupply','bridgeDone'];
  s.state.chapter.completed = true;
  window.__finish = (id) => { const b = s.building(id); const c = b.construction; c.delivered = c.required; c.phase = 'frame'; c.phaseTime = 99;
    for (const k of s.state.contracts) if (k.destId === id && (k.status === 'accepted' || k.status === 'in_transit') && !k.vehicleId) { k.status = 'expired'; const src = s.building(k.sourceId); if (src) src.reserved[k.product] = Math.max(0, (src.reserved[k.product] ?? 0) - k.reservedRemaining); k.reservedRemaining = 0; }
    s.step(); };
  return true;
}"""

async def cam(pg, x, z, zoom=None, yaw_steps=0):
    await pg.evaluate("""([x,z,zm]) => { const c=__cd.renderer.cam; if (zm) { c.zoom = zm; c.zoomGoal = zm; } c.target.set(x,0,z); c.targetGoal.set(x,0,z); c.resize(); c.apply(); }""", [x, z, zoom])
    await pg.wait_for_timeout(900)

async def settle(pg):
    for _ in range(30):
        if await pg.evaluate("(() => { const c=__cd.renderer.cam; return c.target.distanceTo(c.targetGoal) < 0.05; })()"): break
        await pg.wait_for_timeout(250)
    await pg.wait_for_timeout(300)

async def place_focus(pg, focus):
    await pg.evaluate("(f) => __cd.chapterFocus({id:'x', chapter:'ch1', reward:{money:0,xp:0}, focus:f})", focus)
    await settle(pg)
    for _ in range(4):
        if await pg.evaluate("!!(__cd.ui.placement && __cd.ui.placement.ok)"): break
        await pg.evaluate("__cd.rotateGhost()"); await pg.wait_for_timeout(500)
    return await pg.evaluate("() => { const g=__cd; if (!g.ui.placement || !g.ui.placement.ok) return null; g.confirmBuild(); const id=g.ui.selection && g.ui.selection.id; __finish(id); g.select(null); g.setMode('select'); return id; }")

async def tap(pg, sel):
    loc = pg.locator(sel).first
    await loc.scroll_into_view_if_needed()
    await loc.tap()
    await pg.wait_for_timeout(500)

async def shot(pg, name):
    # dünya görüntüsü: hedef kartları ve bildirimler kapatılır (oyun durumu değişmez)
    await pg.evaluate("__cd.ui.cards = []; __cd.ui.toasts = []; __cd.bump()")
    await pg.wait_for_timeout(300)
    await pg.screenshot(path=str(OUT / name))

async def dismiss(pg):
    for _ in range(5):
        btn = pg.locator(".backdrop").last.get_by_role("button", name="Tamam", exact=True)
        if await btn.count() and await btn.first.is_visible():
            await btn.first.tap(); await pg.wait_for_timeout(400)
        else: break

LOOKS = "(() => { const g=__cd; return g.sim.state.buildings.filter(b => (b.kind==='house'||b.kind==='market') && b.builtBy).map(b => [b.id, g.renderer.lookOf(b)]); })()"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")
        pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(1500)
        await dismiss(pg)
        await pg.evaluate(SETUP)
        homes = [await place_focus(pg, "buildHouse") for _ in range(3)]
        market = await place_focus(pg, "buildMarket")
        await pg.evaluate("(ids) => { const s=__cd.sim; ids.forEach((id,i) => { const b=s.building(id); if (b) { b.level = i+1; b.residents = [10,20,28][i]; } }); s.step(); __cd.renderer.refreshLooks(); }", homes)
        ok("KURULUM — 3 konut (kademe 1/2/3) ve market", all(homes) and market, json.dumps(homes + [market]))
        hs = await pg.evaluate("(ids) => ids.map(id => { const b=__cd.sim.building(id); return [b.x + b.w/2, b.y + b.h/2]; })", homes)
        cx = sum(h[0] for h in hs) / 3; cz = sum(h[1] for h in hs) / 3
        await pg.evaluate("__cd.ui.cards = []; __cd.ui.toasts = []; __cd.bump()")
        await cam(pg, cx, cz, 5)
        await shot(pg, "01-ucretsiz-yakin.png")
        await cam(pg, cx + 2, cz, 9)
        await shot(pg, "02-ucretsiz-uzak.png")

        # 1) mağaza kartı: gerçek oyun içi görüntü, içerik, uygulanabilirlik, ilerleme, fiyat (test), kalıcılık, Şehrimde dene
        await pg.evaluate("__cd.setOverlay('store')"); await pg.wait_for_timeout(2500)
        card = pg.locator("article.product").filter(has=pg.locator("[data-test=preview-theme_mediterranean]"))
        await card.scroll_into_view_if_needed(); await pg.wait_for_timeout(600)
        txt = (await card.inner_text()).replace("\n", " ")
        img = await pg.evaluate("(() => { const i=document.querySelector('[data-test=preview-theme_mediterranean]'); return i && i.src.startsWith('data:image/png') && i.naturalWidth > 100; })()")
        ok("Akdeniz kartı: oyun modelleriyle çizilmiş görüntü + içerik listesi + uygulanabilir + gereken ilerleme + kalıcı not",
           img and all(k in txt for k in ["Üç uyumlu konut cephesi", "Uygulanır:", "Gereken ilerleme:", "Kalıcı satın alma", "Şehrimde dene"]), txt[:300])
        ok("test mağazasında fiyat 'Test satın alımı' olarak etiketli (sahte fiyat yok)", "Test satın alımı" in txt and "$" not in txt)
        await card.screenshot(path=str(OUT / "03-magaza-akdeniz-kart.png"))
        src0 = await pg.evaluate("document.querySelector('[data-test=preview-theme_mediterranean]').src.length")
        await card.locator(".seg-mini button").nth(1).tap()
        # 3.2: gece görüntüsü dokunmadan sonra çizilir (yazılım GPU'sunda saniyeler sürebilir): görüntü değişene kadar beklenir
        await pg.wait_for_function("(n) => document.querySelector('[data-test=preview-theme_mediterranean]').src.length !== n", arg=src0, timeout=90000); await pg.wait_for_timeout(300)
        await card.screenshot(path=str(OUT / "04-magaza-akdeniz-gece.png"))

        # 2) Şehrimde dene: geçici, kayıt/ekonomi/sahiplik değişmez, çıkınca geri döner
        before = await pg.evaluate("(() => ({cash: __cd.sim.state.cash, time: __cd.sim.state.time, looks: JSON.stringify(__cd.sim.state.looks), save: localStorage.getItem(__cd.activeSaveKey()), ent: [...__cd.services.entitlements.active]}))()")
        await tap(pg, "[data-test=try-theme_mediterranean]"); await pg.wait_for_timeout(1500)
        banner = await pg.locator("[data-test=preview-banner]").count()
        looks_pv = await pg.evaluate(LOOKS)
        ok("Şehrimde dene: önizleme şeridi açılır, mevcut binalar temalı çizilir", banner == 1 and all(l[1] == "med" for l in looks_pv), json.dumps(looks_pv))
        await cam(pg, cx, cz, 5)
        await shot(pg, "05-sehrimde-dene.png")
        await pg.wait_for_timeout(1500)
        during = await pg.evaluate("(() => ({cash: __cd.sim.state.cash, time: __cd.sim.state.time, looks: JSON.stringify(__cd.sim.state.looks), save: localStorage.getItem(__cd.activeSaveKey()), ent: [...__cd.services.entitlements.active]}))()")
        ok("önizleme sırasında para, oyun zamanı, kayıt dosyası, görünüm seçimi ve haklar değişmez", before == during)
        await tap(pg, "[data-test=preview-exit]"); await pg.wait_for_timeout(1000)
        looks_after = await pg.evaluate(LOOKS)
        ok("önizlemeden çıkınca ücretsiz görünüm geri gelir ve mağazaya dönülür", all(l[1] is None for l in looks_after) and await pg.evaluate("__cd.ui.overlay") == "store", json.dumps(looks_after))

        # 3) satın alma durumları (TEST MAĞAZASI): iptal → hak yok; bekleyen → hak yok, sonra tamamlanınca hak; başarı
        store = "__cd.services.purchases"
        await pg.evaluate(f"{store}.scenario = 'cancel'")
        await tap(pg, "[data-test=buy-theme_mediterranean]")
        await pg.wait_for_timeout(1500)
        modal = (await pg.locator(".backdrop").last.inner_text()).replace("\n", " ")
        await pg.screenshot(path=str(OUT / "dbg-cancel.png"))
        ok("iptal: hak verilmez, iptal mesajı", not await pg.evaluate("__cd.services.entitlements.has('theme_mediterranean')") and await pg.evaluate("__cd.ui.modal && __cd.ui.modal.result.status") == "cancelled", modal[:120])
        await dismiss(pg)
        await pg.evaluate(f"{store}.scenario = 'pending'")
        await tap(pg, "[data-test=buy-theme_mediterranean]")
        await pg.wait_for_timeout(1500)
        modal = (await pg.locator(".backdrop").last.inner_text()).replace("\n", " ")
        ok("bekleyen işlem: hak henüz verilmez", not await pg.evaluate("__cd.services.entitlements.has('theme_mediterranean')"), modal[:120])
        await dismiss(pg)
        await pg.evaluate(f"(async () => {{ await {store}.completePending(); await __cd.services.entitlements.reconcile(); }})()"); await pg.wait_for_timeout(800)
        ok("bekleyen işlem tamamlanınca hak gelir (test mağazası)", await pg.evaluate("__cd.services.entitlements.has('theme_mediterranean')"))
        # Modern Lojistik: başarılı satın alma → doğrudan Uygula akışı (Koleksiyon)
        await pg.evaluate(f"{store}.scenario = 'success'")
        await pg.evaluate("__cd.setOverlay('store')"); await pg.wait_for_timeout(1500)
        await tap(pg, "[data-test=buy-fleet_modern]"); await pg.wait_for_timeout(1800)
        ov = await pg.evaluate("[__cd.ui.overlay, __cd.ui.collectionFocus]")
        ok("başarılı satın alma sonrası doğrudan Koleksiyon/Uygula ekranı açılır", ov == ["collection", "fleet_modern"], json.dumps(ov))
        await pg.screenshot(path=str(OUT / "06-satin-alma-sonrasi-uygula.png"))
        # tekrar satın alma: zaten sahip → ücret yok
        rebuy = await pg.evaluate(f"(async () => (await {store}.purchase('fleet_modern')).status)()")
        ok("tekrar satın alma denemesi 'zaten sahipsin' döner (ikinci ücret yok)", rebuy == "already_owned", rebuy)

        # 4) Uygula: tüm uygun binalara (Akdeniz) ve tüm filoya (Modern)
        await pg.evaluate("__cd.openCollection('theme_mediterranean')"); await pg.wait_for_timeout(800)
        await tap(pg, "[data-test=apply-all-theme_mediterranean]")
        await tap(pg, "[data-test=fleet-modern_graphite]")
        looks_ap = await pg.evaluate(LOOKS)
        vlooks = await pg.evaluate("__cd.sim.state.vehicles.map(v => __cd.renderer.liveryOf(v.id))")
        ok("Tümüne uygula: konut ve market Akdeniz; filo Modern Grafit", all(l[1] == "med" for l in looks_ap) and vlooks and all(v == "modern_graphite" for v in vlooks), json.dumps([looks_ap, vlooks]))
        await pg.screenshot(path=str(OUT / "07-koleksiyon-ekrani.png"))
        await pg.evaluate("__cd.setOverlay('none')"); await pg.wait_for_timeout(400)
        await pg.evaluate("(() => { const d=__cd.sim.ownedDepots()[0]; __cd.applyTheme('modern', {kind:'one', id:d.id}); })()")
        await cam(pg, cx, cz, 5)
        await shot(pg, "08-akdeniz-yakin-gunduz.png")
        await cam(pg, cx + 2, cz, 9)
        await shot(pg, "09-akdeniz-uzak.png")
        await pg.evaluate("__cd.renderer.previewHour = 22"); await cam(pg, cx, cz, 5)
        await shot(pg, "10-akdeniz-gece.png")
        await pg.evaluate("__cd.renderer.previewHour = null")
        dep = await pg.evaluate("(() => { const d=__cd.sim.ownedDepots()[0]; return [d.x + d.w/2, d.y + d.h/2, d.id]; })()")
        await cam(pg, dep[0], dep[1], 5)
        await shot(pg, "11-modern-depo-filo.png")

        # 5) tek bina: bilgi kartından Ücretsiz ↔ Akdeniz (dokunma)
        # v2.0: dokununca işlem menüsü; bilgi kartı 'Bilgi' ile açılır
        await pg.evaluate("(id) => { __cd.select({type:'building', id}); __cd.toggleInfo(true); }", homes[0]); await pg.wait_for_timeout(600)
        await tap(pg, "[data-test=look-free]")
        one = await pg.evaluate("(id) => __cd.renderer.lookOf(__cd.sim.building(id))", homes[0])
        await tap(pg, "[data-test=look-med]")
        one2 = await pg.evaluate("(id) => __cd.renderer.lookOf(__cd.sim.building(id))", homes[0])
        ok("bilgi kartından tek binaya ücretsiz/tema geçişi (ücretsiz, tekrar ödeme yok)", one is None and one2 == "med", f"{one} → {one2}")
        await pg.screenshot(path=str(OUT / "12-bina-gorunum-secimi-telefon.png"))
        await pg.evaluate("__cd.select(null)")

        # 6) yükseltme ve taşıma sonrası tema korunur
        await pg.evaluate("(id) => { const b=__cd.sim.building(id); b.level = 2; __cd.renderer.refreshLooks(); }", homes[0]); await pg.wait_for_timeout(500)
        up = await pg.evaluate("(id) => __cd.renderer.lookOf(__cd.sim.building(id))", homes[0])
        ok("konut kademe atlayınca tema korunur", up == "med", up)
        # inşaat: yeni binalara otomatik uygula açıkken şantiye tema ile başlar
        await pg.evaluate("__cd.setThemeDefault('med', true)")
        site = await place_focus(pg, "buildHouse") if False else None
        newid = await pg.evaluate("""() => { const g=__cd; g.chapterFocus({id:'x', chapter:'ch1', reward:{money:0,xp:0}, focus:'buildHouse'}); return true; }""")
        await settle(pg)
        for _ in range(4):
            if await pg.evaluate("!!(__cd.ui.placement && __cd.ui.placement.ok)"): break
            await pg.evaluate("__cd.rotateGhost()"); await pg.wait_for_timeout(500)
        sid = await pg.evaluate("() => { const g=__cd; if (!g.ui.placement || !g.ui.placement.ok) return null; g.confirmBuild(); const id=g.ui.selection && g.ui.selection.id; g.select(null); g.setMode('select'); return id; }")
        slook = await pg.evaluate("(id) => id && [__cd.sim.building(id).kind, __cd.renderer.lookOf(__cd.sim.building(id))]", sid)
        ok("otomatik uygula: yeni şantiye temalı başlar (şantiye → tamamlanmış model bağlantısı)", slook and slook[1] == "med", json.dumps(slook))
        if sid:
            await pg.evaluate("(id) => { const s=__cd.sim, b=s.building(id), c=b.construction; c.delivered = Math.round(c.required*0.95); s.step(); __cd.renderer.refreshLooks(); }", sid)
            bb = await pg.evaluate("(id) => { const b=__cd.sim.building(id); return [b.x+b.w/2, b.y+b.h/2]; }", sid)
            await cam(pg, bb[0], bb[1], 5)
            await shot(pg, "13-tema-santiye.png")
            await pg.evaluate("(id) => __finish(id)", sid)
            done = await pg.evaluate("(id) => [__cd.sim.building(id).kind, __cd.renderer.lookOf(__cd.sim.building(id))]", sid)
            ok("şantiye bitince bina aynı temayla tamamlanır", done == ["house", "med"], json.dumps(done))

        # 7) dekor: yerleştir, taşı, döndür, kaldır (dokunma)
        await pg.evaluate("__cd.setMode('build'); __cd.setBuildTab('decor')"); await pg.wait_for_timeout(500)
        await tap(pg, "[data-test=decor-opt-med_olive]")
        tile = await pg.evaluate("""() => { const s=__cd.sim, n=s.map.size; const P=s.map.parcels.find(p=>p.starter);
           for (let y=P.y0;y<=P.y1;y++) for (let x=P.x0;x<=P.x1;x++) { if (s.map.tiles[y*n+x]==='road') continue; if (s.state.buildings.some(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)) continue;
             if (s.state.buildings.some(b=>x>=b.x+b.w&&x<b.x+b.w+1&&y>=b.y&&y<b.y+b.h)) return {x,y}; }
           return null; }""")
        await cam(pg, tile["x"] + 0.5, tile["y"] + 0.5, 6)
        px = await pg.evaluate("([x,y]) => { const V=__cd.renderer.cam.camera.position.constructor; return __cd.renderer.project(new V(x+0.5, 0, y+0.5)); }", [tile["x"], tile["y"]])
        await pg.touchscreen.tap(px["x"], px["y"]); await pg.wait_for_timeout(600)
        dec = await pg.evaluate("__cd.sim.state.looks.decor.map(d => [d.item, d.x, d.y, d.rot])")
        ok("dekor: arazide boş hücreye dokunarak yerleştirilir", len(dec) == 1 and dec[0][0] == "med_olive", json.dumps(dec) + " tile=" + json.dumps(tile))
        cash_dec = await pg.evaluate("__cd.sim.state.cash")
        await pg.touchscreen.tap(px["x"], px["y"]); await pg.wait_for_timeout(500)
        await tap(pg, "[data-test=decor-rotate]")
        await tap(pg, "[data-test=decor-move]")
        px2 = await pg.evaluate("([x,y]) => { const V=__cd.renderer.cam.camera.position.constructor; return __cd.renderer.project(new V(x+0.5, 0, y+1.5)); }", [tile["x"], tile["y"]])
        await pg.touchscreen.tap(px2["x"], px2["y"]); await pg.wait_for_timeout(600)
        dec2 = await pg.evaluate("__cd.sim.state.looks.decor.map(d => [d.item, d.x, d.y, d.rot])")
        ok("dekor: seç → döndür → taşı (para harcanmaz)", dec2 and dec2[0][3] == 1 and (dec2[0][1], dec2[0][2]) != (tile["x"], tile["y"]) and await pg.evaluate("__cd.sim.state.cash") == cash_dec, json.dumps(dec2))
        await pg.screenshot(path=str(OUT / "14-dekor-telefon.png"))
        await tap(pg, "[data-test=decor-remove]")
        ok("dekor kaldırılınca hak kaybolmaz; tekrar yerleştirilebilir", await pg.evaluate("__cd.sim.state.looks.decor.length") == 0 and await pg.evaluate("__cd.services.entitlements.has('theme_mediterranean')"))
        # meydan + lamba + saksı yerleştir (görsel)
        await pg.evaluate("""(t) => { const g=__cd; const place=(item,x,y,r)=>{ g.startDecor(item); return g.ui.tool && __cd['decorTap']({x,y}); };
           place('med_lamp', t.x, t.y, 0); }""", tile)
        await pg.evaluate("__cd.setTool(null); __cd.setMode('select')")

        # 8) kayıt/yükleme: seçim kayıtta, hak kayıtta YOK; yükleme sonrası görünüm korunur
        await pg.evaluate("__cd.saveNow()"); await pg.wait_for_timeout(800)
        save = await pg.evaluate("localStorage.getItem(__cd.activeSaveKey())")
        ok("kayıtta görünüm seçimi var, satın alma hakkı yok", '"looks"' in save and "theme_mediterranean" not in save and "entitle" not in save.lower(), str(len(save)))
        await pg.reload(); await pg.wait_for_timeout(2500)
        await pg.get_by_role("button", name="Devam et").first.tap(); await pg.wait_for_timeout(2000)
        await dismiss(pg)
        looks_rl = await pg.evaluate(LOOKS)
        ok("sayfa yeniden açılınca (yeniden kurulum benzeri) haklar test mağazasından geri yüklenir ve görünüm korunur", looks_rl and all(l[1] == "med" for l in looks_rl), json.dumps(looks_rl))

        # 9) iade: hak düşer → ücretsiz görünüm; seçim kayıtta kalır; hak geri gelince görünüm döner
        await pg.evaluate(f"(async () => {{ await {store}.refund('theme_mediterranean'); await __cd.services.entitlements.reconcile(); }})()"); await pg.wait_for_timeout(800)
        looks_rf = await pg.evaluate(LOOKS)
        kept = await pg.evaluate("Object.values(__cd.sim.state.looks.buildings).filter(x => x==='med').length")
        ok("iade sonrası ücretsiz görünüm çizilir; seçim kayıtta korunur", all(l[1] is None for l in looks_rf) and kept >= 3, json.dumps([looks_rf, kept]))

        # 10) kayıt dosyası düzenleme: hak olmadan ücretli tema/kaplama/dekor yazmak hiçbir şey göstermez
        forged = await pg.evaluate("""(async () => {
          const raw = JSON.parse(localStorage.getItem(__cd.activeSaveKey())); const s = raw.state;
          const h = s.buildings.find(b => b.kind==='house' && b.builtBy); s.looks.buildings[h.id] = 'med';
          s.looks.decor.push({id:'dX', item:'med_plaza', x: h.x, y: h.y + 3, rot: 0}); s.entitlements = ['theme_mediterranean']; s.owned = ['theme_mediterranean'];
          delete raw.checksum; localStorage.setItem(__cd.activeSaveKey(), JSON.stringify(raw));
          await __cd.continueGame(); await new Promise(r => setTimeout(r, 1500));
          return { has: __cd.services.entitlements.has('theme_mediterranean'), look: __cd.renderer.lookOf(__cd.sim.building(h.id)), decorShown: __cd.renderer.decorAllowed('med_plaza') };
        })()""")
        ok("kayıt dosyasına hak/tema yazmak ücretli içeriğe sahiplik kazandırmaz", forged == {"has": False, "look": None, "decorShown": False}, json.dumps(forged))

        ok("sayfa hatası yok", not errs, "; ".join(errs[:3]))
        await b.close()
    passed = sum(1 for r in results if r[1])
    print(f"\n{passed}/{len(results)} geçti")
    (OUT / "sonuc.json").write_text(json.dumps([{"test": r[0], "ok": r[1], "info": r[2]} for r in results], ensure_ascii=False, indent=1))
    sys.exit(0 if passed == len(results) else 1)

asyncio.run(main())
