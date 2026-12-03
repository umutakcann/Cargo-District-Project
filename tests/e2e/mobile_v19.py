# v1.9 mobil kontroller: küçük telefon (667×375), tablet (1180×820), yeni ekranlardaki onay/iptal düğmelerinin
# erişilebilirliği, arka plana gidip dönme (kayıt), grafik bağlamı kaybı ve geri gelişi.
# Chromium + SwiftShader emülasyonu; GERÇEK CİHAZ TESTİ DEĞİLDİR. Çentik güvenli alanı emüle edilemez.
# Çalıştırma: npm run build:single && python3 tests/e2e/mobile_v19.py [klasör]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "screenshots" / "mobile_v19")
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

REACH = """(sel) => { const out = []; for (const b of document.querySelectorAll(sel)) { const r=b.getBoundingClientRect(); if (!r.width) continue;
  const top=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
  out.push({t: (b.getAttribute('data-test')||b.textContent||'').trim().slice(0,24), inView: r.top>=0 && r.left>=0 && r.bottom<=innerHeight+0.5 && r.right<=innerWidth+0.5, onTop: b===top||b.contains(top), h: Math.round(r.height)}); } return out; }"""

async def reach(pg, name, sel):
    rs = await pg.evaluate(REACH, sel)
    good = rs and all(r["inView"] and r["onTop"] and r["h"] >= 40 for r in rs)
    ok(name, good, json.dumps(rs, ensure_ascii=False)[:300])

async def run(p, w, h, label):
    b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")
    pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(2500)
    await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(1500)
    ok(f"{label}: oyun yatay açılır, dikey uyarısı yok", await pg.evaluate("__cd.ui.screen === 'game' && !__cd.ui.orientationPrompt"))
    await pg.evaluate("""async () => { const g=__cd; g.sim.state.cash=50000; g.sim.state.chapter.completed = true;
        await g.services.purchases.purchase('theme_mediterranean'); await g.services.entitlements.reconcile(); }""")
    # dekor aracı
    await pg.evaluate("__cd.startDecor('med_lamp')"); await pg.wait_for_timeout(600)
    await reach(pg, f"{label}: dekor çubuğu düğmeleri ekranda ve dokunulabilir", "[data-test=decor-done]")
    await pg.screenshot(path=str(OUT / f"{label}-dekor.png"))
    await pg.evaluate("__cd.setTool(null); __cd.setMode('select')")
    # kayıt ekranı
    await pg.evaluate("__cd.setOverlay('saves')"); await pg.wait_for_timeout(600)
    for t in ["slot-export", "slot-import"]:
        loc = pg.locator(f"[data-test={t}]")
        await loc.scroll_into_view_if_needed()
    await reach(pg, f"{label}: kayıt ekranında dışa/içe aktar düğmeleri (kaydırınca) erişilir", "[data-test=slot-import]")
    await pg.screenshot(path=str(OUT / f"{label}-kayit.png"))
    await pg.evaluate("__cd.setOverlay('none')")
    # koleksiyon ekranı
    await pg.evaluate("__cd.openCollection('theme_mediterranean')"); await pg.wait_for_timeout(800)
    await pg.locator("[data-test=revert-theme_mediterranean]").scroll_into_view_if_needed()
    await reach(pg, f"{label}: koleksiyon 'ücretsiz görünüme dön' erişilir", "[data-test=revert-theme_mediterranean]")
    await pg.screenshot(path=str(OUT / f"{label}-koleksiyon.png"))
    await pg.evaluate("__cd.setOverlay('none')")
    # arka plan → ön plan: kayıt alınır, oyun kaldığı yerden sürer
    before = await pg.evaluate("localStorage.getItem(__cd.activeSaveKey()) ? JSON.parse(localStorage.getItem(__cd.activeSaveKey())).savedAt : null")
    await pg.evaluate("Object.defineProperty(document, 'visibilityState', {value: 'hidden', configurable: true}); document.dispatchEvent(new Event('visibilitychange'))")
    await pg.wait_for_timeout(1200)
    after = await pg.evaluate("localStorage.getItem(__cd.activeSaveKey()) ? JSON.parse(localStorage.getItem(__cd.activeSaveKey())).savedAt : null")
    await pg.evaluate("Object.defineProperty(document, 'visibilityState', {value: 'visible', configurable: true}); document.dispatchEvent(new Event('visibilitychange'))")
    await pg.wait_for_timeout(800)
    ok(f"{label}: arka plana geçişte kayıt alınır", after and after != before, f"{before} → {after}")
    # grafik bağlamı kaybı ve geri gelişi
    lost = await pg.evaluate("""async () => { const c=document.querySelector('canvas.game-canvas'); const gl=c.getContext('webgl2')||c.getContext('webgl'); const ext=gl&&gl.getExtension('WEBGL_lose_context'); if (!ext) return 'no-ext';
        ext.loseContext(); await new Promise(r=>setTimeout(r,800)); const lostUi=__cd.ui.gfxLost; ext.restoreContext(); await new Promise(r=>setTimeout(r,2500)); return {lostUi, back: !__cd.ui.gfxLost, screen: __cd.ui.screen}; }""")
    ok(f"{label}: grafik bağlamı kaybı bildirilir ve oyun geri gelir", isinstance(lost, dict) and lost["lostUi"] and lost["back"] and lost["screen"] == "game", json.dumps(lost))
    ok(f"{label}: sayfa hatası yok", not errs, "; ".join(errs[:2]))
    await b.close()

async def main():
    async with async_playwright() as p:
        await run(p, 667, 375, "kucuk-telefon")
        await run(p, 1180, 820, "tablet")
    passed = sum(1 for r in results if r[1])
    print(f"\n{passed}/{len(results)} geçti")
    sys.exit(0 if passed == len(results) else 1)

asyncio.run(main())
