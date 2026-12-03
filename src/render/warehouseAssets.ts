import { productTint } from './warehouseStock';
import type { ProductId } from '../config/balance';
import { importedForklift } from './importedForklift';
import { mergeStatic } from './worldRenderer';
import * as THREE from 'three';
import { box, cyl, mat } from './models';
import { softPart, vehiclePaint } from './vehicleDetail';
/** Imported model follows real dock work. 2.8: carriage+forks and both wheel pairs are separated from the source mesh. */
export function warehouseForklift(){
 const root=new THREE.Group(),carriage=new THREE.Group(),load=new THREE.Group();
 const imported=importedForklift();root.add(imported.mesh);carriage.add(imported.carriage);
 for(const w of imported.wheels)root.add(w.mesh);
 root.name='forklift-detail';carriage.name='fork-carriage';load.name='fork-load';
 // Add a seated operator; the supplied model has an empty seat.
 root.add(softPart(0x237f83,.15,.20,.12,0,.43,.07,.035));
 const head=new THREE.Mesh(new THREE.SphereGeometry(.066,10,8),vehiclePaint(0xc69d78,0,.8));head.position.set(0,.70,.04);root.add(head);
 for(const x of [-.055,.055]){root.add(softPart(0x32434e,.045,.045,.18,x,.39,-.045,.018));root.add(softPart(0x32434e,.045,.13,.045,x,.27,-.11,.015));}
 for(let slat=0;slat<5;slat++)load.add(box(0xa18154,.068,.025,.36,-.16+slat*.08,.09,-.50));
 for(const x of [-.14,.14])load.add(box(0x806644,.045,.05,.31,x,.04,-.50));
 const cartons=new THREE.Group();cartons.position.y=.115;
 for(const x of [-.09,.09]){cartons.add(softPart(0xc3a980,.17,.23,.28,x,0,-.50,.012));cartons.add(box(0xe5d7b6,.025,.008,.28,x,.23,-.50));}
 const marker=box(0xffffff,.20,.075,.014,0,.09,-.648);cartons.add(marker);
 const mergedLoad=mergeStatic(load);
 load.clear();load.add(mergedLoad);
 const setCargo=(product:ProductId,units:number)=>{
   marker.material=mat(productTint(product));
   cartons.scale.y=.45+.55*Math.min(1,units/12);
 };
 load.add(cartons);carriage.add(load);root.add(carriage);load.visible=false;
 return {root,carriage,load,setCargo,wheels:imported.wheels,liftEnabled:true,disposeMaterials:imported.disposeMaterials};
}
/** Small deterministic tiled concrete texture; generated data, no download or canvas dependency. */
export function warehouseConcrete(){
 const size=64,data=new Uint8Array(size*size*4);let seed=417;
 for(let i=0;i<size*size;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=194+(seed%13);data[i*4]=v;data[i*4+1]=v+3;data[i*4+2]=v+4;data[i*4+3]=255;}
 const texture=new THREE.DataTexture(data,size,size);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(12,10);texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
 const material=new THREE.MeshStandardMaterial({map:texture,color:0xc1cbca,roughness:.72,metalness:.08});
 return {texture,material};
}
export function warehouseDetails(){
 const g=new THREE.Group();
 // Cladding ribs and structural columns, with roof omitted for a playable cutaway.
 for(let i=0;i<45;i++)g.add(box(0xc4d0d1,.022,2.75,.035,-4.85+i*.22,0,-4.70));
 for(const x of [-4.85,-2.5,0,2.5,4.85]){g.add(box(0x41535d,.10,3.15,.13,x,0,-4.62));g.add(box(0x41535d,.17,.1,7.5,x,3.02,-.95));}
 for(const z of [-3.5,-1,.9]){
  g.add(box(0x51616a,9.6,.09,.09,0,2.98,z));
  for(const x of [-2.2,2.2]){g.add(box(0x64747c,.018,.22,.018,x,2.75,z));g.add(box(0xcbd8d7,1.6,.05,.12,x,2.70,z));const led=box(0xf4efdb,1.53,.012,.105,x,2.69,z);(led as THREE.Mesh).material=mat(0xf4efdb,{emissive:0x8e886e});g.add(led);}
 }
 // Floor joints, separate pedestrian lane and a marked cross aisle.
 for(let x=-4;x<=4;x+=2)g.add(box(0xb5c0c1,.012,.006,7.65,x,.064,-.9));
 for(let z=-4;z<=2;z+=2)g.add(box(0xb5c0c1,9.7,.006,.012,0,.064,z));
 for(const x of [-4.48,4.48]){g.add(box(0x678f88,.55,.008,7.35,x,.067,-.85));for(const dx of [-.29,.29])g.add(box(0xe5dfb9,.025,.011,7.35,x+dx,.071,-.85));}
 for(let i=0;i<12;i++)g.add(box(0xe0d9b6,.33,.012,.07,-2.9+i*.5,.073,2.35));
 // Rack foot protectors, cross braces, pallet rack load beams and small bay labels.
 for(let row=0;row<3;row++)for(let bay=0;bay<4;bay++){
  const x=-3.4+row*2.9,z=-3.8+bay*1.15;
  for(const sx of [-.45,.45]){g.add(softPart(0xb9a369,.11,.24,.12,x+sx,.06,z+.44,.012));const brace=box(0x647682,.025,1.9,.025,x+sx,.13,z);brace.rotation.x=.40;g.add(brace);}
  for(let tier=0;tier<3;tier++)for(const sign of [-1,1])g.add(box(0x657b86,.96,.08,.04,x,.17+tier*.64,z+sign*.46));
 }
 // Dock rubber buffers, bollards and guide markings outside.
 for(const x of [-3.3,0,3.3]){
  for(const s of [-1,1]){g.add(softPart(0x25333c,.11,.38,.15,x+s*.58,.05,3.02,.025));g.add(cyl(0xc6af63,.055,.48,x+s*.86,0,2.95));}
  for(let z=4;z<6;z+=.45)for(const s of [-1,1])g.add(box(0xe4dcc0,.035,.009,.26,x+s*.75,.012,z));
 }
 // Packing workbench, scale, computer, packing rolls and bin, kept out of forklift cross aisle.
 g.add(box(0x546c78,1.05,.07,.58,4.08,.70,.68));
 for(const x of [3.65,4.5])g.add(box(0x435965,.05,.7,.05,x,0,.68));
 g.add(softPart(0x9babb0,.35,.04,.3,4.04,.77,.68,.015));g.add(box(0x324d5b,.27,.20,.035,4.4,.78,.75));
 g.add(box(0x83bdc2,.23,.15,.015,4.4,.81,.725));g.add(cyl(0xc1ab7c,.045,.1,3.72,.78,.68));
 g.add(softPart(0x375f66,.3,.4,.3,4.4,.05,-.1,.04));
 return g;
}
