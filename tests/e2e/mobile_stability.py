# v1.7 mobil kararlılık ve inşa ergonomisi (masaüstü Chromium + SwiftShader, telefon yatay emülasyonu, dokunma).
# Gerçek cihaz testi DEĞİLDİR: grafik bağlamı kaybı WEBGL_lose_context uzantısıyla, döndürme görünüm alanı değişimiyle taklit edilir.
# Kontroller: arayüzün şehri kaplama oranı, inşa onay düğmesinin görünür ve üstü açık olması, tek parmak/iki parmak
# hareketinin yol döşememesi, grafik bağlamı kaybında kayıt ve kurtarma, ayrıntılı grafik ayarları, hata kaydı,
# inşa sırasında ekran dönüşü, tanılama panelinin varsayılan kapalı olması.
# Çalıştırma: npm run build:single && python3 tests/e2e/mobile_stability.py [ekran_görüntüsü_klasörü]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "screenshots" / "mobil")
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

async def touch(cdp, typ, pts):
    await cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(pts)]})

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")
        pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        cdp = await ctx.new_cdp_session(pg)
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(2500)

        # 1) arayüz şehri ne kadar kaplıyor (seçim modu)
        cover = await pg.evaluate("""() => { const W=innerWidth, H=innerHeight; let a=0; const rects=[];
          for (const sel of ['.topbar','.dock','.objective','.cam-ctrl']) for (const e of document.querySelectorAll(sel)) { const r=e.getBoundingClientRect(); if (r.width&&r.height) { a+=r.width*r.height; rects.push(sel+':'+Math.round(r.width)+'x'+Math.round(r.height)); } }
          return {share: a/(W*H), top: document.querySelector('.topbar').getBoundingClientRect().height, rects}; }""")
        ok("küçük yatay ekranda üst çubuk ≤ 48 px ve kalıcı arayüz ekranın ≤ %22'si", cover["top"] <= 48 and cover["share"] <= 0.22, json.dumps(cover))
        ok("tanılama paneli kullanıcı sürümünde varsayılan kapalı", await pg.locator(".diag").count() == 0)
        await pg.screenshot(path=str(OUT / "01-telefon-yatay.png"))

        # 2) İnşa düğmesi rayda ilk sırada ve vurgulu; katalog kategorili
        first = await pg.evaluate("document.querySelector('.dock .dock-btn').dataset.test")
        ok("İnşa düğmesi rayda ilk sırada", first == "dock-build", first)
        await pg.locator("[data-test=dock-build]").tap(); await pg.wait_for_timeout(500)
        tabs = await pg.locator(".build-menu [role=tab]").all_inner_texts()
        ok("katalog kategorili (Yol, Konut, Hizmet, Lojistik, Arazi, Dekor)", [t.strip() for t in tabs] == ["Yol", "Konut", "Hizmet", "Lojistik", "Arazi", "Dekor"], str(tabs))
        await pg.locator("[data-test=tab-services]").tap(); await pg.wait_for_timeout(400)
        locked = await pg.locator(".build-opt.locked").count()
        reason = await pg.locator(".build-opt.locked .bo-desc").first.inner_text()
        ok("hizmetler köprüden önce kilitli ve nedeni yazılı (boş menü değil)", locked == 6 and "Köprü" in reason, f"{locked} {reason}")
        await pg.screenshot(path=str(OUT / "02-insa-katalogu.png"))

        # 3) yol aracı: tek parmak sürükleme ve iki parmak sıkıştırma yol başlatmaz
        await pg.locator("[data-test=tab-roads]").tap(); await pg.wait_for_timeout(300)
        await pg.locator("[data-test=road-local]").tap(); await pg.wait_for_timeout(500)
        await touch(cdp, "touchStart", [(420, 200)])
        for k in range(1, 9):
            await touch(cdp, "touchMove", [(420 - k * 14, 200 - k * 6)]); await asyncio.sleep(0.03)
        await touch(cdp, "touchEnd", [])
        await pg.wait_for_timeout(300)
        await touch(cdp, "touchStart", [(380, 200), (460, 200)])
        for k in range(1, 9):
            await touch(cdp, "touchMove", [(380 - k * 10, 200), (460 + k * 10, 200)]); await asyncio.sleep(0.03)
        await touch(cdp, "touchEnd", [])
        await pg.wait_for_timeout(400)
        a = await pg.evaluate("__cd.ui.tool && __cd.ui.tool.a")
        ok("kamera sürükleme ve sıkıştırma yol başlangıcı koymaz", a is None, json.dumps(a))

        # 4) inşa onayı görünür ve üstü başka panelle kapalı değil (bildirim varken de)
        await pg.evaluate("""() => { const g=__cd; for (let i=0;i<3;i++) g.pushToast({id: 9000+i, kind:'info', text:{k:'n.undone'}, key:'t'+i, time:0}); g.bump(); }""")
        await pg.evaluate("""() => { const g=__cd; const s=g.sim, n=s.map.size; const P=s.map.parcels.find(p=>p.starter); let Y=-1; for (let y=P.y0;y<=P.y1;y++) if (s.map.tiles[y*n+6]==='road') Y=y;
          g['toolTap']({x:6,y:Y}); g['toolTap']({x:6,y:Y+4}); }""")
        await pg.wait_for_timeout(500)
        vis = await pg.evaluate("""() => { const b=document.querySelector('[data-test=confirm-road]'); const r=b.getBoundingClientRect(); const cx=r.left+r.width/2, cy=r.top+r.height/2;
          const top=document.elementFromPoint(cx,cy); return {inView: r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight && r.top>=0, onTop: b===top || b.contains(top), w: Math.round(r.width), h: Math.round(r.height)}; }""")
        ok("yol onay düğmesi ekranda, en az 44 px ve üstü açık (bildirimler varken)", vis["inView"] and vis["onTop"] and vis["h"] >= 44, json.dumps(vis))
        await pg.screenshot(path=str(OUT / "03-yol-onizleme-telefon.png"))

        # 5) inşa sırasında ekran dönüşü: araç ve önizleme korunur
        await pg.set_viewport_size({"width": 390, "height": 844}); await pg.wait_for_timeout(1200)
        await pg.set_viewport_size({"width": 844, "height": 390}); await pg.wait_for_timeout(1200)
        st = await pg.evaluate("({tool: __cd.ui.tool && __cd.ui.tool.kind, plan: !!__cd.ui.roadPlan})")
        ok("inşa sırasında dikey→yatay dönüşte araç ve önizleme korunur", st["tool"] == "road" and st["plan"], json.dumps(st))
        await pg.evaluate("__cd.setMode('select')")

        # 5b) arka plana geçiş ve dönüş: kayıt alınır, oyun duraklar, sim zamanı sıçramaz; dönüşte duraklatma ekranı
        await pg.evaluate("localStorage.removeItem(__cd.activeSaveKey())")
        await pg.evaluate("() => { Object.defineProperty(document, 'visibilityState', {value: 'hidden', configurable: true}); document.dispatchEvent(new Event('visibilitychange')); }")
        await pg.wait_for_timeout(500)
        tb = await pg.evaluate("__cd.sim.state.time"); await pg.wait_for_timeout(1500); tb2 = await pg.evaluate("__cd.sim.state.time")
        bg = await pg.evaluate("({saved: !!localStorage.getItem(__cd.activeSaveKey()), paused: __cd.ui.paused})")
        await pg.evaluate("() => { Object.defineProperty(document, 'visibilityState', {value: 'visible', configurable: true}); document.dispatchEvent(new Event('visibilitychange')); }")
        await pg.wait_for_timeout(800)
        fg = await pg.evaluate("({paused: __cd.ui.paused, overlay: __cd.ui.overlay, canvas: document.querySelectorAll('canvas.game-canvas').length})")
        ok("arka plana geçişte kayıt alınır ve oyun durur; dönüşte zaman sıçramaz, duraklatma ekranı ve tek tuval", bg["saved"] and bg["paused"] and abs(tb2 - tb) < 0.01 and fg["canvas"] == 1 and fg["overlay"] == "pause", json.dumps(bg) + json.dumps(fg) + f" t {tb:.1f}->{tb2:.1f}")
        await pg.evaluate("__cd.setOverlay('none'); __cd.ui.paused = false; __cd.bump()")

        # 5c) trafik: akşam yoğunluğunda yükseltme aracı tıkalı yolları gösterir; önizleme yükseltmenin açacağını söyler
        jam = await pg.evaluate("""() => { const g=__cd, s=g.sim; s.state.progress.level = Math.max(3, s.state.progress.level); s.state.cash = Math.max(s.state.cash, 20000);
          s.state.time = (18 - 6) * 30 + 1; s.step(); const t=s.map.traffic, n=s.map.size;
          let i=-1; for (let k=0;k<t.factor.length;k++) if (t.factor[k] < 0.999 && t.load[k] <= 16) { i=k; break; }
          if (i < 0) return null; g.setMode('build'); g.setTool({kind:'upgrade', a:null, b:null, flip:false}); return {x: i%n, y: Math.floor(i/n), jammed: t.jammed}; }""")
        await pg.wait_for_timeout(1200)
        layer = await pg.evaluate("__cd.renderer.trafficLayer ? __cd.renderer.trafficLayer.count : 0")
        if jam:
            await pg.evaluate("(p) => { __cd['toolTap'](p); __cd['toolTap'](p); }", jam); await pg.wait_for_timeout(500)
        hint = await pg.locator(".build-bar").inner_text()
        ok("trafik: yükseltme aracında tıkalı yollar haritada görünür ve önizleme yükseltmenin açacağını söyler", jam and layer > 0 and "tıkalı" in hint, f"{json.dumps(jam)} layer={layer} | " + hint.replace("\n", " ")[:160])
        await pg.screenshot(path=str(OUT / "03b-trafik-yukseltme.png"))
        await pg.evaluate("__cd.setMode('select')")

        # 6) grafik bağlamı kaybı: kayıt hemen alınır, hata kaydına yazılır, bağlam geri gelince oyun sürer
        await pg.evaluate("localStorage.removeItem(__cd.activeSaveKey())")
        cash0 = await pg.evaluate("__cd.sim.state.cash")
        await pg.evaluate("() => { window.__ext = __cd.renderer.renderer.getContext().getExtension('WEBGL_lose_context'); window.__ext.loseContext(); }")
        await pg.wait_for_timeout(600)
        lost = await pg.evaluate("({lost: __cd.ui.gfxLost, saved: !!localStorage.getItem(__cd.activeSaveKey()), log: __cd.errorLog.map(e=>e.m).join('|')})")
        ok("bağlam kaybında oyun bunu algılar, kaydı hemen alır ve hata kaydına yazar", lost["lost"] and lost["saved"] and "webglcontextlost" in lost["log"], json.dumps(lost)[:200])
        await pg.screenshot(path=str(OUT / "04-baglam-kaybi.png"))
        await pg.evaluate("() => window.__ext.restoreContext()")
        await pg.wait_for_timeout(2500)
        back = await pg.evaluate("({lost: __cd.ui.gfxLost, canvas: document.querySelectorAll('canvas.game-canvas').length, cash: __cd.sim.state.cash})")
        t0 = await pg.evaluate("__cd.sim.state.time"); await pg.wait_for_timeout(1500); t1 = await pg.evaluate("__cd.sim.state.time")
        ok("bağlam geri gelince grafik yeniden kurulur, tek tuval, para değişmez ve zaman akar", (not back["lost"]) and back["canvas"] == 1 and abs(back["cash"] - cash0) < 1 and t1 > t0, json.dumps(back) + f" t {t0:.1f}->{t1:.1f}")
        await pg.screenshot(path=str(OUT / "05-baglam-geri.png"))

        # 7) ayrıntılı grafik ayarları: gölge kapalı, efekt azaltılmış, sivil yoğunluğu düşük
        await pg.evaluate("__cd.updateSettings({shadows:'off', effects:'reduced', crowd:'low', cityLife:true})")
        await pg.wait_for_timeout(1500)
        q = await pg.evaluate("({sh: __cd.renderer.renderer.shadowMap.enabled, fx: !!__cd.renderer.opts.lowFx, cars: __cd.renderer.opts.quality.ambient.cars, canvas: document.querySelectorAll('canvas.game-canvas').length})")
        ok("grafik ayarları uygulanır (gölge kapalı, azaltılmış efekt, yarı sivil yoğunluğu), tek tuval", (not q["sh"]) and q["fx"] and q["canvas"] == 1, json.dumps(q))
        await pg.evaluate("__cd.setOverlay('settings')"); await pg.wait_for_timeout(600)
        txt = await pg.locator(".settings").inner_text()
        ok("Ayarlar'da gölge/efekt/sivil yoğunluğu ve hata kaydı görünür", all(k in txt for k in ["Gölgeler", "Görsel efektler", "Sivil yoğunluğu", "Hata kaydı"]), "")
        await pg.screenshot(path=str(OUT / "06-ayarlar.png"))
        await pg.evaluate("__cd.setOverlay('none')")
        # 8) inşa ve aktif sevkiyat yönetimi sırasında geçiş reklamı gösterilmez (sahte reklam servisi; reklam süresi dolu sayılır)
        await pg.evaluate("() => { const g=__cd; g.sim.state.chapter.completed=true; g['policy'].activeSeconds=99999; g['policy'].lastInterstitialAt=0; }")
        await pg.evaluate("__cd.setMode('build')")
        b1 = await pg.evaluate("__cd.interstitialDecision('day_summary_closed')")
        await pg.evaluate("__cd.setMode('select'); __cd.setPanel('fleet')")
        b2 = await pg.evaluate("__cd.interstitialDecision('day_summary_closed')")
        await pg.evaluate("__cd.setPanel('none'); __cd.select(null)")
        b3 = await pg.evaluate("__cd.interstitialDecision('day_summary_closed')")
        ok("inşa modunda ve filo/hat paneli açıkken geçiş reklamı kararı 'oyuncu meşgul'; panel kapalıyken bu neden yok",
           b1.get("reason") == "player_busy" and b2.get("reason") == "player_busy" and b3.get("reason") != "player_busy", f"{b1} {b2} {b3}")
        ok("sayfa hatası yok", not errs, "; ".join(errs[:3]))
        await b.close()
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} geçti")
    sys.exit(1 if fails else 0)

asyncio.run(main())
