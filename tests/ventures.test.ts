import { describe,it,expect } from 'vitest';
import { Sim, SAVE_VERSION } from '../src/sim/sim';
import { serialize,deserialize,checksum } from '../src/sim/save';
import { startVenture,claimVenture,ventureObjectives,ventureReward,buyResearch,points,researchReason,cityAdvice,validVentures } from '../src/sim/ventures';
import { acceptContract,assignVehicle } from '../src/sim/contracts';
import { tickProduction } from '../src/sim/economy';
import { dispatchAir, tickLogistics, AIR_DURATION } from '../src/sim/logistics';

// Fixture shortcuts below set counters/resources only to isolate reward, migration and pricing rules.
function achieved(){const s=Sim.newGame();startVenture(s,'freight','standard');s.state.progress.totalDeliveries+=4;s.state.progress.earlyDeliveries++;return s;}
function reload(s:Sim){const r=deserialize(serialize(s));expect(r.ok).toBe(true);if(!r.ok)throw Error('load failed');return r.sim;}
describe('City Lab projects and research',()=>{
 it('counts only new deliveries, blocks simultaneous projects and premature rewards',()=>{const s=Sim.newGame();s.state.progress.totalDeliveries=90;s.state.progress.earlyDeliveries=50;expect(startVenture(s,'freight','standard')).toBe(true);expect(startVenture(s,'neighborhood','relaxed')).toBe(false);expect(ventureObjectives(s,'freight','standard').map(o=>o.cur)).toEqual([0,0]);const cash=s.state.cash;expect(claimVenture(s)).toBe(false);expect(s.state.cash).toBe(cash);});
 it('claims once and preserves reward, baselines and research after saving',()=>{let s=achieved();const cash=s.state.cash;s=reload(s);expect(claimVenture(s)).toBe(true);expect(s.state.cash).toBe(cash+ventureReward(0,'standard'));expect(points(s.state.ventures)).toBe(2);expect(claimVenture(s)).toBe(false);expect(buyResearch(s,'routing')).toBe(true);expect(points(s.state.ventures)).toBe(0);const after=s.state.cash;expect(buyResearch(s,'routing')).toBe(false);s=reload(s);expect(s.state.cash).toBe(after);expect(s.state.ventures.research.routing).toBe(1);expect(claimVenture(s)).toBe(false);expect(startVenture(s,'freight','standard')).toBe(true);expect(ventureObjectives(s,'freight','standard')[0]).toMatchObject({cur:0,target:8});});
 it('relaxed targets and cash differ but both earn two knowledge points',()=>{const s=Sim.newGame();expect(ventureObjectives(s,'freight','relaxed')[0].target).toBe(3);startVenture(s,'freight','relaxed');s.state.progress.totalDeliveries=3;s.state.progress.earlyDeliveries=1;const cash=s.state.cash;expect(claimVenture(s)).toBe(true);expect(points(s.state.ventures)).toBe(2);expect(s.state.cash-cash).toBe(338);});
 it('research requires actual cash and points and caps at three',()=>{const s=Sim.newGame();s.state.ventures.ranks.freight=8;s.state.cash=0;expect(researchReason(s,'handling')).toBe('ops.noCash');expect(buyResearch(s,'handling')).toBe(false);s.state.cash=10000;for(let i=0;i<3;i++)expect(buyResearch(s,'handling')).toBe(true);expect(s.state.cash).toBe(6400);expect(points(s.state.ventures)).toBe(4);expect(buyResearch(s,'handling')).toBe(false);expect(validVentures(s.state.ventures)).toBe(true);});
 it('completed paths cannot be farmed again',()=>{const s=Sim.newGame();s.state.ventures.ranks.freight=8;expect(startVenture(s,'freight','standard')).toBe(false);expect(claimVenture(s)).toBe(false);});
 it('requires an air link and counts actual flight completions',()=>{const s=Sim.newGame();expect(startVenture(s,'aviation','standard')).toBe(false);const d=s.ownedDepots()[0];d.airLink=true;d.stock.raw_food=20;expect(startVenture(s,'aviation','standard')).toBe(true);expect(dispatchAir(s,d.id,'raw_food')).toBe(true);s.state.time+=AIR_DURATION;tickLogistics(s);expect(ventureObjectives(s,'aviation','standard')[0]).toMatchObject({cur:1,target:1});expect(claimVenture(s)).toBe(false);});
 it('migrates v10 without changing money, stock or prior progression',()=>{const s=Sim.newGame();s.state.progress.totalDeliveries=33;const file=JSON.parse(serialize(s));file.version=file.state.version=10;delete file.state.ventures;file.checksum=checksum(JSON.stringify(file.state));const r=deserialize(JSON.stringify(file));expect(r.ok).toBe(true);if(r.ok){expect(r.sim.state.version).toBe(SAVE_VERSION);expect(r.sim.state.cash).toBe(s.state.cash);expect(r.sim.state.progress.totalDeliveries).toBe(33);expect(r.sim.state.buildings.map(b=>b.stock)).toEqual(s.state.buildings.map(b=>b.stock));expect(points(r.sim.state.ventures)).toBe(0);}});
 it('rejects corrupted research rather than granting unearned effects',()=>{const s=Sim.newGame();const file=JSON.parse(serialize(s));file.state.ventures.research.routing=3;file.checksum=checksum(JSON.stringify(file.state));expect(deserialize(JSON.stringify(file))).toEqual({ok:false,error:'corrupt'});});
 it('real truck run earns objective progress; research shortens loading and distance expense',()=>{
  const run=(tech:boolean)=>{const s=Sim.newGame();if(tech){s.state.ventures.ranks.freight=8;s.state.ventures.ranks.aviation=8;s.state.cash=10000;for(let i=0;i<3;i++){buyResearch(s,'routing');buyResearch(s,'handling');}}
   startVenture(s,'neighborhood','standard');const c=s.state.contracts.find(c=>c.product==='raw_food'&&c.status==='open')!,v=s.state.vehicles[0];acceptContract(s,c.id);assignVehicle(s,c.id,v.id);let loading=0;
   for(let i=0;i<12000&&c.status!=='completed';i++){s.step();if(v.state==='loading')loading=v.actionTotal;}
   expect(c.status).toBe('completed');expect(ventureObjectives(s,'neighborhood','standard').find(o=>o.id==='deliveries')?.cur).toBe(1);return {loading,distance:v.distance,cost:-(s.state.today.byCategory.distance??0)};};
  const base=run(false),better=run(true);expect(better.loading).toBeCloseTo(base.loading*.7);expect(better.cost/better.distance).toBeCloseTo(base.cost/base.distance*.85);
 });
 it('retail research increases real sales income without consuming more stock',()=>{const run=(tech:boolean)=>{const s=Sim.newGame();const m=s.state.buildings.find(b=>b.kind==='market')!;m.builtBy='player';m.stock.processed_food=20;m.demand=0;if(tech){s.state.ventures.ranks.freight=8;s.state.cash=10000;buyResearch(s,'retail');}const before=s.state.today.byCategory.market_sales??0;tickProduction(s,1);return {income:(s.state.today.byCategory.market_sales??0)-before,stock:m.stock.processed_food};};const a=run(false),b=run(true);expect(b.income).toBeCloseTo(a.income*1.05);expect(b.stock).toBeCloseTo(a.stock);});
 it('advisor uses actual shortages and updates after resolution',()=>{const s=Sim.newGame();const m=s.state.buildings.find(b=>b.kind==='market')!;m.builtBy='player';m.stock.processed_food=0;expect(cityAdvice(s)).toBe('stock');m.stock.processed_food=20;expect(cityAdvice(s)).not.toBe('stock');});
 it('checks live neighborhood conditions again before paying, and all 24 stages terminate',()=>{
  const s=Sim.newGame();const template=s.state.buildings.find(b=>b.kind==='market')!;
  // Fixture shortcuts: completed homes with service assignments, not a construction simulation.
  for(let i=0;i<15;i++)s.state.buildings.push({...template,id:`lab-home-${i}`,kind:'house',builtBy:'player',residents:30,svc:{park:'park-test'}});
  s.ownedDepots()[0].airLink=true;
  for(const path of ['freight','neighborhood','aviation'] as const)for(let rank=0;rank<8;rank++){
   expect(startVenture(s,path,'standard')).toBe(true);
   const objectives=ventureObjectives(s,path,'standard');
   s.state.progress.totalDeliveries+=objectives.find(o=>o.id==='deliveries')!.target;
   s.state.progress.earlyDeliveries+=objectives.find(o=>o.id==='early')?.target??0;
   s.state.logistics!.completed+=objectives.find(o=>o.id==='flights')?.target??0;
   if(path==='neighborhood'&&rank===0){const homes=s.state.buildings.filter(b=>b.kind==='house');homes.forEach(h=>h.svc={});expect(claimVenture(s)).toBe(false);homes.forEach(h=>h.svc={park:'park-test'});}
   expect(claimVenture(s)).toBe(true);
  }
  expect(points(s.state.ventures)).toBe(48);expect(validVentures(s.state.ventures)).toBe(true);
  for(const path of ['freight','neighborhood','aviation'] as const)expect(startVenture(s,path,'standard')).toBe(false);
 });

});
