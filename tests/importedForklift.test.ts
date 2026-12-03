import {describe,it,expect} from 'vitest';
import * as THREE from 'three';
import {importedForklift,forkliftSurface,forkliftPart} from '../src/render/importedForklift';
import data from '../src/assets/forklift.json';
import {warehouseForklift} from '../src/render/warehouseAssets';
import {OperationsScene} from '../src/render/OperationsScene';
import {Sim} from '../src/sim/sim';

const tris=(m:THREE.Mesh)=>m.geometry.index!.count/3;
const worldBox=(o:THREE.Object3D)=>{o.updateWorldMatrix(true,true);return new THREE.Box3().setFromObject(o,true);};
const disposeAll=(o:THREE.Object3D)=>o.traverse(x=>{if(x instanceof THREE.Mesh)x.geometry.dispose();});

describe('Tripo forklift integration',()=>{
 it('keeps the imported topology inside the mobile budget with valid normals and indices',()=>{
  const f=importedForklift();
  const parts=[f.mesh,f.carriage,...f.wheels.map(w=>w.mesh)];
  // 2.8: parçalara ayrıldı; toplam üçgen sayısı kaynak türevle aynı, hiçbir üçgen kaybolmadı/çoğalmadı
  expect(parts.reduce((s,m)=>s+tris(m),0)).toBe(data.triangles);expect(data.triangles).toBeLessThan(18000);expect(data.sourceTriangles).toBe(1858891);
  for(const m of parts){
   const g=m.geometry;expect(tris(m)).toBeGreaterThan(100);
   expect(Math.max(...Array.from(g.index!.array))).toBeLessThan(g.attributes.position.count);
   expect(Array.from(g.attributes.normal.array).every(Number.isFinite)).toBe(true);
   expect(g.groups.reduce((s,v)=>s+v.count,0)).toBe(g.index!.count);
  }
  const root=new THREE.Group();parts.forEach(p=>root.add(p));
  const box=worldBox(root),size=box.getSize(new THREE.Vector3());
  expect(size.x).toBeLessThan(.5);expect(size.z).toBeLessThan(1.2);expect(size.y).toBeGreaterThan(.85);expect(box.min.y).toBeGreaterThanOrEqual(0);expect(box.min.y).toBeCloseTo(f.groundLift,6);expect(f.groundLift).toBeLessThan(.01); // 2.9: dönen tekerin en alt noktası için ≤1 cm kaldırma
  expect(box.min.z).toBeLessThan(-.7); // forks face the cargo, local -Z
  disposeAll(root);f.disposeMaterials();
 });
 it('uses colored body, dark tires and metallic forks rather than an all-white material',()=>{
  expect(forkliftSurface(.22,.22,0)).toBe(0);expect(forkliftSurface(-.012,.20,.17)).toBe(1);expect(forkliftSurface(-.3,.06,.1)).toBe(2);
  const f=importedForklift();expect(new Set(f.mesh.material.map(m=>m.color.getHex())).size).toBe(3);
  expect(f.wheels[0].mesh.material).toBe(f.mesh.material); // ortak malzeme: ek çizim maliyeti yalnız ağ sayısı kadar
  disposeAll(f.mesh);disposeAll(f.carriage);f.wheels.forEach(w=>disposeAll(w.mesh));f.disposeMaterials();
 });
 it('separates fork blades, carriage and both wheel pairs from the body, keeping mast rails on the body',()=>{
  expect(forkliftPart(-.40,.015,.09)).toBe('carriage');   // çatal ucu
  expect(forkliftPart(-.12,.25,0)).toBe('carriage');      // taşıyıcı plaka
  expect(forkliftPart(-.09,.60,.08)).toBe('body');        // direk rayı (üst)
  expect(forkliftPart(-.09,.15,.08)).toBe('body');        // direk rayı (alt) taşıyıcıyla kalkmaz
  expect(forkliftPart(-.012,.112,.17)).toBe('wheelFront');
  expect(forkliftPart(.365,.077,-.16)).toBe('wheelRear');
  expect(forkliftPart(.2,.3,0)).toBe('body');
  // gövdede çatal ucu bölgesinde (öne en uzak) üçgen kalmadı
  const f=importedForklift();const body=worldBox(f.mesh),carriage=worldBox(f.carriage);
  expect(carriage.min.z).toBeLessThan(body.min.z-.3);
  disposeAll(f.mesh);disposeAll(f.carriage);f.wheels.forEach(w=>disposeAll(w.mesh));f.disposeMaterials();
 });
 it('2.9: a full wheel turn never pushes any tyre point below the ground plane (y=0)',()=>{
  const f=importedForklift();
  for(const w of f.wheels)for(let a=0;a<Math.PI*2;a+=Math.PI/24){w.mesh.rotation.x=a;expect(worldBox(w.mesh).min.y).toBeGreaterThanOrEqual(-1e-6);}
  disposeAll(f.mesh);disposeAll(f.carriage);f.wheels.forEach(w=>disposeAll(w.mesh));f.disposeMaterials();
 });
 it('wheels are centered on their own axle so rotation does not wobble them off the ground',()=>{
  const f=importedForklift();
  for(const w of f.wheels){
   const b=w.mesh.geometry.boundingBox!,c=b.getCenter(new THREE.Vector3()),s=b.getSize(new THREE.Vector3());
   // yerel Y/Z (dönme düzlemi) merkezi pivot yakınında; çap yarıçapın iki katına yakın
   expect(Math.abs(c.y)).toBeLessThan(w.radius*.12);expect(Math.abs(c.z)).toBeLessThan(w.radius*.12);
   expect(s.y/(2*w.radius)).toBeGreaterThan(.9);expect(s.y/(2*w.radius)).toBeLessThan(1.12);
   const before=worldBox(w.mesh).min.y;w.mesh.rotation.x=1.3;const after=worldBox(w.mesh).min.y;
   // kaynak lastiğin zemine değen alt yüzü hafif basık: dönüşte en alt nokta yarıçapın %15'inden az oynar (bilinen sınır)
   expect(Math.abs(after-before)).toBeLessThan(w.radius*.15);
  }
  disposeAll(f.mesh);disposeAll(f.carriage);f.wheels.forEach(w=>disposeAll(w.mesh));f.disposeMaterials();
 });
 it('lifting the carriage raises forks and pallet together while the mast stays',()=>{
  const f=warehouseForklift();expect(f.liftEnabled).toBe(true);expect(f.load.parent).toBe(f.carriage);expect(f.load.visible).toBe(false);
  const fork=f.carriage.getObjectByName('forklift-carriage')!;const mast=f.root.getObjectByName('tripo-electric-forklift')!;
  const fy0=worldBox(fork).min.y,my0=worldBox(mast).max.y;
  f.carriage.position.y=.16;
  expect(worldBox(fork).min.y-fy0).toBeCloseTo(.16,5);expect(worldBox(mast).max.y).toBeCloseTo(my0,6);
  // taşıyıcı üstü, direğin üstünü aşmaz (kaldırma direk içinde kalır)
  expect(worldBox(fork).max.y).toBeLessThan(my0);
  disposeAll(f.root);f.disposeMaterials();
 });
 it('wheels turn with real travel in the warehouse scene and stop when paused',()=>{
  const sim=Sim.newGame(),b=sim.ownedDepots()[0],v=sim.state.vehicles[0];
  // Fixture: mevcut bir aracı gerçek rampaya koy (sahne bu durumun salt-okunur yansımasıdır)
  v.targetBuildingId=b.id;v.state='loading';v.actionTotal=20;v.actionTimer=16;v.actionAmount=16;v.pos={x:b.access.x+.5,y:b.access.y+.5,heading:0};b.dockUsers=[v.id];
  const scene=new OperationsScene('low');const f=(scene as unknown as {forklift:ReturnType<typeof warehouseForklift>}).forklift;
  scene.update(sim,b,'warehouse',.1,true,false,844,390);
  const r0=f.wheels.map(w=>w.mesh.rotation.x);
  v.actionTimer=13;scene.update(sim,b,'warehouse',.1,true,false,844,390);
  const r1=f.wheels.map(w=>w.mesh.rotation.x);
  expect(r1.some((r,i)=>Math.abs(r-r0[i])>.05)).toBe(true);
  // küçük teker daha çok döner (aynı yol, daha küçük yarıçap)
  expect(Math.abs(r1[1]-r0[1])).toBeGreaterThan(Math.abs(r1[0]-r0[0]));
  scene.update(sim,b,'warehouse',5,false,false,844,390);
  expect(f.wheels.map(w=>w.mesh.rotation.x)).toEqual(r1);
  scene.dispose();
 });
});
