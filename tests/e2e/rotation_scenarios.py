# Ekran dönüşü senaryoları (masaüstü Chromium, mobil emülasyon). Gerçek cihaz testi DEĞİLDİR.
# Çalıştırma: npm run build:single && pip install playwright && python3 tests/e2e/rotation_scenarios.py
import asyncio, sys, json
from playwright.async_api import async_playwright
URL = "" + __import__("pathlib").Path(__file__).resolve().parents[2].joinpath("dist-single/index.html").as_uri() + "?debug=1&diag=1"
P = {"width":390,"height":664}; L = {"width":844,"height":340}; L2 = {"width":844,"height":390}
results = []
def ok(name, cond, info=""):
    results.append((name, bool(cond), info)); print(("PASS " if cond else "FAIL ")+name, info)
async def st(pg):
    return await pg.evaluate("""() => { const c=document.querySelector('canvas.game-canvas'); const r=c.getBoundingClientRect();
      const el=document.elementFromPoint(innerWidth/2, innerHeight/2);
      return {vw:innerWidth, vh:innerHeight, cw:Math.round(r.width), ch:Math.round(r.height), bw:c.width, bh:c.height,
        canvases: document.querySelectorAll('canvas.game-canvas').length, prompt: !!document.querySelector('.portrait-block'),
        center:(el&&(el.className||el.tagName)).toString().slice(0,30), screen:__cd.ui.screen, paused: __cd.simRunning,
        t: __cd.sim.state.time, cash: __cd.sim.state.cash, running: __cd.running, err: __cd.ui.lastError, camAspect: __cd.renderer.cam.camera.right/__cd.renderer.cam.camera.top}}""")
async def newctx(b, vp):
    ctx = await b.new_context(viewport=vp, device_scale_factor=3, is_mobile=True, has_touch=True, locale="tr-TR")
    pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); pg.errs=[]; pg.on("pageerror", lambda e: pg.errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(2500); return ctx, pg
async def rotate(pg, vp, wait=700):
    await pg.set_viewport_size(vp); await pg.wait_for_timeout(wait)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        # S1 dikey açılış → yatay
        ctx, pg = await newctx(b, P); s = await st(pg)
        ok("S1 dikey açılışta öneri ekranı", s["prompt"], json.dumps(s))
        await rotate(pg, L); s = await st(pg)
        ok("S1 yataya dönünce öneri kapanır, canvas tam alan", not s["prompt"] and s["cw"]==844 and s["ch"]==340 and abs(s["camAspect"]-844/340)<0.01, json.dumps(s))
        await pg.get_by_role("button", name="Yeni Şehir").tap(); await pg.wait_for_timeout(1200)
        ok("S1 dokunarak yeni oyun açılır", (await st(pg))["screen"]=="game")
        await ctx.close()
        # S2 doğrudan yatay
        ctx, pg = await newctx(b, L); s = await st(pg)
        # 3.2: menü referanstaki gibi solda; ekran ortası şehir görüntüsü. Tıklanabilirlik "Yeni Şehir" düğmesinin merkezinde ölçülür
        hit = await pg.evaluate("(() => { const b=document.querySelector('[data-test=menu-new]'); if(!b) return false; const r=b.getBoundingClientRect(); const el=document.elementFromPoint(r.x+r.width/2, r.y+r.height/2); return !!el && b.contains(el); })()")
        ok("S2 yatay açılışta öneri yok, menü tıklanabilir", not s["prompt"] and hit, json.dumps(s))
        await pg.evaluate("__cd.newGame()"); await pg.wait_for_timeout(500); await pg.evaluate("__cd.skipTutorial()"); await pg.wait_for_timeout(1500)
        t0 = (await st(pg))["t"]
        # S3 birkaç kez döndür
        states=[]
        for i in range(3):
            await rotate(pg, P, 500); a = await st(pg); states.append(a)
            await pg.wait_for_timeout(1500); a2 = await st(pg)
            ok(f"S3.{i} dikeyde öneri + zaman durur", a["prompt"] and abs(a2["t"]-a["t"])<1e-6, f"t {a['t']:.3f}->{a2['t']:.3f}")
            await rotate(pg, L, 600); c = await st(pg)
            ok(f"S3.{i} yatayda oyun sürer, durum korunur", not c["prompt"] and c["screen"]=="game" and c["cw"]==844 and c["ch"]==340 and c["canvases"]==1 and c["running"], json.dumps(c))
        await pg.wait_for_timeout(1500); s = await st(pg)
        ok("S3 dönüşlerden sonra zaman ilerliyor", s["t"] > c["t"], f"{c['t']:.3f}->{s['t']:.3f}")
        # dokunma koordinatı: depoya dokun → seçim
        sel = await pg.evaluate("""() => { const d=__cd.sim.state.buildings.find(b=>b.kind==='depot'); const V=__cd.renderer.cam.camera.position.constructor; return __cd.renderer.project(new V(d.x+d.w/2, 0.6, d.y+d.h/2)); }""")
        if sel:
            await pg.touchscreen.tap(sel["x"], sel["y"]); await pg.wait_for_timeout(500)
            ok("S3 dönüş sonrası dokunma doğru nesneyi (depo) seçer", await pg.evaluate("(() => { const s=__cd.ui.selection; const d=__cd.sim.state.buildings.find(b=>b.kind==='depot'); return !!s && s.id===d.id; })()"), str(await pg.evaluate("JSON.stringify(__cd.ui.selection)")))
        # S4 araç çubuğu aç/kapa
        await pg.evaluate("__cd.select(null)")
        await rotate(pg, {"width":845,"height":340}, 300)
        await rotate(pg, L2, 800); a = await st(pg); print('dbg', await pg.evaluate("document.querySelector('.diag')?.innerText")); await rotate(pg, L, 800); c = await st(pg)
        ok("S4 araç çubuğu değişimi canvas'ı izler", a["ch"]==390 and c["ch"]==340 and not c["prompt"], f"{a['ch']} / {c['ch']}")
        # S5 arka plan / ön plan
        await pg.evaluate("""() => { Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'}); document.dispatchEvent(new Event('visibilitychange')); }""")
        await pg.wait_for_timeout(400); h = await pg.evaluate("({running: __cd.running, overlay: __cd.ui.overlay, saved: !!__cd.ui.lastSaved})")
        await pg.evaluate("""() => { Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'}); document.dispatchEvent(new Event('visibilitychange')); }""")
        await pg.wait_for_timeout(400); f = await pg.evaluate("({running: __cd.running, overlay: __cd.ui.overlay})")
        ok("S5 arka planda döngü durur ve kaydeder; dönünce döngü başlar (duraklat menüsü)", (not h["running"]) and h["saved"] and f["running"] and f["overlay"]=="pause", f"{h} {f}")
        await pg.evaluate("__cd.resumeFromPause()")
        # S5b bfcache pageshow
        await pg.evaluate("""() => { window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})); }"""); await pg.wait_for_timeout(200)
        await pg.evaluate("""() => { window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})); }"""); await pg.wait_for_timeout(300)
        ok("S5b pagehide→pageshow sonrası döngü çalışıyor", await pg.evaluate("__cd.running"))
        await pg.evaluate("__cd.resumeFromPause()")
        # S7 WebGL bağlam kaybı
        await pg.evaluate("""() => { const gl=__cd.renderer.renderer.getContext(); window.__lc=gl.getExtension('WEBGL_lose_context'); __lc.loseContext(); }""")
        await pg.wait_for_timeout(300); lost = await pg.evaluate("__cd.ui.gfxLost")
        await pg.evaluate("__lc.restoreContext()"); await pg.wait_for_timeout(1500); s = await st(pg)
        ok("S7 bağlam kaybında uyarı, geri gelince yeni renderer ve tek canvas", lost and not await pg.evaluate("__cd.ui.gfxLost") and s["canvases"]==1 and s["cw"]==844, json.dumps(s))
        await pg.screenshot(path="after.png")
        ok("Sayfa hatası yok (S2–S7)", not pg.errs, str(pg.errs))
        await ctx.close()
        # S6 dikeyde devam et
        ctx, pg = await newctx(b, P)
        await pg.get_by_role("button", name="Dikeyde devam et").tap(); await pg.wait_for_timeout(400)
        s = await st(pg); ok("S6 'Dikeyde devam et' öneriyi kapatır", not s["prompt"])
        await pg.get_by_role("button", name="Yeni Şehir").tap(); await pg.wait_for_timeout(1000)
        await pg.evaluate("__cd.skipTutorial()"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path="portrait_game.png")
        ok("S6 dikeyde oyun ekranı açık, zaman işliyor", (await st(pg))["screen"]=="game" and await pg.evaluate("__cd.simRunning"))
        await rotate(pg, L); await rotate(pg, P); s = await st(pg)
        ok("S6 kabul edildikten sonra tekrar dikeye dönünce öneri tekrar çıkmaz", not s["prompt"])
        await ctx.close()
        # S8 teşhis paneli yalnız ?diag ile
        ctx = await b.new_context(viewport=L, is_mobile=True, has_touch=True); pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js')))
        await pg.goto(URL.replace("&diag=1","")); await pg.wait_for_timeout(2000)
        ok("S8 teşhis paneli normalde görünmez", await pg.locator(".diag").count()==0)
        await ctx.close(); await b.close()
        print(f"\n{sum(r[1] for r in results)}/{len(results)} geçti")
asyncio.run(main())
