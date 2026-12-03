"""3.11 şehir → iş akışı e2e (844×390 telefon yatay): Teklifler sekmesinde nüfus/teklif satırı ve iş kartında erken teslim hedefi
görünür, birbirine binmez; nüfus artınca satır güncellenir. Chromium yazılım GPU; fiziksel cihaz testi değildir.
KISAYOL (İŞARETLİ): rehber kapatılır; nüfus sayımı test için 95'e sabitlenir (sim.population)."""
import asyncio,pathlib,sys
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'test-results/v311_city'
OUT.mkdir(parents=True,exist_ok=True)
results=[]
def ok(name,c,info=''):
 results.append(bool(c));print(('PASS ' if c else 'FAIL ')+name+(' · '+str(info) if info and not c else ''),flush=True)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for lang in ['tr','en']:
   ctx=await b.new_context(viewport={'width':844,'height':390},is_mobile=True,has_touch=True,locale='tr-TR' if lang=='tr' else 'en-US')
   pg=await ctx.new_page();pg.set_default_timeout(120000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
   await pg.goto((ROOT/'dist-single/index.html').as_uri()+'?debug=1')
   await pg.wait_for_function('window.__cd && __cd.renderer')
   await pg.evaluate("async()=>{await __cd.newGame();__cd.updateSettings({quality:'low',weather:false});__cd.ui.paused=true;__cd.ui.cards=[];__cd.ui.guideIntro=null;__cd.bump()}")
   await pg.wait_for_timeout(800)
   await pg.evaluate("()=>{__cd.setPanel('contracts');__cd.bump()}")
   await pg.wait_for_timeout(600)
   row=pg.locator('[data-test=city-flow]')
   ok(f'{lang}: teklif sekmesinde nüfus/teklif satırı var',await row.count()==1)
   t0=await row.inner_text() if await row.count() else ''
   ok(f'{lang}: satır nüfusu ve sonraki eşiği söylüyor',('0' in t0) and (('30' in t0)),t0)
   card=pg.locator('[data-test=early-target]')
   ok(f'{lang}: açık iş kartında erken teslim hedefi var',await card.count()>=1)
   # satır ve kartlar birbirine binmesin, ekrandan taşmasın
   geo=await pg.evaluate("""()=>{const r=document.querySelector('[data-test=city-flow]').getBoundingClientRect();const c=document.querySelector('.contract-card, .card');const q=c?c.getBoundingClientRect():null;
     return {w:r.width,right:r.right,vw:innerWidth,over:!!(q&&r.bottom>q.top+1&&r.top<q.bottom-1&&q.top>r.top)}}""")
   ok(f'{lang}: satır ekrana sığıyor ve karta binmiyor',geo['right']<=geo['vw']+1 and not geo['over'],geo)
   vis=await pg.evaluate("()=>{const r=document.querySelector('[data-test=city-flow]').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}")
   ok(f'{lang}: satır kaydırmadan görünüyor (panelin üstünde)',vis)
   await pg.screenshot(path=str(OUT/f'{lang}-teklifler.png'))
   # KISAYOL: nüfus doğrudan yazılır → satır güncellenir
   await pg.evaluate("()=>{__cd.sim.population=()=>95;__cd.bump()}")
   await pg.wait_for_timeout(500)
   t1=await row.inner_text()
   ok(f'{lang}: nüfus artınca satır güncellenir (95 → 5 teklif)',('95' in t1) and ('5' in t1) and t1!=t0,t1)
   await pg.screenshot(path=str(OUT/f'{lang}-teklifler-nufus.png'))
   ok(f'{lang}: sayfa hatası yok',not errors,errors[:2])
   await ctx.close()
  await b.close()
 print(f"{sum(results)}/{len(results)}")
 sys.exit(0 if all(results) else 1)
asyncio.run(main())
