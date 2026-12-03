# 3.8 rehber karakter (Ned; eski adı Necmi Usta) + yeni ana menü. Gerçek dokunuşlarla; _dismiss_cards.js rehber kısayolu KAPALI
# (window.__keepGuide = true). Chromium + SwiftShader; GERÇEK CİHAZ TESTİ DEĞİLDİR.
# Test kısayolları (açıkça): olay kartları _dismiss_cards.js ile sistem kapatmasıyla kapanır (rehberle ilgisiz).
# Çalıştırma: npm run build:single && python3 tests/e2e/guide_v38.py [çıktı] [--html dosya]
import asyncio, sys, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
args = sys.argv[1:]
HTML = ROOT / "dist-single/index.html"
if "--html" in args:
    i = args.index("--html"); HTML = pathlib.Path(args[i + 1]).resolve(); del args[i:i + 2]
OUT = pathlib.Path(args[0]) if args else ROOT / "screenshots" / "guide_v38"
OUT.mkdir(parents=True, exist_ok=True)
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
results = []
def ok(name, cond, info=""):
    results.append((name, bool(cond), info)); print(("PASS " if cond else "FAIL ") + name, info, flush=True)

async def run(p, lang):
    b = await p.chromium.launch(args=ARGS)
    ctx = await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR" if lang == "tr" else "en-US")
    pg = await ctx.new_page()
    await pg.add_init_script("window.__keepGuide = true;")
    await pg.add_init_script(path=str(ROOT / "tests/e2e/_dismiss_cards.js"))
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(HTML.as_uri() + "?debug=1")
    await pg.wait_for_selector("[data-test=menu-new]", timeout=90000)
    await pg.wait_for_timeout(2500)
    ok(f"[{lang}] menü: gece limanı kimliği (3.11: cam paneller, liman silüeti logo)", await pg.locator(".main-menu.night .brand-skyline").count() == 1)
    st = await pg.evaluate("(()=>{const h=document.querySelector('.main-menu.night .mm-brand h1'),p=document.querySelector('[data-test=menu-new]');return {w:getComputedStyle(h).fontWeight,bg:getComputedStyle(p).backgroundColor}})()")
    ok(f"[{lang}] başlık kalın beyaz, birincil düğme turkuaz (3.11)", int(st['w']) >= 800 and st['bg'].startswith('rgb(34, 199, 192'), st)
    ok(f"[{lang}] Lucide yerine el çizimi ikonlar", await pg.locator(".lucide").count() == 0 and await pg.locator(".hand-icon").count() > 0)
    await pg.screenshot(path=str(OUT / f"{lang}_01_menu.png"), timeout=120000)
    await pg.locator("[data-test=menu-new]").tap()
    await pg.wait_for_function("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2 && __cd.ui.screen==='game'", timeout=90000)
    await pg.wait_for_selector("[data-test=guide-intro]", timeout=20000)
    ok(f"[{lang}] yeni şehirde tanışma açılır, oyun durur", await pg.evaluate("__cd.ui.guideIntro === 0 && __cd.ui.paused"))
    t0 = await pg.evaluate("__cd.sim.state.time"); await pg.wait_for_timeout(800)
    ok(f"[{lang}] tanışma sırasında zaman akmaz", await pg.evaluate("__cd.sim.state.time") == t0)
    await pg.wait_for_timeout(1500)
    await pg.screenshot(path=str(OUT / f"{lang}_02_intro.png"), timeout=120000)
    # tanışma sırasında haritaya/raya dokunmak engelli
    await pg.mouse.click(70, 250); await pg.wait_for_timeout(300)
    ok(f"[{lang}] tanışma arkadaki arayüzü kilitler", await pg.evaluate("__cd.ui.panel") == "none")
    for _ in range(3):
        await pg.locator("[data-test=guide-next]").tap(); await pg.wait_for_timeout(500)
    ok(f"[{lang}] 3 balondan sonra oyun sürer", await pg.evaluate("__cd.ui.guideIntro == null && !__cd.ui.paused"))
    await pg.wait_for_selector("[data-test=guide] .guide-ring", timeout=10000)
    ok(f"[{lang}] Görev 1: yalnız Göster açık (karartma + halka)", await pg.locator(".guide-dim").count() == 4)
    await pg.screenshot(path=str(OUT / f"{lang}_03_goster.png"), timeout=120000)
    await pg.mouse.click(70, 160); await pg.wait_for_timeout(300)
    ok(f"[{lang}] karartılmış İnşa düğmesi çalışmaz", await pg.evaluate("__cd.ui.mode") != "build")
    await pg.locator("[data-test=chapter-go]").tap(); await pg.wait_for_timeout(1200)
    ok(f"[{lang}] Göster yol aracını açar, rehber üste geçer, karartma kalkar", await pg.evaluate("__cd.ui.tool && __cd.ui.tool.kind") == "road" and await pg.locator(".guide.top").count() == 1 and await pg.locator(".guide-dim").count() == 0)
    await pg.screenshot(path=str(OUT / f"{lang}_04_yol.png"), timeout=120000)
    await pg.locator("[data-test=guide-skip]").tap(); await pg.wait_for_timeout(500)
    ok(f"[{lang}] Öğreticiyi geç: rehber kapanır, görev çipi kalır", await pg.locator("[data-test=guide]").count() == 0 and await pg.evaluate("__cd.sim.state.chapter.flags.includes('guideOff')"))
    ok(f"[{lang}] sayfa hatası yok", not errs, str(errs[:2]))
    await b.close()

async def main():
    async with async_playwright() as p:
        await run(p, "tr")
        await run(p, "en")
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} geçti")
    sys.exit(1 if fails else 0)
asyncio.run(main())
