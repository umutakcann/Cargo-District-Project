"""3.12 Günün Rotası + harita düzeni 3 e2e (844×390 telefon yatay). Chromium yazılım GPU; fiziksel cihaz testi değildir.
Akış: ana menüde düğme → giriş penceresi → başla → üst çipte kalan süre/puan → gün sonu → sonuç penceresi → ana menüde en iyi puan.
Kayıt yuvaları değişmez (günlük oturum kayda yazılmaz).
KISAYOL (İŞARETLİ): gün sonu için simülasyon saati bitişin 1 sn öncesine atlatılır (gün kapanışı normal işler); puan için kasaya +2000 yazılır."""
import asyncio,pathlib,sys
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'test-results/v312_daily'
OUT.mkdir(parents=True,exist_ok=True)
results=[]
def ok(name,c,info=''):
 results.append(bool(c));print(('PASS ' if c else 'FAIL ')+name+(' · '+str(info) if info and not c else ''),flush=True)
async def overlap(pg,a,b):
 return await pg.evaluate("""([a,b])=>{const A=document.querySelector(a),B=document.querySelector(b);if(!A||!B)return false;const r=A.getBoundingClientRect(),q=B.getBoundingClientRect();return r.left<q.right-1&&r.right>q.left+1&&r.top<q.bottom-1&&r.bottom>q.top+1}""",[a,b])
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for lang in ['tr','en']:
   ctx=await b.new_context(viewport={'width':844,'height':390},is_mobile=True,has_touch=True,locale='tr-TR' if lang=='tr' else 'en-US')
   pg=await ctx.new_page();pg.set_default_timeout(180000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
   await pg.goto((ROOT/'dist-single/index.html').as_uri()+'?debug=1')
   await pg.wait_for_function("window.__cd && __cd.renderer && __cd.ui.screen==='menu'")
   await pg.evaluate("()=>{__cd.updateSettings({quality:'low',weather:false})}")
   slots0=await pg.evaluate("()=>__cd.ui.slots.length")
   btn=pg.locator('[data-test=menu-daily]')
   ok(f'{lang}: ana menüde Günün Rotası düğmesi',await btn.count()==1)
   bb=await btn.bounding_box()
   ok(f'{lang}: düğme en az 44 px yüksek ve ekranda',bb and bb['height']>=44 and bb['y']+bb['height']<=390,bb)
   await pg.screenshot(path=str(OUT/f'{lang}-menu.png'))
   await btn.click()
   await pg.wait_for_selector('[data-test=daily-begin]')
   ok(f'{lang}: giriş penceresi açıldı, oyun duraklı',await pg.evaluate("()=>__cd.ui.paused&&__cd.ui.modal.kind==='daily-intro'"))
   ok(f'{lang}: yeni harita düzeni (3) ve rehber kapalı',await pg.evaluate("()=>__cd.sim.state.layout===3&&__cd.ui.guideIntro==null&&!__cd.sim.state.tutorial.active"))
   await pg.screenshot(path=str(OUT/f'{lang}-intro.png'))
   await pg.locator('[data-test=daily-begin]').click()
   await pg.wait_for_timeout(1200)
   chip=pg.locator('[data-test=daily-chip]')
   ok(f'{lang}: üst çip görünür (kalan süre + puan)',await chip.count()==1 and await chip.is_visible())
   ok(f'{lang}: çip üst çubuğa ve sol menüye binmiyor',not await overlap(pg,'[data-test=daily-chip]','.topbar') and not await overlap(pg,'[data-test=daily-chip]','.dock'))
   await pg.screenshot(path=str(OUT/f'{lang}-oyun.png'))
   # KISAYOL (İŞARETLİ): kâr ve gün sonu
   await pg.evaluate("()=>{__cd.sim.state.cash+=2000;__cd.sim.state.time=__cd.ui.daily.endTime-1;__cd.bump()}")
   await pg.wait_for_selector('[data-test=daily-final]',timeout=20000)
   fin=await pg.locator('[data-test=daily-final]').inner_text()
   ok(f'{lang}: sonuç penceresi puanı gösteriyor',any(ch.isdigit() for ch in fin),fin)
   ok(f'{lang}: rekor kaydedildi',await pg.evaluate("()=>{const d=__cd.dailyInfo();return d.best>0&&d.tries===1}"))
   await pg.screenshot(path=str(OUT/f'{lang}-sonuc.png'))
   await pg.locator('[data-test=daily-menu]').click()
   await pg.wait_for_function("__cd.ui.screen==='menu'")
   await pg.wait_for_timeout(500)
   t=await pg.locator('[data-test=menu-daily]').inner_text()
   ok(f'{lang}: menü bugünkü en iyiyi gösteriyor',any(ch.isdigit() for ch in t),t)
   ok(f'{lang}: kayıt yuvaları değişmedi',await pg.evaluate("()=>__cd.ui.slots.length")==slots0)
   ok(f'{lang}: sayfa hatası yok',not errors,errors[:2])
   await ctx.close()
  await b.close()
 print(f"{sum(results)}/{len(results)}")
 sys.exit(0 if all(results) else 1)
asyncio.run(main())
