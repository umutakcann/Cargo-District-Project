"""3.11 yazı çakışması e2e (844×390 telefon yatay): harita etiketleri/çipleri birbirine ve arayüze binmez;
eylem menüsü ve "neden kapalı" açıklaması rehber kutusunun üstüne binmez.
Chromium yazılım GPU; fiziksel cihaz testi değildir. KISAYOL (İŞARETLİ): oyun duraklatılır, kamera doğrudan uzaklaştırılır."""
import asyncio,pathlib,sys
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'test-results/v311_overlap'
OUT.mkdir(parents=True,exist_ok=True)
results=[]
def ok(name,c,info=''):
 results.append({'name':name,'passed':bool(c)});print(('PASS ' if c else 'FAIL ')+name+(' · '+str(info) if info and not c else ''),flush=True)
OVER="""()=>{const vis=[...document.querySelectorAll('.world-overlay .bldg-label, .world-overlay .map-chip, .world-overlay .district-label')].filter(e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&e.getBoundingClientRect().width>0});
 const R=vis.map(e=>({t:e.textContent.slice(0,24),r:e.getBoundingClientRect(),p:+(e.dataset.pri||0)}));const hit=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
 const pairs=[];for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++)if(hit(R[i].r,R[j].r)&&R[i].p<1000&&R[j].p<1000)pairs.push(R[i].t+' × '+R[j].t);
 const ui=[...document.querySelectorAll('.objective, .dock, .cam-ctrl, .coach, .guide-bubble, .topbar')].map(e=>e.getBoundingClientRect()).filter(r=>r.width>0);
 const under=R.filter(x=>x.p<1000&&ui.some(u=>hit(x.r,u))).map(x=>x.t);return {n:R.length,pairs,under}}"""
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for lang in ['tr','en']:
   ctx=await b.new_context(viewport={'width':844,'height':390},device_scale_factor=1,is_mobile=True,has_touch=True,locale='tr-TR' if lang=='tr' else 'en-US')
   pg=await ctx.new_page();pg.set_default_timeout(120000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
   await pg.goto((ROOT/'dist-single/index.html').as_uri()+'?debug=1')
   await pg.wait_for_function('window.__cd && __cd.renderer')
   await pg.evaluate("async()=>{await __cd.newGame();__cd.updateSettings({quality:'low',weather:false});__cd.ui.paused=true;__cd.ui.cards=[];__cd.ui.guideIntro=null;__cd.bump()}")
   # KISAYOL: iki iş kabul edilir ki haritada durum çipleri (bekleniyor / araç boşta) çıksın
   await pg.evaluate("()=>{for(const c of __cd.sim.state.contracts.filter(c=>c.status==='open'&&!c.internal).slice(0,2))__cd.accept(c.id);__cd.bump()}")
   await pg.wait_for_timeout(1200)
   for k,z in enumerate([1.0,1.6,2.4]):
    await pg.evaluate("z=>{const c=__cd.renderer.camCtl||__cd.renderer.cam||null;if(c&&c.zoomBy)c.zoomBy(z);else if(__cd.renderer.setZoom)__cd.renderer.setZoom(z)}",z) # KISAYOL: kamera doğrudan
    await pg.wait_for_timeout(900)
    o=await pg.evaluate(OVER)
    print('  görünür yazı:',o['n'])
    ok(f'{lang}: yakınlık {k}: haritada yazı var (sınama anlamlı)',o['n']>=(2 if k==0 else 1),o) # 3.11: şehirsiz başlangıçta teklif az → uzakta daha az çip
    ok(f'{lang}: yakınlık {k}: görünür harita yazıları birbirine binmiyor',not o['pairs'],o['pairs'][:4])
    ok(f'{lang}: yakınlık {k}: harita yazıları arayüzün altında kalmıyor',not o['under'],o['under'][:4])
    await pg.screenshot(path=str(OUT/f'{lang}-zoom{k}.png'))
   # eylem menüsü + kapalı eylem açıklaması rehber kutusuyla çakışmasın
   bid=await pg.evaluate("()=>{const s=__cd.sim;const bs=s.state.buildings.filter(b=>!b.owned);const b=bs.find(b=>b.kind==='site')||bs[0];__cd.select({type:'building',id:b.id});__cd.renderer.focusBuilding(b.id);__cd.ui.guideIntro=null;__cd.ui.infoOpen=false;__cd.bump();return b.id}")
   await pg.wait_for_timeout(1500)
   off=pg.locator('[data-test=action-menu] .am-btn.is-off')
   if await off.count()>0:
    await off.first.click();await pg.wait_for_timeout(300)
   m=await pg.evaluate("""()=>{const a=document.querySelector('[data-test=action-menu]');const c=document.querySelector('.guide-bubble')||document.querySelector('.coach');if(!a)return {menu:false};const r=a.getBoundingClientRect();const op=getComputedStyle(a).opacity;const q=c?c.getBoundingClientRect():null;
     const hit=q&&q.width>0&&r.left<q.right&&r.right>q.left&&r.top<q.bottom&&r.bottom>q.top;return {menu:true,coach:!!(q&&q.width),hit:!!hit,why:!!document.querySelector('[data-test=action-why]'),op,r:[r.left,r.top,r.right,r.bottom]}}""")
   ok(f'{lang}: eylem menüsü açıldı',m['menu'],m)
   lab=await pg.evaluate("()=>{const a=document.querySelector('[data-test=action-menu]').getBoundingClientRect();return [...document.querySelectorAll('.world-overlay [data-pri]')].filter(n=>+n.dataset.pri>=1000&&n.style.display!=='none').some(n=>{const q=n.getBoundingClientRect();return q.width>0&&a.left<q.right&&a.right>q.left&&a.top<q.bottom&&a.bottom>q.top})}")
   ok(f'{lang}: eylem menüsü seçili binanın adını kapatmıyor',not lab)
   ok(f'{lang}: öğretici kutusu da ekranda (sınama anlamlı)',m.get('coach'),m)
   ok(f'{lang}: eylem menüsü/açıklama rehber kutusuna binmiyor',m['menu'] and not m['hit'],m)
   await pg.screenshot(path=str(OUT/f'{lang}-menu.png'))
   ok(f'{lang}: sayfa hatası yok',not errors,errors[:2])
   await ctx.close()
  await b.close()
 print(f"{sum(r['passed'] for r in results)}/{len(results)}")
 sys.exit(0 if all(r['passed'] for r in results) else 1)
asyncio.run(main())
