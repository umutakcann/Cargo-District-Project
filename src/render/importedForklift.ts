import * as THREE from 'three';
import data from '../assets/forklift.json';

/** Hand-assigned regions on this particular untextured Tripo mesh, not generated UV textures. */
export function forkliftSurface(x:number,y:number,z:number):number {
  const front=Math.hypot((x+.012)/.118,(y-.112)/.118);
  const rear=Math.hypot((x-.365)/.080,(y-.077)/.080);
  if(Math.abs(z)>.115&&(front<1.08||rear<1.08)){
    return (front<.53||rear<.53)&&Math.abs(z)>.158?2:1;
  }
  if(x<-.065)return 2; // mast, fork blades and chains
  if(y>.63)return 1; // overhead guard
  if(y>.31)return 1; // seat, controls and cabin uprights
  if(y<.075)return 1; // undercarriage
  return 0;
}

/**
 * 2.8: tek parça kaynak ağın hareketli parçalara ayrılması (kaynak koordinatında, üçgen ağırlık merkezine göre).
 * Kaynak yan görünüş/üst görünüş grafikleriyle belirlendi (docs/V28_DURUM_RAPORU.md):
 * - ön teker çifti: merkez (x -0.012, y 0.112), yarıçap 0.118, |z| > 0.115
 * - arka teker çifti: merkez (x 0.365, y 0.077), yarıçap 0.080, |z| > 0.115
 * - çatal taşıyıcısı: ön bölge (x < -0.065), y < 0.335; dış direk rayları (|z| 0.055–0.115, x > -0.11) hariç.
 *   Çatal uçları, çatal sapları ve taşıyıcı plaka birlikte kalkar; direk rayları gövdede kalır.
 * Bu bölütleme yalnız bu modele özeldir; gerçek bir iskelet (rig) değildir.
 */
export type ForkliftPart = 'body' | 'carriage' | 'wheelFront' | 'wheelRear';
export const WHEEL_FRONT = { x: -.012, y: .112, r: .118 };
export const WHEEL_REAR = { x: .365, y: .077, r: .080 };
export function forkliftPart(x:number,y:number,z:number):ForkliftPart {
  if(Math.abs(z)>.115){
    if(Math.hypot(x-WHEEL_FRONT.x,y-WHEEL_FRONT.y)<WHEEL_FRONT.r*1.02)return 'wheelFront';
    if(Math.hypot(x-WHEEL_REAR.x,y-WHEEL_REAR.y)<WHEEL_REAR.r*1.0)return 'wheelRear';
  }
  const rail=Math.abs(z)>.055&&Math.abs(z)<.115&&x>-.11;
  if(x<-.065&&y<.335&&!rail)return 'carriage';
  return 'body';
}

const SCALE=1.2;
let groundCache:number|null=null;
function ground(){
  if(groundCache===null){let g=Infinity;for(let i=1;i<data.positions.length;i+=3)g=Math.min(g,data.positions[i]);groundCache=g;}
  return groundCache;
}
/** Source front -X -> game front -Z. Align ground and the load footprint with existing routes. */
export function toGame(sx:number,sy:number,sz:number):[number,number,number]{
  return[-sz*SCALE,(sy-ground())*SCALE,sx*SCALE-.15];
}

/** Parça için sıkıştırılmış geometri: yalnız kullanılan noktalar, malzeme grupları korunur, pivot orijine taşınır. */
function partGeometry(tris:number[][],pivot:[number,number,number]){
  const buckets:number[][][]=[[],[],[]];
  for(const t of tris){
    let x=0,y=0,z=0;for(const id of t){x+=data.positions[id*3]/3;y+=data.positions[id*3+1]/3;z+=data.positions[id*3+2]/3;}
    buckets[forkliftSurface(x,y,z)].push(t);
  }
  const remap=new Map<number,number>(),pos:number[]=[],indices:number[]=[];
  const g=new THREE.BufferGeometry();
  for(let m=0;m<3;m++){
    const start=indices.length;
    for(const t of buckets[m])for(const id of t){
      let k=remap.get(id);
      if(k===undefined){k=pos.length/3;remap.set(id,k);const v=toGame(data.positions[id*3],data.positions[id*3+1],data.positions[id*3+2]);pos.push(v[0]-pivot[0],v[1]-pivot[1],v[2]-pivot[2]);}
      indices.push(k);
    }
    g.addGroup(start,indices.length-start,m);
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();
  return g;
}

export function importedForklift(){
  const tris:Record<ForkliftPart,number[][]>={body:[],carriage:[],wheelFront:[],wheelRear:[]};
  for(let i=0;i<data.indices.length;i+=3){
    const ids=data.indices.slice(i,i+3);let x=0,y=0,z=0;
    for(const id of ids){x+=data.positions[id*3]/3;y+=data.positions[id*3+1]/3;z+=data.positions[id*3+2]/3;}
    tris[forkliftPart(x,y,z)].push(ids);
  }
  const materials=[
    new THREE.MeshStandardMaterial({color:0x247f89,metalness:.25,roughness:.4}),
    new THREE.MeshStandardMaterial({color:0x28323b,metalness:.08,roughness:.78}),
    new THREE.MeshStandardMaterial({color:0x647580,metalness:.65,roughness:.36}),
  ];
  const make=(part:ForkliftPart,pivot:[number,number,number])=>{
    const m=new THREE.Mesh(partGeometry(tris[part],pivot),materials);
    m.position.set(...pivot);m.castShadow=true;m.receiveShadow=true;m.name=`forklift-${part}`;return m;
  };
  // 2.9: teker parçası yalnız gerçekten yuvarlak lastik/jant üçgenlerinden oluşur. Kaynakta teker bölgesine çamurluk,
  // göbek çıkıntısı gibi daireden taşan parçalar da düşüyordu; teker dönünce bunlar zemine iniyordu. Aks merkezi lastiğin
  // dikey sınırlarından (yuvarlak profil) bulunur, yarıçapın %3'ünden fazla taşan üçgenler gövdeye bırakılır.
  const ring=(part:ForkliftPart)=>{
    let y0=Infinity,y1=-Infinity;const xs:number[]=[];
    for(const t of tris[part])for(const id of t){const y=data.positions[id*3+1];y0=Math.min(y0,y);y1=Math.max(y1,y);xs.push(data.positions[id*3]);}
    xs.sort((a,b)=>a-b);const cx=xs[xs.length>>1],cy=(y0+y1)/2,r=(y1-y0)/2;
    const keep:number[][]=[];
    for(const t of tris[part]){
      if(t.every(id=>Math.hypot(data.positions[id*3]-cx,data.positions[id*3+1]-cy)<=r*1.03))keep.push(t);else tris.body.push(t);
    }
    tris[part]=keep;
  };
  ring('wheelFront');ring('wheelRear');
  const mesh=make('body',[0,0,0]);mesh.name='tripo-electric-forklift';
  mesh.userData.sourceSha256=data.sourceSha256;
  const carriage=make('carriage',[0,0,0]);
  // aks: teker noktalarının (kaynak x/y) sınır kutusu merkezi; yarıçap: yüksekliğin yarısı (elle verilen merkez yalnız sınıflandırma içindir)
  const axle=(part:ForkliftPart)=>{
    let y0=Infinity,y1=-Infinity;const xs:number[]=[];
    for(const t of tris[part])for(const id of t){const y=data.positions[id*3+1];y0=Math.min(y0,y);y1=Math.max(y1,y);xs.push(data.positions[id*3]);}
    xs.sort((a,b)=>a-b);const cx=xs[xs.length>>1],cy=(y0+y1)/2;let rmax=0;
    for(const t of tris[part])for(const id of t)rmax=Math.max(rmax,Math.hypot(data.positions[id*3]-cx,data.positions[id*3+1]-cy));
    return{cx,cy,rmax,radius:(y1-y0)/2*SCALE};
  };
  const fa=axle('wheelFront'),ra=axle('wheelRear');
  const groundLift=Math.max(0,...[fa,ra].map(a=>ground()-(a.cy-a.rmax)))*SCALE;
  const wheelFront=make('wheelFront',toGame(fa.cx,fa.cy,0)),wheelRear=make('wheelRear',toGame(ra.cx,ra.cy,0));
  for(const m of [mesh,carriage,wheelFront,wheelRear])m.position.y+=groundLift;
  return {
    mesh,carriage,wheels:[{mesh:wheelFront,radius:fa.radius},{mesh:wheelRear,radius:ra.radius}],groundLift,
    triangles:{body:tris.body.length,carriage:tris.carriage.length,wheelFront:tris.wheelFront.length,wheelRear:tris.wheelRear.length},
    disposeMaterials:()=>materials.forEach(m=>m.dispose()),
  };
}
