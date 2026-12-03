# 2.8 açılış dayanıklılığı — uçtan uca (Chromium; telefon yatay 844×390 emülasyonu; GERÇEK CİHAZ TESTİ DEĞİLDİR).
# 1) Normal açılış: açılış katmanında aşama metni görünür, menüye ulaşılır.
# 2) WebGL kapalı tarayıcı (--disable-3d-apis): sonsuz yükleme yok; nedenli hata kartı, "Yeniden dene" ve
#    "Düşük grafikle dene" ≥44 px; düşük grafik ayarı kalıcı yazılır ve sayfa yeniden açılır.
# 3) Oyun içinde WebGL bağlamı kaybı (WEBGL_lose_context ile tetiklenir): durum bildirimi, otomatik yeniden kurulum,
#    simülasyon zamanı ilerlemeye devam eder.
# 4) Yeniden kurulum başarısız (KISAYOL: rebuildRenderer test içinde hata fırlatacak şekilde değiştirilir):
#    sessiz siyah ekran yerine "Yeniden yükle" düğmeli uyarı.
# Çalıştırma: npm run build:single && python3 tests/e2e/boot_resilience.py [çıktı] [--html dosya]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
# e2e.mjs ilk argüman olarak çıktı klasörünü verir; HTML yolu --html ile (varsayılan dist-single)
HTML = pathlib.Path(sys.argv[sys.argv.index("--html") + 1]).resolve() if "--html" in sys.argv else ROOT / "dist-single/index.html"
URL = HTML.as_uri()
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]

async def normal_boot(p):
    b = await p.chromium.launch(args=GL)
    ctx = await b.new_context(viewport={"width": 844, "height": 390}, is_mobile=True, has_touch=True, locale="tr-TR")
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    # açılış katmanındaki aşama metnini ilk karelerden itibaren kaydet
    await pg.add_init_script("""window.__phases = []; new MutationObserver(() => { const e = document.getElementById('boot-phase');
      if (e && e.textContent && window.__phases[window.__phases.length-1] !== e.textContent) window.__phases.push(e.textContent); })
      .observe(document, { subtree: true, childList: true, characterData: true });""")
    await pg.goto(URL + "?debug=1")
    await pg.get_by_role("button", name="Yeni Şehir").first.wait_for(timeout=30000)
    phases = await pg.evaluate("window.__phases")
    ok("normal: açılışta aşama metni görünür", len(phases) >= 1, json.dumps(phases, ensure_ascii=False))
    ok("normal: açılış katmanı kalkar, menü görünür", await pg.evaluate("!document.getElementById('boot-splash')"))
    await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(2500)
    await pg.evaluate("if (__cd.ui.paused) __cd.togglePause()")
    t0 = await pg.evaluate("__cd.sim.state.time")

    # 3) bağlam kaybı ve otomatik kurtarma
    await pg.evaluate("""() => { const c = document.querySelector('canvas.game-canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl');
      window.__lose = gl.getExtension('WEBGL_lose_context'); window.__lose.loseContext(); }""")
    await pg.wait_for_timeout(300)
    shown = await pg.evaluate("!!document.querySelector('.gfx-lost') && __cd.ui.gfxLost")
    ok("bağlam kaybı: kullanıcıya 'grafik yeniden kuruluyor' durumu gösterilir", shown)
    for _ in range(40):
        if not await pg.evaluate("__cd.ui.gfxLost"): break
        await pg.wait_for_timeout(250)
    rec = await pg.evaluate("""() => { const c=document.querySelector('canvas.game-canvas'); const gl=c && (c.getContext('webgl2')||c.getContext('webgl'));
      return { lost: __cd.ui.gfxLost, failed: __cd.ui.gfxFailed, canvases: document.querySelectorAll('canvas.game-canvas').length, ctxOk: !!gl && !gl.isContextLost() }; }""")
    ok("bağlam kaybı: renderer yeniden kurulur, tek tuval, bağlam canlı", not rec["lost"] and not rec["failed"] and rec["canvases"] == 1 and rec["ctxOk"], json.dumps(rec))
    f0 = await pg.evaluate("__cd.renderer.frameNo")
    await pg.wait_for_timeout(1500)
    f1 = await pg.evaluate("__cd.renderer.frameNo"); t1 = await pg.evaluate("__cd.sim.state.time")
    ok("bağlam kaybı sonrası kareler çizilir ve simülasyon sürer", f1 > f0 and t1 > t0, f"kare {f0}->{f1}, zaman {t0:.1f}->{t1:.1f}")
    await pg.screenshot(path=str(ROOT / "screenshots" / "boot_after_context_loss.png"))

    # 4) yeniden kurulum başarısız → açık uyarı (KISAYOL: rebuildRenderer bozulur)
    await pg.evaluate("() => { const g=__cd; g['rebuildRenderer'] = () => { throw new Error('test: renderer kurulamadı'); }; g.onContextLost(); g.onContextRestored(); }")
    await pg.wait_for_timeout(400)
    fb = await pg.evaluate("""() => { const e=document.querySelector('[data-test=gfx-failed]'); const btn=e&&e.querySelector('button'); const r=btn&&btn.getBoundingClientRect();
      const top = r && document.elementFromPoint(r.left+r.width/2, r.top+r.height/2); return e ? { text: e.innerText.slice(0,120), h: r.height, onTop: btn===top||btn.contains(top) } : null; }""")
    ok("kurulum başarısız: 'Yeniden yükle' düğmeli uyarı görünür ve dokunulabilir", fb and fb["h"] >= 44 and fb["onTop"], json.dumps(fb, ensure_ascii=False))
    ok("normal: sayfa hatası yok", not errs, "; ".join(errs)[:200])
    await b.close()

async def no_webgl(p):
    b = await p.chromium.launch(args=["--disable-gpu", "--disable-software-rasterizer", "--disable-3d-apis"])
    ctx = await b.new_context(viewport={"width": 844, "height": 390}, is_mobile=True, has_touch=True, locale="tr-TR")
    pg = await ctx.new_page()
    await pg.goto(URL)
    card = None
    for _ in range(40):
        card = await pg.evaluate("""() => { const e=document.querySelector('[data-test=fatal]'); if (!e) return null;
          const bs=[...e.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect(); const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2); return {t:b.textContent, h:Math.round(r.height), onTop: b===t||b.contains(t), inView: r.bottom<=innerHeight && r.right<=innerWidth}});
          return { kind: e.dataset.kind, text: e.innerText.slice(0,200), buttons: bs, splash: !!document.getElementById('boot-splash') }; }""")
        if card: break
        await pg.wait_for_timeout(250)
    ok("WebGL yok: sonsuz yükleme yerine hata kartı (10 sn içinde)", bool(card), json.dumps(card, ensure_ascii=False)[:300])
    if card:
        ok("WebGL yok: neden metni sınıflandırılmış", card["kind"] in ("no-api", "blocked") and len(card["text"]) > 60, card["kind"])
        ok("WebGL yok: Yeniden dene ve Düşük grafikle dene ≥44 px, ekranda, üstte", len(card["buttons"]) >= 2 and all(x["h"] >= 44 and x["onTop"] and x["inView"] for x in card["buttons"]), json.dumps(card["buttons"], ensure_ascii=False))
        ok("WebGL yok: açılış katmanı kalktı", not card["splash"])
        await pg.screenshot(path=str(ROOT / "screenshots" / "boot_no_webgl.png"))
        await pg.get_by_role("button", name="Düşük grafikle dene").tap()
        await pg.wait_for_load_state("load"); await pg.wait_for_timeout(1500)
        saved = await pg.evaluate("() => { for (let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); const v=localStorage.getItem(k)||''; if (v.includes('\"quality\"')) return v; } return null; }")
        ok("Düşük grafikle dene: ayar kalıcı yazıldı ve sayfa yeniden açıldı", saved and '"quality":"low"' in saved and await pg.evaluate("!!document.querySelector('[data-test=fatal]')"), (saved or "")[:160])
    await b.close()

async def main():
    (ROOT / "screenshots").mkdir(exist_ok=True)
    async with async_playwright() as p:
        await normal_boot(p)
        await no_webgl(p)
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} passed")
    sys.exit(1 if fails else 0)

asyncio.run(main())
