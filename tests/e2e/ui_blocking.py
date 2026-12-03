"""Modal/city regression. Chromium software GPU; not a physical-device test.
Setup cheats: paused game, disabled tutorials (3.8: rehber de kapalı — guide_v38.py ayrı test eder), synthetic reward cards. No economy assertions.
"""
import asyncio,json,pathlib,sys
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'test-results/ui-blocking'
OUT.mkdir(parents=True,exist_ok=True)
results=[]
def ok(name,condition):
 results.append({'name':name,'passed':bool(condition)});print(('PASS ' if condition else 'FAIL ')+name,flush=True)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  ctx=await b.new_context(viewport={'width':844,'height':390},device_scale_factor=1,is_mobile=True,has_touch=True,locale='tr-TR')
  pg=await ctx.new_page();pg.set_default_timeout(120000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
  await pg.goto((ROOT/'dist-single/index.html').as_uri()+'?debug=1')
  await pg.wait_for_function('window.__cd && __cd.renderer')
  await pg.evaluate("async()=>{await __cd.newGame();__cd.updateSettings({quality:'low',weather:false});__cd.ui.paused=true;__cd.sim.state.tutorial.completed=true;__cd.sim.state.tutorial.active=false;__cd.sim.state.buildTutorial.active=false;__cd.ui.guideIntro=null;__cd.sim.state.chapter.flags.push('guideOff');__cd.ui.cards=[];__cd.ui.toasts=[];__cd.bump()}")
  depot=await pg.evaluate("__cd.sim.ownedDepots()[0].id")
  for w,h in [(844,390),(667,375),(1180,820)]:
   name=f'{w}x{h}'
   await pg.set_viewport_size({'width':w,'height':h})
   await pg.evaluate("id=>{__cd.ui.overlay='none';__cd.ui.modal=null;__cd.ui.cards=[];__cd.ui.orientationPrompt=false;__cd.select({type:'building',id});__cd.ui.infoOpen=false;__cd.bump()}",depot)
   await pg.wait_for_selector('[data-test=action-menu]')
   ok(name+' menu initially visible',await pg.locator('[data-test=action-menu]').count()==1)
   await pg.evaluate("()=>{__cd.ui.cards=[{kind:'level',id:987,level:2}];__cd.bump()}")
   await pg.wait_for_selector('.event-card')
   ok(name+' menu hidden during reward',await pg.locator('[data-test=action-menu]').count()==0)
   ok(name+' background inert',await pg.locator('.city-hud').evaluate('(e)=>e.inert'))
   ok(name+' reward on top and within viewport',await pg.locator('.event-card').evaluate('(e)=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}'))
   await pg.screenshot(path=str(OUT/(name+'-reward.png')))
   await pg.evaluate("()=>{document.body.tabIndex=-1;document.body.focus()}")
   await pg.keyboard.press('Space')
   ok(name+' Space does not unpause background',await pg.evaluate('__cd.ui.paused'))
   await pg.evaluate("()=>{__cd.ui.modal={kind:'message',title:{k:'card.goalTitle'},body:{k:'common.ok'}};__cd.bump()}")
   await pg.wait_for_selector('.dialog')
   ok(name+' reward queues behind modal',await pg.locator('.event-card').count()==0)
   await pg.evaluate('__cd.closeModal()')
   await pg.wait_for_selector('.event-card')
   await pg.locator('.event-card .card-actions button').tap()
   await pg.wait_for_selector('[data-test=action-menu]')
   ok(name+' selection restored after dismissal',await pg.evaluate('(id)=>__cd.ui.selection.id===id&&!document.querySelector(".city-hud").inert',depot))
   await pg.locator('[data-test=act-info]').tap()
   ok(name+' actual menu tap still works',await pg.evaluate('__cd.ui.infoOpen'))
  ok('no browser errors',not errors)
  print('Errors:',errors,flush=True)
  (OUT/'results.json').write_text(json.dumps(results,indent=2))
  await b.close()
 print(f'{sum(x["passed"] for x in results)}/{len(results)} passed',flush=True)
 if not all(x['passed'] for x in results):sys.exit(1)
asyncio.run(main())
