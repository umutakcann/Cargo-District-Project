import {describe,it,expect} from 'vitest';
import * as THREE from 'three';
import {detailedVehicle,parkedCar} from '../src/render/vehicleDetail';
import {buildVehicle} from '../src/render/models';
const style={body:0xe7e7dd,cab:0x287581,accent:0x339ca3,trim:0x35414b,pattern:'stripe' as const};
describe('detailed vehicle models',()=>{
 for(const type of ['van','medium','truck'] as const)it(`${type}: bounded geometry, hidden cargo plate, distinct silhouette`,()=>{
  const {group,cargoPlate}=buildVehicle(type,style,null);expect(cargoPlate.visible).toBe(false);
  group.updateMatrixWorld(true);let tris=0,meshes=0;
  group.traverse(o=>{if(o instanceof THREE.Mesh){meshes++;const p=o.geometry.getAttribute('position');expect(Array.from(p.array).every(Number.isFinite)).toBe(true);tris+=(o.geometry.index?.count??p.count)/3;}});
  const size=new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());expect(size.x).toBeLessThan(1.5);expect(size.z).toBeLessThan(.4);expect(size.y).toBeLessThan(.6);expect(tris).toBeLessThan(9000);expect(meshes).toBeLessThan(20);
 });
 it('paid modern styling remains visually distinct and preserves cargo interface',()=>{const normal=detailedVehicle('medium',style,null),modern=detailedVehicle('medium',{...style,model:'modern'},null);const a=new THREE.Box3().setFromObject(normal.group),b=new THREE.Box3().setFromObject(modern.group);expect(b.max.y).toBeGreaterThan(a.max.y);expect(modern.cargoPlate.material).toBeInstanceOf(THREE.MeshStandardMaterial);});
 it('parked cars have finite wheels and smooth surface geometry',()=>{const car=parkedCar(0x987655);car.updateMatrixWorld(true);car.traverse(o=>expect(o.matrixWorld.elements.every(Number.isFinite)).toBe(true));
  // 2.9: kutu yerine kullanıcının araç modeli (uzak LOD); tekerler zeminde, ön +X, boy ≈ 0.34 oyun birimi
  const meshes:THREE.Mesh[]=[];car.traverse(o=>{if(o instanceof THREE.Mesh)meshes.push(o);});expect(meshes.length).toBe(1);expect(car.name).toMatch(/^parked-(sedan|suv|hatchback|classic|minivan|muscle|pickup|sport|police)$/);
  const b=new THREE.Box3().setFromObject(car);expect(Math.abs(b.min.y)).toBeLessThan(0.005);expect(b.max.x-b.min.x).toBeGreaterThan(0.25);expect(b.max.x-b.min.x).toBeLessThan(0.36);});
});
