# 3.6 ekonomi — günlük siparişler, banka kredisi, çevrimdışı hat geliri; gerçek uygulama akışı ve dokunuşlar.
# Chromium + SwiftShader; GERÇEK CİHAZ TESTİ DEĞİLDİR.
# Test kısayolları (açıkça):
#  - Sipariş sayaçları (teslimat/erken teslimat) doğrudan artırılır; gerçek teslimat beklenmez.
#  - Çevrimdışı gelir: çalışan hat durumu ve gün ortalaması doğrudan yazılır; "son görülme" 3 saat geri alınır;
#    dönüş akışı oyunun kendi checkReturn() yolu ile tetiklenir (ön plana dönüşte çağrılan yol).
#  - Eksi nakit: nakit doğrudan eksiye çekilir, gün sonu sim.step döngüsüyle getirilir.
#  - Sahte reklam (MockAdService) — gerçek reklam değildir; geri sayım beklenir, "Ödülü al" dokunuşla seçilir.
# Çalıştırma: npm run build:single && python3 tests/e2e/economy_v36.py [çıktı] [--html dosya]
import asyncio, sys, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
args = sys.argv[1:]
HTML = ROOT / "dist-single/index.html"
if "--html" in args:
    i = args.index("--html"); HTML = pathlib.Path(args[i + 1]).resolve(); del args[i:i + 2]
OUT = pathlib.Path(args[0]) if args else ROOT / "screenshots" / "economy_v36"
OUT.mkdir(parents=True, exist_ok=True)
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
results = []
def ok(name, cond, info=""):
    results.append((name, bool(cond), info)); print(("PASS " if cond else "FAIL ") + name, info, flush=True)

async def cash(pg): return await pg.evaluate("Math.round(__cd.sim.state.cash)")
async def fast(pg, s): await pg.evaluate("(s) => { for (let i=0;i<Math.round(s/0.1);i++) __cd.sim.step(); __cd.bump(); }", s)

async def run(p, vp, tag):
    b = await p.chromium.launch(args=ARGS)
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, is_mobile=True, has_touch=True, locale="tr-TR")
    pg = await ctx.new_page()
    await pg.add_init_script(path=str(ROOT / "tests/e2e/_dismiss_cards.js"))
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(HTML.as_uri() + "?debug=1")
    await pg.get_by_role("button", name="Yeni Şehir").first.click()
    await pg.wait_for_function("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2 && __cd.ui.screen==='game'", timeout=60000)
    await pg.wait_for_timeout(1200)
    ok(f"[{tag}] açılış Kargo Jam değil, şehir oyunu", await pg.evaluate("__cd.ui.screen==='game' && !document.querySelector('[data-test^=jam]')"))

    # ---------------- günlük siparişler
    n = await pg.evaluate("__cd.sim.state.orders.list.length")
    ok(f"[{tag}] günün siparişleri açıldı", n >= 2, f"n={n} tarih={await pg.evaluate('__cd.sim.state.orders.date')}")
    await pg.get_by_role("button", name="Sözleşmeler").first.click(); await pg.wait_for_timeout(500)
    box = pg.locator("[data-test=daily-orders]")
    ok(f"[{tag}] Sözleşmeler › Açık: Günlük siparişler bölümü görünür", await box.is_visible())
    await pg.screenshot(path=str(OUT / f"{tag}_01_siparisler.png"))
    # KISAYOL: sayaçlar
    await pg.evaluate("() => { const p=__cd.sim.state.progress; p.totalDeliveries+=20; p.earlyDeliveries+=20; __cd.bump(); }")
    await pg.wait_for_timeout(400)
    badge = await pg.evaluate("[...document.querySelectorAll('button')].map(b=>b.textContent).find(t=>/Sözleşmeler/.test(t)&&/✓/.test(t))||''")
    ok(f"[{tag}] HUD rozeti toplanmaya hazır siparişi gösterir", '✓' in badge, badge)
    btn = pg.locator("[data-test=order-claim-deliver]")
    # para farkı defterdeki 'orders' kaleminden ölçülür (aynı anda hedef ödülü gibi başka gelir gelebilir)
    ORD = "Math.round(__cd.sim.state.today.byCategory.orders || 0)"
    c0 = await pg.evaluate(ORD)
    bb = await btn.bounding_box()
    ok(f"[{tag}] Topla düğmesi ≥44 px", bb and bb["height"] >= 44 and bb["width"] >= 44, str(bb))
    await btn.tap(); await pg.wait_for_timeout(400)
    money = await pg.evaluate("__cd.sim.state.orders.list.find(o=>o.kind==='deliver').money")
    got = await pg.evaluate(ORD) - c0
    ok(f"[{tag}] dokunuşla sipariş toplandı, para bir kez eklendi", got == money, f"+{got} beklenen {money}")
    ok(f"[{tag}] aynı sipariş ikinci kez toplanamaz", await pg.locator("[data-test=order-claim-deliver]").count() == 0)
    await pg.locator("[data-test=order-claim-early]").tap(); await pg.wait_for_timeout(400)
    st = await pg.evaluate("({all: __cd.sim.state.orders.list.every(o=>o.claimed), streak: __cd.sim.state.orders.streak, bonus: __cd.sim.state.orders.bonusClaimed})")
    ok(f"[{tag}] tümü toplanınca seri bonusu ve 1 günlük seri", st["all"] and st["bonus"] and st["streak"] == 1, str(st))
    await pg.screenshot(path=str(OUT / f"{tag}_02_siparisler_tamam.png"))
    await pg.evaluate("__cd.setPanel('none')")

    # ---------------- banka
    await pg.evaluate("__cd.openCompany('finance')"); await pg.wait_for_timeout(500)
    ok(f"[{tag}] Şirket › Finans: Banka bölümü görünür", await pg.locator("[data-test=bank]").is_visible())
    take = pg.locator("[data-test^=loan-take-]").first
    amount = int((await take.get_attribute("data-test")).split("-")[-1])
    c0 = await cash(pg); inc0 = await pg.evaluate("__cd.sim.state.today.income")
    await take.tap(); await pg.wait_for_timeout(400)
    ok(f"[{tag}] kredi çekildi: nakit +{amount}, gelir istatistiği değişmedi", await cash(pg) - c0 == amount and await pg.evaluate("__cd.sim.state.today.income") == inc0)
    debt = await pg.locator("[data-test=loan-debt]").inner_text()
    ok(f"[{tag}] borç ve taksit gösterilir", bool(debt.strip()), debt)
    await pg.screenshot(path=str(OUT / f"{tag}_03_banka_borc.png"))
    await pg.locator("[data-test=loan-payoff]").tap(); await pg.wait_for_timeout(400)
    ok(f"[{tag}] borç erken kapatıldı", await pg.evaluate("__cd.sim.state.loan.principal + __cd.sim.state.loan.interest") == 0)
    await pg.evaluate("__cd.setPanel('none')")

    # ---------------- eksi nakit: iflas yok, acil kredi
    await pg.evaluate("() => { __cd.sim.state.cash = -1500; }")  # KISAYOL
    for _ in range(2):
        left = await pg.evaluate("720 - (__cd.sim.state.time % 720) + 0.2")
        await fast(pg, left)
    await pg.wait_for_timeout(500)
    st = await pg.evaluate("({bankrupt: __cd.sim.state.bankrupt, rescues: __cd.sim.state.loan.rescues, cash: Math.round(__cd.sim.state.cash), modal: __cd.ui.modal && __cd.ui.modal.kind})")
    ok(f"[{tag}] iki gün eksi nakit → iflas yok, acil kredi verildi", not st["bankrupt"] and st["rescues"] == 1 and st["cash"] > 0 and st["modal"] != "bankrupt", str(st))
    await pg.screenshot(path=str(OUT / f"{tag}_04_acil_kredi.png"))

    # ---------------- çevrimdışı hat geliri (dönüş akışı)
    await pg.evaluate("""() => { const s=__cd.sim.state, v=s.vehicles[1];
      s.lines.push({id:'lnE2E', num:9, sourceId:'x', destId:'y', product:'processed_food', vehicleId:v.id, maxLoad:10, targetStock:40, minLoad:5, active:true, status:'running', trips:0, moved:0});
      s.offline.avgPassive = 3000; s.offline.lastSeen = Date.now() - 3*3600*1000; __cd.ui.modal = null; __cd.checkReturn(); __cd.bump(); }""")  # KISAYOL
    await pg.wait_for_timeout(500)
    pending = await pg.evaluate("__cd.sim.state.offline.pending")
    ok(f"[{tag}] 3 saat sonra dönüş: 'Sen yokken' penceresi ve tutar", await pg.locator("[data-test=offline-amount]").is_visible() and pending == 2250, f"pending={pending}")
    await pg.screenshot(path=str(OUT / f"{tag}_05_sen_yokken.png"))
    c0 = await cash(pg)
    dbl = pg.locator("[data-test=offline-double]")
    if await dbl.count() and await dbl.is_enabled():
        await dbl.tap()
        await pg.wait_for_selector(".mock-ad", timeout=5000)
        ok(f"[{tag}] sahte reklam açıkça 'test' etiketli", "test" in (await pg.locator(".mock-ad").inner_text()).lower())
        await pg.wait_for_timeout(5600)
        await pg.locator(".mock-ad .btn.primary").tap(); await pg.wait_for_timeout(600)
        ok(f"[{tag}] reklamla tutar bir kez ikiye katlandı", await cash(pg) - c0 == pending * 2 and await pg.evaluate("__cd.sim.state.offline.pending") == 0, f"+{await cash(pg)-c0}")
    else:
        await pg.locator("[data-test=offline-collect]").tap(); await pg.wait_for_timeout(400)
        ok(f"[{tag}] (reklam hazır değil) Topla ile tutar eklendi", await cash(pg) - c0 == pending)
    await pg.evaluate("() => { __cd.checkReturn(); __cd.bump(); }"); await pg.wait_for_timeout(300)
    ok(f"[{tag}] hemen tekrar dönüşte yeni teklif yok", (await pg.evaluate("__cd.ui.modal && __cd.ui.modal.kind")) != "offline")
    # kayıt ve yeniden yükleme: borç/sipariş durumu korunur
    await pg.evaluate("__cd.saveNow('manual')"); await pg.wait_for_timeout(800)
    snap = await pg.evaluate("JSON.stringify([__cd.sim.state.orders, __cd.sim.state.loan])")
    await pg.evaluate("(async()=>{ await __cd.continueGame(); })()"); await pg.wait_for_timeout(1000)
    ok(f"[{tag}] kaydet/yükle: siparişler ve kredi korunur", snap == await pg.evaluate("JSON.stringify([__cd.sim.state.orders, __cd.sim.state.loan])"))
    ok(f"[{tag}] sayfa hatası yok", not errs, "; ".join(errs[:3]))
    await b.close()

async def main():
    async with async_playwright() as p:
        # şehir oyunu telefonda yatay oynanır (dikeyde "telefonu yan çevir" kartı); küçük telefon + büyük telefon
        await run(p, {"width": 896, "height": 414}, "yatay")
        await run(p, {"width": 667, "height": 375}, "kucuk")
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} geçti")
    sys.exit(1 if failed else 0)

asyncio.run(main())
