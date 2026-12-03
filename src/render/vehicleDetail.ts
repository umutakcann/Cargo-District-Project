import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { VehicleTypeId } from '../config/balance';
import type { VehicleStyle } from './models';
import { CAR_LENGTH_RATIO, CAR_MODELS, carGeometry, carMaterial } from './importedCars';

const paints=new Map<string,THREE.MeshStandardMaterial>();
export function vehiclePaint(color:number,metal=.15,rough=.4){const k=`${color}-${metal}-${rough}`;let m=paints.get(k);if(!m){m=new THREE.MeshStandardMaterial({color,metalness:metal,roughness:rough});paints.set(k,m);}return m;}
export function softPart(color:number,w:number,h:number,d:number,x:number,y:number,z:number,r=.02){
 const m=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,1,Math.min(r,w/3,h/3,d/3)),vehiclePaint(color));m.position.set(x,y+h/2,z);m.castShadow=true;return m;
}
function axle(g:THREE.Group,x:number,halfW:number,r:number){
 for(const side of [-1,1]){
  const tire=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.045,16),vehiclePaint(0x222a30,0,.85));tire.rotation.x=Math.PI/2;tire.position.set(x,r,side*halfW);g.add(tire);
  const rim=new THREE.Mesh(new THREE.CylinderGeometry(r*.55,r*.55,.047,12),vehiclePaint(0xabb6bd,.7,.3));rim.rotation.x=Math.PI/2;rim.position.copy(tire.position);g.add(rim);
 }
}
/** Rounded, bevelled side profile with a sloping windscreen; front is +X. */
function cabin(color:number,x:number,w:number,h:number,d:number,y:number){
 const shape=new THREE.Shape();shape.moveTo(-w/2,0);shape.lineTo(w/2,0);shape.lineTo(w/2,h*.45);shape.lineTo(w*.2,h);shape.lineTo(-w*.43,h);shape.closePath();
 const geo=new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.008,bevelThickness:.008,curveSegments:1});geo.translate(x,y,-d/2);geo.computeVertexNormals();return new THREE.Mesh(geo,vehiclePaint(color));
}
/** Merge repeated material pieces: fine detail does not cost one draw call per part. */
function batch(g:THREE.Group){
 g.updateMatrixWorld(true);const buckets=new Map<THREE.Material,THREE.BufferGeometry[]>();
 g.traverse(o=>{if(!(o instanceof THREE.Mesh)||Array.isArray(o.material))return;const geo=o.geometry.clone().applyMatrix4(o.matrixWorld);const list=buckets.get(o.material)??[];list.push(geo.index?geo.toNonIndexed():geo);buckets.set(o.material,list);});
 const out=new THREE.Group();for(const [material,geos]of buckets){const geo=mergeGeometries(geos,false);if(geo){const m=new THREE.Mesh(geo,material);m.castShadow=true;m.receiveShadow=true;out.add(m);}geos.forEach(x=>x.dispose());}
 g.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});return out;
}
export function detailedVehicle(type:VehicleTypeId,st:VehicleStyle,logo:THREE.Texture|null){
 const g=new THREE.Group(),van=type==='van',heavy=type==='truck';
 const width=van?.255:.30,cabX=van?.20:heavy?.47:.29;
 const boxX=van?-.075:heavy?-.23:-.13,boxLength=van?.40:heavy?.76:.48,boxH=van?.23:heavy?.34:.31;
 g.add(softPart(0x303b44,heavy?1.12:van?.66:.78,.035,width*.8,heavy?.01:0,.075,0,.008));
 g.add(softPart(st.body,boxLength,boxH,width,boxX,.125,0,van?.035:.012));
 g.add(cabin(st.cab,cabX,van?.25:.25,van?.21:st.model==='modern'?.30:.26,width*.93,.105));
 // Sloping windshield, side windows and metal door handles.
 const glass=0x294e60;const wind=softPart(glass,.012,.105,width*.75,cabX+.087,.215,0,.004);wind.rotation.z=.43;g.add(wind);
 for(const side of [-1,1]){
  g.add(softPart(glass,.12,.10,.009,cabX-.015,.225,side*width*.474,.008));
  g.add(softPart(0xc8d3d7,.043,.012,.012,cabX-.045,.19,side*width*.495,.003));
  g.add(softPart(st.trim,.016,.04,.055,cabX+.085,.24,side*(width*.5+.012),.004));
  g.add(softPart(st.accent,boxLength*.92,st.pattern==='band'?.08:.025,.006,boxX,.19,side*(width/2+.003),.002));
  if(st.pattern==='split')g.add(softPart(st.accent,boxLength*.88,.012,.006,boxX,.245,side*(width/2+.003),.002));
  g.add(softPart(0xf7f0d9,.016,.027,.057,cabX+.13,.14,side*width*.31,.003));
  g.add(softPart(0xb44242,.012,.04,.033,boxX-boxLength/2-.005,.14,side*width*.35,.003));
 }
 g.add(softPart(0x243038,.013,.035,width*.50,cabX+.132,.178,0,.003));
 g.add(softPart(0xa6b5bc,.022,.027,width*.88,cabX+.13,.105,0,.005));
 // Rear loading door seam and latch hardware.
 for(const side of [-1,1])g.add(softPart(0xa6b5bc,.008,boxH*.72,.008,boxX-boxLength/2-.008,.15,side*.035,.002));
 const axles=van?[-.18,.22]:heavy?[-.51,-.39,.22,.49]:[-.27,.29];axles.forEach(x=>axle(g,x,width/2,.065));
 if(!van)g.add(softPart(st.cab,.16,.05,width*.8,cabX-.04,.105+(st.model==='modern'?.30:.26),0,.018));
 if(heavy){g.add(softPart(0x91a3ac,.12,.07,.23,.12,.095,0,.018));g.add(softPart(st.trim,.45,.045,.26,-.13,.085,0,.01));}
 if(st.pattern==='chevron'){for(const side of [-1,1]){const marker=softPart(st.accent,.008,boxH*.5,.025,boxX-boxLength/2-.015,.17,side*.07,.002);marker.rotation.x=side*.4;g.add(marker);}}
 const group=batch(g);group.name=`detailed-${type}`;
 if(logo){for(const side of [-1,1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(.13,.13),new THREE.MeshBasicMaterial({map:logo,transparent:true,depthWrite:false}));m.position.set(boxX,.29,side*(width/2+.009));if(side<0)m.rotation.y=Math.PI;group.add(m);}}
 const cargoPlate=new THREE.Mesh(new THREE.BoxGeometry(boxLength*.8,.009,width*.7),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.7}));cargoPlate.position.set(boxX,.125+boxH+.008,0);cargoPlate.visible=false;group.add(cargoPlate);
 return {group,cargoPlate};
}
/** 2.9: park etmiş binek araç — kullanıcının sedan/SUV/hatchback modelleri (kendi renkleriyle). Model renk değerinden seçilir. */
export function parkedCar(color:number){
 const model=CAR_MODELS[Math.abs(color*2654435761|0)%CAR_MODELS.length];
 const g=new THREE.Group();const m=new THREE.Mesh(carGeometry(model,'far'),carMaterial());m.scale.setScalar(.34*CAR_LENGTH_RATIO[model]);m.castShadow=true;m.receiveShadow=true;g.add(m);g.name=`parked-${model}`;return g;
}
/** Eski prosedürel park arabası (önizleme karşılaştırması için) */
export function parkedCarProcedural(color:number){
 const g=new THREE.Group();g.add(softPart(color,.32,.075,.15,0,.035,0,.025));g.add(cabin(0x39596a,-.018,.18,.065,.12,.11));g.add(softPart(color,.10,.012,.12,-.04,.17,0,.008));axle(g,-.1,.073,.034);axle(g,.10,.073,.034);return batch(g);
}
