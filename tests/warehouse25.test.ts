import * as THREE from 'three';
import {describe,it,expect} from 'vitest';
import {Sim} from '../src/sim/sim';
import {OperationsScene} from '../src/render/OperationsScene';
import {warehouseForkPose} from '../src/render/warehouseMotion';
import {warehouseForklift} from '../src/render/warehouseAssets';
function setup(){const sim=Sim.newGame(),b=sim.ownedDepots()[0],v=sim.state.vehicles[0];
 // Fixture only: put one existing truck at a real dock; scene is a read-only projection of this state.
 v.targetBuildingId=b.id;v.state='loading';v.actionTotal=20;v.actionTimer=16;v.actionAmount=16;v.pos={x:b.access.x+.5,y:b.access.y+.5,heading:0};b.dockUsers=[v.id];
 return {sim,b,v,scene:new OperationsScene('low')};}
const view=(s:OperationsScene)=>s as unknown as {fork:THREE.Group;forklift:{carriage:THREE.Group;load:THREE.Group};trucks:THREE.Group[];cargo:THREE.Mesh[];people:THREE.Group[]};
describe('warehouse visual operations',()=>{
 it('loaded outbound, empty return and vertical lift are separate phases',()=>{const pick=warehouseForkPose(.12,'loading',0,1),carry=warehouseForkPose(.35,'loading',0,1),back=warehouseForkPose(.8,'loading',0,1);expect(pick.loaded).toBe(true);expect(pick.lift).toBeGreaterThan(0);expect(carry.loaded).toBe(true);expect(carry.moving).toBe(true);expect(back.loaded).toBe(false);expect(back.lift).toBe(0);expect(pick.z).toBe(-2.65);expect(warehouseForkPose(0,'unloading',0,1).z).toBe(2.85);});
 it('forklift body travels in aisles and front cross aisle, never through rack centers',()=>{for(const dock of [-3.3,0,3.3])for(const phase of ['loading','unloading'] as const)for(let i=0;i<=300;i++){
  const p=warehouseForkPose(i/300,phase,dock,24);expect(Number.isFinite(p.yaw)).toBe(true);
  for(let row=0;row<3;row++)for(let bay=0;bay<4;bay++){const x=-3.4+row*2.9,z=-3.8+bay*1.15;expect(Math.abs(p.x-x)<.72&&Math.abs(p.z-z)<.72).toBe(false);}
 }});
 it('scene does not change simulation inventory and responds to real action progress',()=>{const {sim,b,v,scene}=setup(),snapshot=JSON.stringify(sim.state);scene.update(sim,b,'warehouse',1,true,false,844,390);const a=view(scene).fork.position.clone();expect(JSON.stringify(sim.state)).toBe(snapshot);v.actionTimer=10;scene.update(sim,b,'warehouse',1,true,false,844,390);expect(view(scene).fork.position.equals(a)).toBe(false);scene.dispose();});
 it('pause freezes fork, workers and truck approach; reduced motion fixes choreography',()=>{const {sim,b,v,scene}=setup();scene.update(sim,b,'warehouse',1,true,false,844,390);const d=view(scene),positions=[d.fork,...d.people,...d.trucks].map(o=>o.position.toArray());scene.update(sim,b,'warehouse',10,false,false,844,390);expect([d.fork,...d.people,...d.trucks].map(o=>o.position.toArray())).toEqual(positions);scene.update(sim,b,'warehouse',1,true,true,844,390);const fixed=d.fork.position.clone();v.actionTimer=2;scene.update(sim,b,'warehouse',1,true,true,844,390);expect(d.fork.position.equals(fixed)).toBe(true);scene.dispose();});
 it('shows actual vehicle class and clears the forklift load when the dock job ends',()=>{const {sim,b,v,scene}=setup();v.type='truck';scene.update(sim,b,'warehouse',1,true,false,844,390);expect(view(scene).trucks[0].children.filter(o=>o.visible).map(o=>o.name)).toEqual(['truck']);v.state='idle';scene.update(sim,b,'warehouse',1,true,false,844,390);expect(view(scene).forklift.load.visible).toBe(false);scene.dispose();});
 it('does not animate a remote or queued vehicle as a dock worker',()=>{const {sim,b,v,scene}=setup();v.waitingForDock=true;scene.update(sim,b,'warehouse',1,true,false,844,390);expect(view(scene).forklift.load.visible).toBe(false);v.waitingForDock=false;v.targetBuildingId='other';scene.update(sim,b,'warehouse',1,true,false,844,390);expect(view(scene).forklift.load.visible).toBe(false);scene.dispose();});
 it('short real dock jobs show one readable pallet trip (≥6 s per trip)',()=>{
  const trips=(d:number)=>{let n=0,prev=true;for(let i=0;i<=600;i++){const l=warehouseForkPose(i/600,'loading',0,24,d).loaded;if(l&&!prev)n++;prev=l;}return n;};
  expect(trips(5.5)).toBe(1);expect(trips(13)).toBe(2);expect(trips(40)).toBe(3);expect(trips(Infinity)).toBe(3);
 });
 it('dock door rolls up only while a truck works at that dock, freezes on pause, snaps with reduced motion',()=>{
  const {sim,b,v,scene}=setup();const doors=(scene as unknown as {doors:{panel:THREE.Group;open:number}[]}).doors;expect(doors).toHaveLength(3);
  scene.update(sim,b,'warehouse',.6,true,false,844,390);expect(doors[0].open).toBeGreaterThan(.4);expect(doors[0].open).toBeLessThan(1);expect(doors[1].open).toBe(0);
  const mid=doors[0].open;scene.update(sim,b,'warehouse',5,false,false,844,390);expect(doors[0].open).toBe(mid);
  scene.update(sim,b,'warehouse',2,true,false,844,390);expect(doors[0].open).toBe(1);expect(doors[0].panel.scale.y).toBeLessThan(.1);
  v.state='idle';scene.update(sim,b,'warehouse',.6,true,false,844,390);expect(doors[0].open).toBeLessThan(1);expect(doors[0].open).toBeGreaterThan(0);
  scene.update(sim,b,'warehouse',.1,true,true,844,390);expect(doors[0].open).toBe(0);expect(doors[0].panel.scale.y).toBe(1);scene.dispose();
 });
 it('batches forklift detail and keeps finite geometry',()=>{const f=warehouseForklift();let meshes=0;f.root.traverse(o=>{if(o instanceof THREE.Mesh){meshes++;expect(Array.from(o.geometry.attributes.position.array).every(Number.isFinite)).toBe(true);}});expect(meshes).toBeLessThan(30);});
 it('empty storage hides shelf boxes and all quality profiles bound worker/truck counts',()=>{for(const quality of ['low','medium','high'] as const){const {sim,b}=setup();b.stock={};const scene=new OperationsScene(quality);scene.update(sim,b,'warehouse',0,false,false,844,390);const d=view(scene);expect(d.cargo.some(c=>c.visible)).toBe(false);expect(d.people.length).toBeLessThanOrEqual(3);expect(d.trucks.length).toBeLessThanOrEqual(3);scene.dispose();}});
});

describe('2.9 forklift and workers sit on the warehouse floor (not sunk, not floating)', () => {
 const minY = (o: THREE.Object3D) => { o.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(o, true).min.y; };
 it('floor top is read from the real floor geometry', () => {
  const scene = new OperationsScene('low');
  expect(scene.floorTop).toBeCloseTo(0.06, 6); // beton zemin kutusu 0..0,06
  expect(scene.apronTop).toBeCloseTo(-0.02, 6);
  scene.dispose();
 });
 for (const quality of ['low', 'medium', 'high'] as const) for (const cap of [0, 1, 2]) it(`tyres touch the floor while moving, turning, lifting and carrying (${quality}, depo seviyesi ${cap})`, () => {
  const { sim, b, v } = setup(); b.capacityLevel = cap;
  const scene = new OperationsScene(quality);
  const f = (scene as unknown as { forklift: ReturnType<typeof warehouseForklift>; fork: THREE.Group }).forklift;
  const fork = (scene as unknown as { fork: THREE.Group }).fork;
  const seen = new Set<number>();
  for (let k = 0; k <= 40; k++) {
   v.actionTimer = 20 * (1 - k / 40);
   scene.update(sim, b, 'warehouse', 0.1, true, false, 844, 390);
   seen.add(Math.round(fork.rotation.y * 100));
   const wheelsMin = Math.min(...f.wheels.map((w) => minY(w.mesh)));
   // lastik zemine değer: en fazla 1 mm gömülme, en fazla 2 cm havada (dönen lastiğin basık tabanı dahil, bkz. forklift testi)
   expect(wheelsMin).toBeGreaterThan(scene.floorTop - 0.001);
   expect(wheelsMin).toBeLessThan(scene.floorTop + 0.02);
   // gövde hiçbir pozda zeminin altına inmez
   expect(minY(f.root.getObjectByName('tripo-electric-forklift')!)).toBeGreaterThan(scene.floorTop - 0.001);
  }
  expect(seen.size).toBeGreaterThan(2); // farklı yönlerde (dönüş) denetlendi
  scene.dispose();
 });
 it('workers stand on the floor; a fresh scene (reloaded save) behaves the same', () => {
  for (let run = 0; run < 2; run++) {
   const { sim, b } = setup(); const scene = new OperationsScene('high');
   scene.update(sim, b, 'warehouse', 0.5, true, false, 844, 390);
   for (const p of (scene as unknown as { people: THREE.Group[] }).people) {
    expect(minY(p)).toBeGreaterThan(scene.floorTop - 0.001);
    expect(minY(p)).toBeLessThan(scene.floorTop + 0.03);
   }
   scene.dispose();
  }
 });
});
