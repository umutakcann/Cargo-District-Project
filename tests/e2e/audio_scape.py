# 3.0 ses sistemi (Chromium + SwiftShader, mobil emülasyon; GERÇEK CİHAZ/HOPARLÖR TESTİ DEĞİLDİR — ses duyulmadı,
# Web Audio düğüm durumları okunarak doğrulandı).
#  - ilk dokunuşta ses açılır; 8 Kenney kaydı ham PCM'den AudioBuffer'a yazılır (decodeAudioData gerekmez)
#  - arayüz dokunuşu kayıtlı sesle çalar (sentez yedeğe düşmez)
#  - kamera kıyıya gidince deniz sesi açılır, şehir merkezinde kısılır; çevre ses düzeyi ayarı 0'a çekilince sahne sessizleşir
#  - arka plana geçince AudioContext askıya alınır
# Çalıştırma: npm run build:single && python3 tests/e2e/audio_scape.py [çıktı] [--html dosya]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
args = sys.argv[1:]
HTML = ROOT / "dist-single/index.html"
if "--html" in args:
    i = args.index("--html"); HTML = pathlib.Path(args[i + 1]).resolve(); del args[i:i + 2]
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

async def frames(pg, n):
    f0 = await pg.evaluate("__cd.renderer.frameNo")
    while await pg.evaluate("__cd.renderer.frameNo") < f0 + n: await pg.wait_for_timeout(30)

SEA = "(() => { const a=__cd.audio; return a.ctx ? a.sea.gain.value : null; })()"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"])
        pg = await (await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")).new_page()
        await pg.add_init_script(path=str(ROOT / "tests/e2e/_dismiss_cards.js"))
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(HTML.as_uri() + "?debug=1")
        await pg.get_by_role("button", name="Yeni Şehir").first.click()
        await pg.wait_for_function("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2", timeout=60000)
        await pg.mouse.click(422, 200)  # kullanıcı etkileşimi: ses kilidi açılır
        await pg.wait_for_timeout(500)
        st = await pg.evaluate("(() => { const a=__cd.audio; return {ctx: !!a.ctx, state: a.ctx && a.ctx.state, buffers: a.buffers.size, dur: a.buffers.get('level') ? +a.buffers.get('level').duration.toFixed(2) : 0}; })()")
        ok("ses açıldı ve 8 kayıt belleğe yazıldı", st["ctx"] and st["buffers"] == 8 and st["dur"] > 1, json.dumps(st))
        await pg.locator(".dock button", has_text="İnşa").first.click(); await pg.wait_for_timeout(300)
        played = await pg.evaluate("__cd.audio.played.slice(-3)")
        ok("arayüz dokunuşu kayıtlı sesle çalar", any(x["sample"] for x in played), json.dumps(played))
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        await pg.evaluate("__cd.setMode && __cd.setMode('select')")
        shore = await pg.evaluate("__cd.renderer.world.water.seaU.cdShoreX.value")
        await pg.evaluate("(x) => { const c=__cd.renderer.cam; c.reset(x-1,40,true); c.zoomTo(6); }", shore)
        await pg.wait_for_timeout(1200); await frames(pg, 20); await pg.wait_for_timeout(2500); await frames(pg, 5)
        coast = await pg.evaluate("__cd.renderer.soundscape()"); sea_c = await pg.evaluate(SEA)
        await pg.evaluate("() => { const c=__cd.renderer.cam; c.reset(24,26,true); c.zoomTo(6); }")
        await pg.wait_for_timeout(1200); await frames(pg, 20); await pg.wait_for_timeout(2500); await frames(pg, 5)
        city = await pg.evaluate("__cd.renderer.soundscape()"); sea_m = await pg.evaluate(SEA)
        ok("kıyıda deniz sesi açık, şehir içinde kısık", sea_c > 0.1 and sea_m < sea_c * 0.3, f"kıyı {sea_c:.3f} ({json.dumps(coast)}) · merkez {sea_m:.3f} ({json.dumps(city)})")
        await pg.evaluate("__cd.updateSettings({ambienceVolume: 0})"); await pg.wait_for_timeout(600)
        g = await pg.evaluate("__cd.audio.scape.gain.value")
        ok("çevre ses düzeyi 0 → çevre kanalı sessiz", g < 0.01, f"{g:.4f}")
        await pg.evaluate("__cd.updateSettings({ambienceVolume: 0.6})")
        await pg.evaluate("() => { Object.defineProperty(document, 'visibilityState', {value: 'hidden', configurable: true}); document.dispatchEvent(new Event('visibilitychange')); }")
        await pg.wait_for_timeout(500)
        s2 = await pg.evaluate("__cd.audio.ctx.state")
        ok("arka planda ses askıya alınır", s2 == "suspended", s2)
        ok("sayfa hatası yok", not errs, "; ".join(errs)[:200])
        await b.close()
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} passed")
    sys.exit(1 if fails else 0)

asyncio.run(main())
