import * as THREE from 'three';
import { describe,it,expect } from 'vitest';
import { Sim, SAVE_VERSION } from '../src/sim/sim';
import { upgradeDepot,upgradeInfo } from '../src/sim/build';
import { tickDepotWorks,planDepotSupply,depotWorkManifest } from '../src/sim/depotWorks';
import { assignVehicle,canAssign } from '../src/sim/contracts';
import { serialize,deserialize,checksum } from '../src/sim/save';
import { moveInfo,demolishInfo } from '../src/sim/city';
import { OperationsScene } from '../src/render/OperationsScene';
function setup(){const sim=Sim.newGame();sim.state.cash=30000;sim.state.progress.level=4;return {sim,b:sim.ownedDepots()[0]};} // Fixture funds/level; freight still travels normally.
describe('depot construction',()=>{
 it('charges once, does not immediately grant capacity or consume reserved stock',()=>{const {sim,b}=setup();b.stock.materials=20;b.reserved.materials=10;const cash=sim.state.cash,cost=upgradeInfo(sim,b.id,'capacity').cost;expect(upgradeDepot(sim,b.id,'capacity').ok).toBe(true);expect(b.capacityLevel).toBe(0);expect(b.depotWorks?.delivered).toBe(10);expect(b.stock.materials).toBe(10);expect(upgradeDepot(sim,b.id,'dock').ok).toBe(false);expect(sim.state.cash).toBe(cash-cost);});
 it('uses on-site material and only completes once after work',()=>{const {sim,b}=setup();b.stock.materials=16;upgradeDepot(sim,b.id,'capacity');expect(b.stock.materials).toBe(0);expect(b.depotWorks?.phase).toBe('work');const cash=sim.state.cash;tickDepotWorks(sim,0);expect(b.depotWorks?.elapsed).toBe(0);tickDepotWorks(sim,34);expect(b.capacityLevel).toBe(0);tickDepotWorks(sim,1);expect(b.capacityLevel).toBe(1);tickDepotWorks(sim,100);expect(b.capacityLevel).toBe(1);expect(sim.state.cash).toBe(cash);});
 it('reserves external material once and blocks moving/demolition while building',()=>{const {sim,b}=setup();b.stock.materials=0;upgradeDepot(sim,b.id,'dock');const cs=sim.state.contracts.filter(c=>c.depotWorkSupply);expect(cs.length).toBeGreaterThan(0);const count=cs.length;for(let i=0;i<20;i++)planDepotSupply(sim,b);expect(sim.state.contracts.filter(c=>c.depotWorkSupply)).toHaveLength(count);b.builtBy='player';expect(moveInfo(sim,b).ok).toBe(false);expect(demolishInfo(sim,b).ok).toBe(false);});
 it('real vehicle delivers materials and finishes dock project without granting trade income',()=>{const {sim,b}=setup();b.stock.materials=0;upgradeDepot(sim,b.id,'dock');for(let i=0;i<9000&&b.depotWorks;i++){
   for(const c of sim.state.contracts.filter(c=>c.depotWorkSupply&&c.status==='accepted'&&!c.vehicleId)){const v=sim.state.vehicles.find(v=>canAssign(sim,c,v).ok);if(v)expect(assignVehicle(sim,c.id,v.id).ok).toBe(true);}
   sim.step();
  }expect(b.depotWorks).toBeUndefined();expect(b.dockLevel).toBe(1);const cs=sim.state.contracts.filter(c=>c.depotWorkSupply);expect(cs.reduce((n,c)=>n+c.delivered,0)).toBe(8);expect(cs.every(c=>c.payment===0&&c.status==='completed')).toBe(true);expect(b.stock.materials??0).toBe(0);
 });
 it('preserves project and reservations on load and excludes construction freight from storage',()=>{const {sim,b}=setup();b.stock.materials=0;upgradeDepot(sim,b.id,'capacity');const saved=deserialize(serialize(sim));expect(saved.ok).toBe(true);if(!saved.ok)return;const d=saved.sim.building(b.id)!;expect(d.depotWorks).toEqual(b.depotWorks);expect(d.incoming).toBe(b.incoming);expect(saved.sim.state.buildings.map(x=>x.reserved)).toEqual(sim.state.buildings.map(x=>x.reserved));});
 it('resumes work after load with no second fee',()=>{const {sim,b}=setup();b.stock.materials=16;upgradeDepot(sim,b.id,'capacity');tickDepotWorks(sim,20);const saved=deserialize(serialize(sim));expect(saved.ok).toBe(true);if(!saved.ok)return;const cash=saved.sim.state.cash;tickDepotWorks(saved.sim,15);expect(saved.sim.building(b.id)?.capacityLevel).toBe(1);expect(saved.sim.state.cash).toBe(cash);});
 it('migrates v9 without altering purchased tiers or cash',()=>{const {sim,b}=setup();b.capacityLevel=1;b.dockLevel=1;const e=JSON.parse(serialize(sim));e.version=e.state.version=9;e.checksum=checksum(JSON.stringify(e.state));const result=deserialize(JSON.stringify(e));expect(result.ok).toBe(true);if(result.ok){expect(result.sim.state.version).toBe(SAVE_VERSION);expect(result.sim.state.cash).toBe(sim.state.cash);expect(result.sim.building(b.id)?.capacityLevel).toBe(1);expect(result.sim.building(b.id)?.depotWorks).toBeUndefined();}});
 it('rejects corrupted paid construction rather than dropping it',()=>{const {sim,b}=setup();upgradeDepot(sim,b.id,'capacity');const e=JSON.parse(serialize(sim));e.state.buildings.find((x:{id:string})=>x.id===b.id).depotWorks.delivered=-1;e.checksum=checksum(JSON.stringify(e.state));expect(deserialize(JSON.stringify(e))).toEqual({ok:false,error:'corrupt'});});
 it('handles missing depot safely',()=>{const {sim}=setup();expect(upgradeInfo(sim,'missing','dock').ok).toBe(false);});
 it('does not put incoming cargo on shelves or show remote trucks at the dock',()=>{const {sim,b}=setup();b.stock={};b.incoming=50;sim.state.vehicles.forEach(v=>v.pos={x:0,y:0,heading:0});const scene=new OperationsScene();scene.update(sim,b,'warehouse',.1,true,false,844,390);const data=scene as unknown as {cargo:{visible:boolean}[];trucks:{visible:boolean}[]};expect(data.cargo.every(c=>!c.visible)).toBe(true);expect(data.trucks.every(c=>!c.visible)).toBe(true);scene.dispose();});
 it('warehouse touch picking identifies shelves and docks at both phone orientations',()=>{const {sim,b}=setup();const view=new OperationsScene();for(const [width,height] of [[844,390],[390,844]]){
   view.update(sim,b,'warehouse',1,false,true,width,height);view.camera.updateMatrixWorld();
   for(const [z,expected] of [[0,'stock'],[4,'docks'],[-4.5,'works']] as const){const screen=new THREE.Vector3(0,0,z).project(view.camera);expect(view.pickStation((screen.x+1)*width/2,(1-screen.y)*height/2,width,height)).toBe(expected);}
  }view.dispose();});
 it('warehouse workers freeze on pause and distant transit does not create fake work',()=>{const {sim,b}=setup();const view=new OperationsScene();const d=view as unknown as {people:THREE.Group[];fork:THREE.Group};
  b.stock.materials=16;upgradeDepot(sim,b.id,'capacity');view.update(sim,b,'warehouse',.5,true,false,844,390);const before=d.people.map(p=>p.position.toArray());view.update(sim,b,'warehouse',10,false,false,844,390);expect(d.people.map(p=>p.position.toArray())).toEqual(before);view.dispose();});

});

it('tracks a split construction delivery without mistaking reservations for loaded pallets',()=>{
 const {sim,b}=setup(); b.stock.materials=0; upgradeDepot(sim,b.id,'capacity');
 const initial=depotWorkManifest(sim,b);expect(initial.missing).toBe(0);
 const order=initial.rows[0]; expect(order.aboard).toBe(0);
 const v=sim.state.vehicles.find(v=>canAssign(sim,order.contract,v).ok)!;
 expect(assignVehicle(sim,order.contract.id,v.id).ok).toBe(true);
 let loaded=false,partial=false;
 for(let i=0;i<10000&&b.depotWorks?.phase==='materials';i++){
  const {rows,missing}=depotWorkManifest(sim,b);
  expect(b.depotWorks.delivered+missing+rows.reduce((n,r)=>n+r.remaining,0)).toBe(16);
  loaded ||= rows.some(r=>r.vehicle===v&&r.aboard>0&&r.aboard<r.remaining);
  partial ||= b.depotWorks.delivered>0;
  sim.step();
 }
 expect(loaded&&partial).toBe(true);expect(b.depotWorks?.phase).toBe('work');
 expect(depotWorkManifest(sim,b)).toEqual({rows:[],missing:0});
});
