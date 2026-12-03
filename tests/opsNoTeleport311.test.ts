// 3.11 depo içi (operasyon merkezi) ışınlanma yok: araç modelleri araca kalıcı bağlı, gelen araç sürerek girer,
// iş bitince forklift ve işçiler yerine yürüyerek/sürerek döner. Görsel sınama; simülasyonu değiştirmez.
import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {Sim} from '../src/sim/sim';
import {OperationsScene} from '../src/render/OperationsScene';
type V={fork:THREE.Group;trucks:THREE.Group[];people:THREE.Group[]};
const view=(s:OperationsScene)=>s as unknown as V;
function setup(){const sim=Sim.newGameClassic(),b=sim.ownedDepots()[0],v=sim.state.vehicles[0];
 for(const o of sim.state.vehicles.slice(1))o.pos={x:b.access.x+40,y:b.access.y+40,heading:0}; // fixture: diğer araçlar uzakta
 v.targetBuildingId=b.id;v.state='loading';v.actionTotal=20;v.actionTimer=16;v.actionAmount=16;v.pos={x:b.access.x+.5,y:b.access.y+.5,heading:0};b.dockUsers=[v.id];
 return {sim,b,v,scene:new OperationsScene('medium')};}
const run=(scene:OperationsScene,sim:Sim,b:ReturnType<Sim['ownedDepots']>[0],frames:number,cb?:()=>void)=>{let maxJump=0;
 const d=view(scene);for(let k=0;k<frames;k++){const before=[d.fork,...d.trucks,...d.people].map(o=>o.position.clone());const vis=d.trucks.map(t=>t.visible);
  scene.update(sim,b,'warehouse',1/30,true,false,844,390);cb?.();
  [d.fork,...d.trucks,...d.people].forEach((o,i)=>{const wasVisible=i===0||i>d.trucks.length?true:vis[i-1];if(wasVisible&&o.visible)maxJump=Math.max(maxJump,o.position.distanceTo(before[i]));});}
 return maxJump;};
describe('3.11 depo içi ışınlanma yok',()=>{
 it('iş bitince forklift boşta noktasına sürerek döner, sıçramaz',()=>{const {sim,b,v,scene}=setup();run(scene,sim,b,30);
  v.state='idle';b.dockUsers=[];const j=run(scene,sim,b,120);expect(j).toBeLessThan(.2);
  expect(view(scene).fork.position.x).toBeCloseTo(-1.9,1);scene.dispose();});
 it('yeni araç gelince mevcut araç modeli yer değiştirmez; yeni araç dışarıdan girer',()=>{const {sim,b,v,scene}=setup();run(scene,sim,b,60);
  const d=view(scene),first=d.trucks.find(t=>t.userData.vehicleId===v.id)!;const p=first.position.clone();
  const w=sim.state.vehicles[1];w.homeDepotId=b.id;w.state='idle';w.pos={x:b.access.x+.5,y:b.access.y+.5,heading:0};
  scene.update(sim,b,'warehouse',1/30,true,false,844,390);
  expect(d.trucks.find(t=>t.userData.vehicleId===v.id)).toBe(first);expect(first.position.distanceTo(p)).toBeLessThan(.2);
  const second=d.trucks.find(t=>t.userData.vehicleId===w.id)!;expect(second.position.z).toBeGreaterThan(9);
  expect(run(scene,sim,b,90)).toBeLessThan(.2);expect(second.position.z).toBeLessThan(8);scene.dispose();});
 it('sahne ilk açılınca araçlar doğrudan yerinde (girişten sürmez)',()=>{const {sim,b,v,scene}=setup();scene.update(sim,b,'warehouse',1/30,true,false,844,390);
  const g=view(scene).trucks.find(t=>t.userData.vehicleId===v.id)!;expect(g.position.z).toBeLessThan(5);scene.dispose();});
 it('ayrılan araç bir anda kaybolmaz, dışarı sürer',()=>{const {sim,b,v,scene}=setup();run(scene,sim,b,60);
  const g=view(scene).trucks.find(t=>t.userData.vehicleId===v.id)!;v.state='to_delivery';v.targetBuildingId='x';v.homeDepotId='x';b.dockUsers=[];
  scene.update(sim,b,'warehouse',1/30,true,false,844,390);expect(g.visible).toBe(true);
  run(scene,sim,b,240);expect(g.visible).toBe(false);scene.dispose();});
 it('iş başlayınca/bitince işçiler yürüyerek yer değiştirir',()=>{const {sim,b,v,scene}=setup();v.state='idle';b.dockUsers=[];run(scene,sim,b,20);
  v.state='loading';b.dockUsers=[v.id];expect(run(scene,sim,b,60)).toBeLessThan(.2);scene.dispose();});
});
