"""Visual inspection fixture, not an economy test: grants money/level, completes construction and assigns tiers."""
import asyncio,pathlib,json,sys
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=ROOT/'test-results/art-patch';OUT.mkdir(parents=True,exist_ok=True)
setup=(ROOT/'tests/e2e/compare_shots.py').read_text().split('SETUP = """')[1].split('"""')[0]
district=(ROOT/'tests/e2e/showcase_v20.py').read_text().split('DISTRICT = """')[1].split('"""')[0]
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=await b.new_page(viewport={'width':960,'height':600});pg.set_default_timeout(120000)
  errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
  await pg.goto((ROOT/'dist-single/index.html').as_uri()+'?debug=1');await pg.wait_for_function('window.__cd && __cd.renderer')
  await pg.evaluate("async()=>{await __cd.newGame();__cd.updateSettings({quality:'medium',weather:false});__cd.sim.state.tutorial.active=false;__cd.sim.state.tutorial.completed=true;__cd.sim.state.buildTutorial.active=false;}")
  await pg.evaluate(setup)
  await pg.evaluate("""()=>{const g=__cd,s=g.sim;g.startBridgeProject();const br=s.state.buildings.find(b=>b.construction&&b.construction.def==='bridge');if(br)__finish(br.id);window.__check=(def,x,y,r)=>{g.setTool({kind:'place',def,rot:r});g['buildTileChanged']({x,y});const p=g.ui.placement;return p&&p.ok&&p.x===x&&p.y===y?p:null;};}""")
  res=await pg.evaluate(district,['south',['house','house','house','park','market']]);print(res,flush=True)
  if len(res.get('ids',[]))<4:raise Exception('preview placement incomplete')
  await pg.evaluate("""ids=>{const g=__cd;let k=0;for(const id of ids){const b=g.sim.building(id);if(b.kind==='house'){b.level=[1,2,3][k++];b.residents=20;}}g.ui.paused=true;g.ui.cards=[];g.ui.toasts=[];g.select(null);g.setTool(null);g.setMode('select');g.sim.state.time=150;const bs=ids.map(id=>g.sim.building(id));const c=g.renderer.cam;c.zoom=c.zoomGoal=4.8;c.target.set(bs.reduce((s,b)=>s+b.x+b.w/2,0)/bs.length,0,bs.reduce((s,b)=>s+b.y+b.h/2,0)/bs.length);c.targetGoal.copy(c.target);c.resize();g.bump();}""",res['ids'])
  for i in range(2):
   if i: await pg.evaluate('()=>{const c=__cd.renderer.cam;c.yaw+=Math.PI/2;c.yawGoal=c.yaw;c.resize()}')
   frame=await pg.evaluate('__cd.renderer.frameNo')
   await pg.wait_for_function('(f)=>__cd.renderer.frameNo>f+4',arg=frame)
   await pg.screenshot(path=str(OUT/f'garden-{i}.png'))
  print('browser errors',errors,flush=True)
  await b.close()
  if errors:raise Exception(errors)
asyncio.run(main())
