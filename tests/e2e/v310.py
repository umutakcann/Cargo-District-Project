"""3.10 Sims dersleri e2e: menü uyarıları (+ sonraki 3.10 parçaları bu dosyaya eklenir).
Chromium yazılım GPU; fiziksel cihaz testi değildir.
Kurulum kısayolları (İŞARETLİ): oyun duraklatılır, rehber/öğretici kapatılır, saat doğrudan ileri alınır."""
import asyncio,json,pathlib,sys
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'test-results/v310'
OUT.mkdir(parents=True,exist_ok=True)
results=[]
def ok(name,condition,info=''):
 results.append({'name':name,'passed':bool(condition)});print(('PASS ' if condition else 'FAIL ')+name+(' · '+str(info) if info and not condition else ''),flush=True)
SETUP="async()=>{await __cd.newGame();__cd.updateSettings({quality:'low',weather:false});__cd.ui.paused=true;const s=__cd.sim.state;s.tutorial.completed=true;s.tutorial.active=false;s.buildTutorial.active=false;__cd.ui.guideIntro=null;s.chapter.flags.push('guideOff');__cd.ui.cards=[];__cd.ui.toasts=[];__cd.bump()}"
async def alert(pg,id):
 return await pg.locator(f'[data-test=dock-{id}]').evaluate("e=>({a:e.dataset.alert||null,t:e.title||'',bg:getComputedStyle(e).backgroundColor})")
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for lang in ['tr','en']:
   ctx=await b.new_context(viewport={'width':844,'height':390},device_scale_factor=1,is_mobile=True,has_touch=True,locale='tr-TR' if lang=='tr' else 'en-US')
   pg=await ctx.new_page();pg.set_default_timeout(120000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
   await pg.goto((ROOT/'dist-single/index.html').as_uri()+'?debug=1')
   await pg.wait_for_function('window.__cd && __cd.renderer')
   await pg.evaluate(SETUP)
   await pg.wait_for_selector('[data-test=dock-fleet]')
   c,f=await alert(pg,'contracts'),await alert(pg,'fleet')
   ok(f'{lang}: başlangıçta menü sakin',c['a'] is None and f['a'] is None,(c,f))
   cid=await pg.evaluate("()=>{const c=__cd.sim.state.contracts.find(c=>c.status==='open'&&!c.internal);__cd.accept(c.id);return c.id}")
   await pg.evaluate("()=>__cd.bump()");await pg.wait_for_timeout(300)
   c,f=await alert(pg,'contracts'),await alert(pg,'fleet')
   ok(f'{lang}: kabul edilip atanmamış iş → Sözleşmeler sarı',c['a']=='warn',c)
   ok(f'{lang}: iş araç beklerken boşta araç → Filo sarı',f['a']=='warn',f)
   ok(f'{lang}: uyarının metni var (renk tek başına değil)',len(c['t'])>5 and len(f['t'])>5,(c['t'],f['t']))
   await pg.screenshot(path=str(OUT/f'{lang}-01-warn.png'))
   vid=await pg.evaluate("id=>{const v=__cd.sim.state.vehicles.find(v=>v.state==='idle');__cd.assign(id,v.id);return v.id}",cid)
   await pg.evaluate("id=>{const s=__cd.sim.state,c=s.contracts.find(c=>c.id===id);s.time=c.deadline-c.durationHours*30*0.2;__cd.bump()}",cid) # KISAYOL: saat ileri
   await pg.wait_for_timeout(300)
   c,f=await alert(pg,'contracts'),await alert(pg,'fleet')
   ok(f'{lang}: süre azalınca Sözleşmeler kırmızı',c['a']=='danger',c)
   ok(f'{lang}: araç atanınca Filo söner',f['a'] is None,f)
   ok(f'{lang}: kırmızı zemin gerçekten farklı',c['bg']!=f['bg'],(c['bg'],f['bg']))
   await pg.screenshot(path=str(OUT/f'{lang}-02-danger.png'))
   # --- 3.10 kesit: seçili binanın çatısı kalkar, içi (gerçek stok) görünür
   r=await pg.evaluate("""()=>{const d=__cd.sim.ownedDepots()[0];d.stock={raw_food:30,processed_food:20,goods:15};__cd.ui.cards=[];
     __cd.select({type:'building',id:d.id});__cd.renderer.focusBuilding(d.id);__cd.bump();return d.id}""")
   await pg.wait_for_timeout(1500)
   st=await pg.evaluate("""id=>{const cw=__cd.renderer.cutaway;let vis=0;cw.target&&cw.target.traverse(o=>{if(o.isMesh&&o.visible)vis++});
     const roof=cw.group.getObjectByName('cutaway-roof');return {id:cw.id,shown:cw.group.visible,crates:cw.crateCount(),visOrig:vis,roofY:roof?roof.position.y:-1}}""",r)
   ok(f'{lang}: depo seçilince kesit açılır',st['id']==r and st['shown'],st)
   ok(f'{lang}: asıl model gizlenir (çatı kalkmış görünür)',st['visOrig']==0,st)
   ok(f'{lang}: kasalar gerçek stoktan (>0)',st['crates']>0,st)
   ok(f'{lang}: çatı havada süzülür',st['roofY']>0.6,st)
   await pg.screenshot(path=str(OUT/f'{lang}-03-cutaway.png'))
   await pg.evaluate("()=>{__cd.select(null);__cd.bump()}");await pg.wait_for_timeout(600)
   st2=await pg.evaluate("""()=>{const cw=__cd.renderer.cutaway;const g=__cd.renderer.world.buildingGroups.get(__cd.sim.ownedDepots()[0].id);let vis=0;g.traverse(o=>{if(o.isMesh&&o.visible)vis++});return {id:cw.id,shown:cw.group.visible,vis}}""")
   ok(f'{lang}: seçim kalkınca bina geri gelir',st2['id'] is None and not st2['shown'] and st2['vis']>0,st2)
   # --- 3.10 hoş geldin etkinliği + sakin istek kartı
   await pg.evaluate(SETUP)
   await pg.evaluate("()=>{const s=__cd.sim.state;s.progress.firstDeliveryAt=s.time;__cd.ui.paused=false;__cd.bump()}") # KISAYOL: ilk teslimat yapılmış say
   await pg.wait_for_function("__cd.sim.state.residents&&__cd.sim.state.residents.welcome==='running'")
   await pg.evaluate("()=>{__cd.sim.state.time+=60}") # KISAYOL: ilk ziyarete kadar saat ileri
   await pg.wait_for_selector('[data-test=resident-card]')
   info=await pg.evaluate("()=>({run:__cd.simRunning,face:!!document.querySelector('[data-test=resident-card] .resident-face'),want:!!document.querySelector('[data-test=resident-want]'),title:document.querySelector('#resident-card-title').textContent,chip:!!document.querySelector('[data-test=welcome-chip]')})")
   ok(f'{lang}: ilk teslimattan sonra ilk komşu uğrar (kart + yüz)',info['face'] and len(info['title'])>2,info)
   ok(f'{lang}: kartta istek bloğu (başlık·neden·ödül·espri·nasıl)',info['want'],info)
   ok(f'{lang}: kart açıkken zaman durur (Sims dersi)',info['run'] is False,info)
   ok(f'{lang}: hoş geldin çipi görünür',info['chip'],info)
   await pg.screenshot(path=str(OUT/f'{lang}-04-resident.png'))
   await pg.locator('[data-test=resident-accept]').tap()
   await pg.wait_for_timeout(400)
   st=await pg.evaluate("()=>{const c=__cd.sim.state.contracts.find(c=>c.residentId);return {status:c&&c.status,panel:__cd.ui.panel,run:__cd.simRunning,tag:!!document.querySelector('[data-test=resident-tag]')}}")
   ok(f'{lang}: Üstleniyorum → istek kabul edilir, Sözleşmeler açılır',st['status']=='accepted' and st['panel']=='contracts',st)
   ok(f'{lang}: sözleşme kartında "kimin isteği" etiketi',st['tag'],st)
   ok(f'{lang}: kart kapanınca zaman akar',st['run'] is True,st)
   await pg.screenshot(path=str(OUT/f'{lang}-05-tag.png'))
   await pg.evaluate("()=>{const c=__cd.sim.state.contracts.find(c=>c.residentId);__cd.sim.emit({type:'resident_thanks',resident:c.residentId,contractId:c.id})}") # KISAYOL: teslimi beklemeden teşekkür olayı
   try: await pg.wait_for_function("[...document.querySelectorAll('.toast-text')].some(e=>e.textContent.includes('Rosa')&&e.textContent.includes('“'))",timeout=4000)
   except Exception: pass
   th=await pg.evaluate("()=>[...document.querySelectorAll('.toast-text')].map(e=>e.textContent).join(' | ')")
   ok(f'{lang}: teslimde sakinin teşekkürü (isim + söz)',('Rosa' in th) and ('“' in th),th[:200])
   # --- 3.11 her nesne ayrı: şehrin kendi dekoruna dokun → kart → görünüm/kaldır/geri getir
   await pg.evaluate(SETUP)
   await pg.evaluate("()=>{__cd.ui.paused=true;__cd.ui.cards=[];__cd.renderer.cam.zoomTo(5);__cd.bump()}")
   tgt=await pg.evaluate("""()=>{const r=__cd.renderer,m=__cd.sim.map;const W=innerWidth,H=innerHeight;
     for(const [i] of r.world['decorParts']){const d=m.decor[i];if(d.kind!=='tree')continue;r.cam.focus(d.x,d.y);return {i,x:d.x,y:d.y}}return null}""")
   await pg.wait_for_timeout(1500)
   p=await pg.evaluate("t=>{const d=__cd.sim.map.decor[t.i];const s=__cd.renderer.screenOf(d.x,d.height*0.6,d.y);return {x:s.x,y:s.y}}",tgt)
   await pg.touchscreen.tap(p['x'],p['y'])
   try: await pg.wait_for_selector('[data-test=obj-card]',timeout=5000)
   except Exception: pass
   oc=await pg.evaluate("()=>({card:!!document.querySelector('[data-test=obj-card]'),key:__cd.ui.objCard&&__cd.ui.objCard.key})")
   ok(f'{lang}: şehrin ağacına dokununca nesne kartı açılır',oc['card'] and (oc['key'] or '').startswith('d:'),oc)
   await pg.screenshot(path=str(OUT/f'{lang}-06-object.png'))
   if oc['card']:
    key=oc['key']
    await pg.locator('[data-test=obj-restyle]').tap(); await pg.wait_for_timeout(200)
    st=await pg.evaluate("k=>__cd.sim.state.cityEdits&&__cd.sim.state.cityEdits.style[k]",key)
    ok(f'{lang}: Görünümü değiştir kaydedilir',st==1,st)
    await pg.locator('[data-test=obj-remove]').tap(); await pg.wait_for_timeout(200)
    rm=await pg.evaluate("k=>({rem:__cd.sim.state.cityEdits.removed.includes(k),restore:!!document.querySelector('[data-test=obj-restore]')})",key)
    ok(f'{lang}: Kaldır → nesne gizlenir, Geri getir düğmesi kalır',rm['rem'] and rm['restore'],rm)
    await pg.locator('[data-test=obj-restore]').tap(); await pg.wait_for_timeout(200)
    bk=await pg.evaluate("k=>!(__cd.sim.state.cityEdits.removed.includes(k))&&!__cd.sim.state.cityEdits.style[k]",key)
    ok(f'{lang}: Geri getir → özgün haline döner',bk,bk)
   ok(f'{lang}: tarayıcı hatası yok',not errors,errors[:2])
   await ctx.close()
  (OUT/'results.json').write_text(json.dumps(results,indent=2))
  await b.close()
 print(f'{sum(x["passed"] for x in results)}/{len(results)} passed',flush=True)
 if not all(x['passed'] for x in results):sys.exit(1)
asyncio.run(main())
