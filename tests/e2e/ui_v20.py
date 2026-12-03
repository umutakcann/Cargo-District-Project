# v2.0 arayüz (3.9'dan beri oyuncak kimlik: kraft/kâğıt/hardal): bütün ana ekranlarda tutarlı renk, taşma ve dokunulabilirlik denetimi + ekran görüntüleri.
# Görünümler: telefon yatay 844×390, küçük telefon 667×375, tablet 1180×820, telefon + büyük metin.
# Chromium + SwiftShader emülasyonu; GERÇEK CİHAZ TESTİ DEĞİLDİR.
# KURULUM KISAYOLLARI: para/seviye verilir, kurulum binaları anında biter (__finish), haber balonu doğrudan önerilir.
# Çalıştırma: npm run build:single && python3 tests/e2e/ui_v20.py [klasör]
import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = ROOT.joinpath("dist-single/index.html").as_uri() + "?debug=1"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "screenshots" / "ui_v20")
OUT.mkdir(parents=True, exist_ok=True)
results = []

def ok(name, cond, info=""):
    results.append((name, bool(cond), info))
    print(("PASS " if cond else "FAIL ") + name, info, flush=True)

SRC = (ROOT / "tests/e2e/compare_shots.py").read_text()
SETUP = SRC.split('SETUP = """')[1].split('"""')[0]
PLACE = (ROOT / "tests/e2e/v20_actions.py").read_text().split('PLACE = """')[1].split('"""')[0]

# görünür HUD öğelerinden ekran dışına taşan ve yatay kaydırma gerektiren kapsayıcılar
OVERFLOW = """() => { const out = []; const W = innerWidth, H = innerHeight;
  for (const el of document.querySelectorAll('.hud *')) {
    if (el.closest('.world-overlay, .news-layer, .action-menu, .ped-card')) continue;
    const st = getComputedStyle(el); if (st.display === 'none' || st.visibility === 'hidden' || st.position === 'fixed') continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    // kaydırılan kapsayıcının içindeki öğeler kendi kapsayıcısında değerlendirilir
    let clip = null; for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(s.overflowY + s.overflowX)) { clip = p; break; } }
    const cr = clip ? clip.getBoundingClientRect() : { left: 0, top: 0, right: W, bottom: H };
    if (r.right > Math.min(W, cr.right) + 1.5 || r.left < Math.max(0, cr.left) - 1.5) {
      if (clip && /(auto|scroll)/.test(getComputedStyle(clip).overflowX)) continue;
      out.push((el.className && el.className.baseVal === undefined ? el.className : el.tagName).toString().slice(0, 40) + ' ' + Math.round(r.left) + '–' + Math.round(r.right));
    }
  }
  for (const el of document.querySelectorAll('.sheet-scroll, .dialog-body, .build-menu')) if (el.scrollWidth > el.clientWidth + 2) out.push('yatay kaydırma: ' + el.className);
  return out.slice(0, 8); }"""

# eski sinyal sarısı (rgb 242,183,5) arayüzde kalmış mı
OLD_YELLOW = """() => { const bad = []; for (const el of document.querySelectorAll('.hud *, .main-menu *')) { const s = getComputedStyle(el);
  for (const k of ['backgroundColor', 'color', 'borderTopColor', 'borderLeftColor']) if (s[k] === 'rgb(242, 183, 5)') bad.push(el.className.toString().slice(0, 30) + ':' + k); } return bad.slice(0, 6); }"""

COLORS = """() => { const c = (sel, k='backgroundColor') => { const e = document.querySelector(sel); return e ? getComputedStyle(e)[k] : null; };
  return { topbarImg: c('.topbar', 'backgroundImage'), topbar: c('.topbar'), objective: c('.objective'), dock: c('.dock'), spdActive: c('.spd.active'), dockBuild: c('.dock-btn.dock-build', 'color') }; }"""

def rgb(s):
    if not s: return None
    v = s[s.index("(") + 1:s.index(")")].split(",")
    return [float(x) for x in v[:3]]

async def check(pg, label, name):
    ov = await pg.evaluate(OVERFLOW)
    ok(f"{label}/{name}: taşma yok", not ov, json.dumps(ov, ensure_ascii=False)[:300])
    yl = await pg.evaluate(OLD_YELLOW)
    ok(f"{label}/{name}: eski sarı ana renk kalmadı", not yl, json.dumps(yl))
    await pg.screenshot(path=str(OUT / f"{label}-{name}.png"))

async def run(p, w, h, label, text="normal"):
    b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if w < 1000 else 1.5, is_mobile=True, has_touch=True, locale="tr-TR")
    pg = await ctx.new_page(); await pg.add_init_script(path=str(__import__('pathlib').Path(__file__).with_name('_dismiss_cards.js'))); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.set_default_timeout(90000)
    await pg.goto(URL); await pg.wait_for_timeout(2500)
    await pg.evaluate(f"__cd.updateSettings({{quality: 'low', weather: false, textSize: '{text}'}})"); await pg.wait_for_timeout(600)
    await check(pg, label, "00-ana-menu")
    await pg.get_by_role("button", name="Yeni Şehir").first.tap(); await pg.wait_for_timeout(1500)
    await pg.evaluate("__cd.ui.cards = []; __cd.bump()")
    await pg.wait_for_timeout(300)
    cs = await pg.evaluate(COLORS)
    tb, obj, spd = rgb(cs["topbar"]), rgb(cs["objective"]), rgb(cs["spdActive"])
    # 3.9.1 vizon kimlik (3.9 turuncu/kraft yerine): vizon üst çubuk, krem kartlar, koyu vizon seçili hız
    ok(f"{label}: üst çubuk vizon (3.9.1)", "rgb(199, 185, 171)" in (cs["topbarImg"] or ""), (cs["topbarImg"] or "")[:80])
    ok(f"{label}: görev kartı krem kâğıt (3.9)", obj and sum(obj) > 600 and obj[0] >= obj[2], cs["objective"])
    ok(f"{label}: seçili hız koyu vizon (3.9.1)", spd and 90 < spd[0] < 150 and spd[0] > spd[2] and abs(spd[0]-spd[1]) < 40, cs["spdActive"])
    await check(pg, label, "01-oyun")
    await pg.evaluate(SETUP)
    await pg.evaluate("""() => { const g=__cd, s=g.sim; g.startBridgeProject(); const br=s.state.buildings.find(b=>b.construction&&b.construction.def==='bridge'); if (br) __finish(br.id); g.select(null); for (let i=0;i<40;i++) s.step(); }""")
    h1 = await pg.evaluate(PLACE, "buildHouse")
    await pg.evaluate(PLACE, "buildMarket")
    await pg.evaluate("__cd.ui.cards = []; __cd.ui.toasts = []; __cd.bump()")
    # inşa menüsü
    await pg.evaluate("__cd.setMode('build')"); await pg.wait_for_timeout(500)
    await check(pg, label, "02-insa-menusu")
    await pg.evaluate("__cd.setMode('select')")
    # işlem menüsü + bilgi kartı
    await pg.evaluate("(id) => { const g=__cd,b=g.sim.building(id); g.renderer.cam.focus(b.x+b.w/2,b.y+b.h/2); g.select({type:'building', id}); }", h1); await pg.wait_for_timeout(900)
    await check(pg, label, "03-islem-menusu")
    await pg.evaluate("__cd.toggleInfo(true)"); await pg.wait_for_timeout(500)
    await check(pg, label, "04-bilgi-karti")
    # yükseltme önizlemesi (koşullar kısayolla hazır)
    await pg.evaluate("(id) => { const g=__cd,b=g.sim.building(id); b.dev={up:999,down:0,ready:true}; for (const k of ['market','park','school']) b.svc={...(b.svc||{}), [k]:'x'}; g.ui.modal={kind:'upgrade', id}; g.bump(); }", h1); await pg.wait_for_timeout(600)
    await check(pg, label, "05-yukseltme-onizleme")
    await pg.evaluate("__cd.closeModal(); __cd.select(null)")
    # paneller
    for pn in ["company", "contracts", "fleet"]:
        await pg.evaluate(f"__cd.setPanel('{pn}')"); await pg.wait_for_timeout(500)
        await check(pg, label, f"06-panel-{pn}")
    await pg.evaluate("__cd.setPanel('none')")
    # bölüm listesi: bitmiş / devam eden metinle ayrışır
    await pg.evaluate("__cd.setPanel('company')"); await pg.wait_for_timeout(400)
    # 2.4'ten beri şirket ekranı Şehir Atölyesi sekmesiyle açılır; bölüm listesi Hedefler sekmesindedir
    await pg.get_by_role("tab", name="Hedefler").first.click() if await pg.get_by_role("tab", name="Hedefler").count() else await pg.locator(".tabs button", has_text="Hedefler").first.click()
    await pg.wait_for_timeout(400)
    tags = await pg.evaluate("[...document.querySelectorAll('.ch-state')].map(e => e.className.split(' ')[1] + ':' + e.textContent.trim())")
    ok(f"{label}: görev listesinde 'Tamamlandı' ve 'Devam ediyor' metinle görünür", any(t.startswith("done:") for t in tags) and any(t.startswith("cur:") for t in tags), json.dumps(tags[:6], ensure_ascii=False))
    await pg.evaluate("__cd.setPanel('none')")
    for ov in ["settings", "store", "saves"]:
        await pg.evaluate(f"__cd.setOverlay('{ov}')"); await pg.wait_for_timeout(600)
        await check(pg, label, f"07-{ov}")
        await pg.evaluate("__cd.setOverlay('none')")
    # haber balonları: gerçek durum + atmosfer (iki görünüm)
    await pg.evaluate("(id) => { const g=__cd,b=g.sim.building(id); g.ui.cards = []; g.ui.toasts = []; g.renderer.cam.focus(b.x+b.w/2,b.y+b.h/2); g.bump(); }", h1); await pg.wait_for_timeout(700)
    n = await pg.evaluate("""() => { const g=__cd, s=g.sim; const env={onScreen:(x,z)=>g.renderer.isOnScreen(x,z), max:2, blocked:false, selected:null, hour:10};
        const bs=s.state.buildings.filter(b=>b.builtBy && b.kind!=='site'); let k=0;
        if (bs[0] && g.news.offer(bs[0], 'need', 'done', {k:'news.floorDone'}, env)) k++;
        const far = bs.find(b => bs[0] && Math.hypot(b.x-bs[0].x, b.y-bs[0].y) >= 3);
        if (far && g.news.offer(far, 'mood', 'info', {k:'news.mood.park1'}, env)) k++;
        g.bump(); return k; }""")
    await pg.wait_for_timeout(600)
    kinds = await pg.evaluate("[...document.querySelectorAll('.news-bubble')].map(e => e.className)")
    ok(f"{label}: haber balonları görünür ve türler ayrışır (en fazla 2)", n >= 1 and 1 <= len(kinds) <= 2 and all("need" in k or "mood" in k for k in kinds), json.dumps(kinds))
    await check(pg, label, "08-haber-balonlari")
    await pg.evaluate("__cd.setMode('build')"); await pg.wait_for_timeout(300)
    ok(f"{label}: inşa modunda balonlar gizli", await pg.evaluate("document.querySelectorAll('.news-bubble').length === 0"))
    await pg.evaluate("__cd.setMode('select')")
    ok(f"{label}: sayfa hatası yok", not errs, "; ".join(errs[:2]))
    await b.close()

async def main():
    async with async_playwright() as p:
        await run(p, 844, 390, "telefon")
        await run(p, 667, 375, "kucuk-telefon")
        await run(p, 1180, 820, "tablet")
        await run(p, 844, 390, "telefon-buyuk-metin", "large")
    passed = sum(1 for r in results if r[1])
    print(f"\n{passed}/{len(results)} geçti")
    sys.exit(0 if passed == len(results) else 1)

asyncio.run(main())
