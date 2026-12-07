import { productTint, warehouseRackSlots, warehouseProducts } from './warehouseStock';
import { activeDepotHandling, depotCargoAction } from '../sim/depotControl';
import { warehouseForkPose } from './warehouseMotion';
import { warehouseForklift, warehouseConcrete, warehouseDetails } from './warehouseAssets';
import type { VehicleTypeId } from '../config/balance';
import { detailedVehicle, softPart } from './vehicleDetail';
import { importedTruckVehicle } from './models';
import * as THREE from 'three';
import { box, cyl, mat, part } from './models';
import { mergeStatic, disposeObject } from './worldRenderer';
import { propMesh } from './importedProps';
import { activeFlight, flightPhase, AIR_DURATION } from '../sim/logistics';
import type { Sim } from '../sim/sim';
import { QUALITY, type QualityLevel } from './quality';
import type { Building } from '../sim/types';

const HEAD = new THREE.SphereGeometry(0.09, 8, 6);
const BODY = new THREE.CapsuleGeometry(0.07, 0.16, 3, 6);
function worker() {
  const g = new THREE.Group();
  g.add(part(BODY,mat(0x267d82),1,1,1,0,0.32,0));
  g.add(part(HEAD,mat(0xd3aa80),1,1,1,0,0.56,0));
  g.add(part(HEAD,mat(0xd8ae44),1.1,0.5,1.1,0,0.61,0));
  for(const x of [-0.045,0.045])g.add(part(new THREE.CapsuleGeometry(.027,.15,2,6),mat(0x33414c),1,1,1,x,.125,0));
  for(const x of [-0.12,0.12])g.add(part(new THREE.CapsuleGeometry(.024,.15,2,6),mat(0xd3aa80),1,1,1,x,.34,0));
  g.add(box(0xc7cf9d,.12,.07,.012,0,.36,-.073));
  for(const x of [-.045,.045])g.add(box(0xd4dfd7,.017,.16,.014,x,.29,-.073));
  return g;
}
/** 3.11 araçların apron dışındaki giriş/çıkış noktası (kameranın görüş alanı dışı) */
const OUT_Z=11;
function truck() {
  const root=new THREE.Group();
  const style={body:0xeee9db,cab:0x216a76,accent:0x22858b,trim:0x34444d,pattern:'stripe' as const};
  for(const type of ['van','medium','truck'] as VehicleTypeId[]){
    // 2.8: tır, kullanıcının Tripo modelinin yakın görünüm (detail) türevi; tekerler yanaşma hareketiyle döner
    const built=type==='truck'?importedTruckVehicle(style,null,'detail'):{...detailedVehicle(type,style,null),wheels:undefined};
    const model=built.group;model.userData.wheels=built.wheels??[];
    model.name=type;model.scale.setScalar(2.25);model.rotation.y=Math.PI/2;model.visible=false;root.add(model);
  }
  return root;
}
function plane() {
  const g=new THREE.Group();
  const fus=new THREE.Mesh(new THREE.CapsuleGeometry(0.18,2.3,4,10),mat(0xf1f0e8));fus.rotation.x=Math.PI/2;fus.position.y=0.45;g.add(fus);
  g.add(box(0xd5dedf,2.6,0.06,0.42,0,0.4,0.15));
  g.add(box(0x16868c,0.06,0.6,0.48,0,0.5,1.05));
  g.add(box(0xc3d6da,1.05,0.04,0.23,0,0.55,1.04));
  for(const x of [-0.7,0.7])g.add(cyl(0x34505d,0.12,0.3,x,0.18,0.1));
  g.add(box(0x527784,0.23,0.09,0.17,0,0.57,-1.14));
  return g;
}

/** Tek WebGL bağlamı içinde operasyon detayı. Raf doluluğu stoktan, hareket sevkiyat durumundan gelir. */
export class OperationsScene {
  scene=new THREE.Scene();
  camera=new THREE.PerspectiveCamera(38,1,0.1,120);
  private warehouse=new THREE.Group();
  private apron=new THREE.Group();
  private cargo: { box: THREE.Mesh; label: THREE.Mesh }[]=[];
  private rackKey='';
  private forklift=warehouseForklift();
  private fork=this.forklift.root;
  private concrete=warehouseConcrete();
  private dockLamps:THREE.Mesh[]=[];
  /** 2.8: rampa başına sarmal kapı (0 kapalı … 1 açık); rampada araç varken açılır */
  private doors:{panel:THREE.Group;open:number}[]=[];
  /** Depo içi beton zeminin ve dış apronun üst yüzeyi (dünya Y) */
  floorTop=0;apronTop=0;staging:THREE.Group|null=null;
  private people: THREE.Group[];
  private trucks: THREE.Group[];
  private aircraft=plane();
  private works=new THREE.Group();
  private zoomScale=1;
  private elapsed=0;
  private motion=0;
  private yaw=-0.65;
  private station:'stock'|'docks'|'works'='stock';
  private beltCargo:THREE.Mesh[]=[];
  private forkInit=false;
  /** 3.11 sahne hangi bina için çiziliyor; bina değişince (ilk açılış) her şey doğrudan yerine konur */
  private opsFor:string|null=null;
  constructor(quality:QualityLevel='medium') {
    this.people=Array.from({length:QUALITY[quality].operations.workers},worker);
    this.trucks=Array.from({length:QUALITY[quality].operations.trucks},truck);
    this.scene.background=new THREE.Color(0xcedbdd);
    this.scene.add(new THREE.HemisphereLight(0xffffff,0x526573,1.45));
    const sun=new THREE.DirectionalLight(0xfff2db,3.1);sun.position.set(-8,16,10);
    const q=QUALITY[quality];sun.castShadow=q.shadows!=='off';sun.shadow.mapSize.set(q.shadowMapSize||512,q.shadowMapSize||512);
    Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:45});sun.shadow.bias=-.0003;sun.shadow.normalBias=.02;
    this.scene.add(sun);const fill=new THREE.DirectionalLight(0xb7dbe6,.65);fill.position.set(8,6,-4);this.scene.add(fill);
    const shell=new THREE.Group();
    const apron=box(0xb3c1c3,14,0.16,12,0,-0.18,0);shell.add(apron);
    // 3.11 apron önünde giriş yolu: araçlar buradan sürerek gelir/gider (sahne kenarında belirip kaybolmaz)
    shell.add(box(0x7f8b8e,14,0.16,8,0,-0.185,10));
    const floor=box(0xe3e5df,10,0.06,7.8,0,0,-0.9);floor.material=this.concrete.material;shell.add(floor);
    // 2.9: zemin yükseklikleri gerçek geometriden okunur. Depo zemini 0,06 kalınlıkta (üstü y=0,06); forklift ve işçiler
    // y=0'a konduğu için tekerlekler/ayaklar zeminin 0,06 altına giriyordu. Araçlar dış apron üstüne (y=-0,02) oturur.
    this.floorTop=new THREE.Box3().setFromObject(floor).max.y;this.apronTop=new THREE.Box3().setFromObject(apron).max.y;
    shell.add(warehouseDetails());
    shell.add(box(0xf1eee3,10,3,0.14,0,0,-4.8));
    shell.add(box(0xc3d0d0,0.14,3,7.8,-5,0,-0.9));
    shell.add(box(0x137b82,10,0.25,0.2,0,2.75,-4.7));
    for(let i=0;i<8;i++)shell.add(box(0x99b9c3,0.85,0.5,0.02,-4.35+i*1.23,2.1,-4.71));
    // Üç raf sırası; aralarda boş çalışma koridorları.
    for(let row=0;row<3;row++)for(let bay=0;bay<4;bay++) {
      const x=-3.4+row*2.9,z=-3.8+bay*1.15;
      for(const sx of [-0.45,0.45])for(const sz of [-0.44,0.44])shell.add(box(0x485a64,0.045,2.12,0.045,x+sx,0,z+sz));
      for(let tier=0;tier<3;tier++) {
        shell.add(box(0xbc8e47,0.97,0.045,0.95,x,0.17+tier*0.64,z));
        for(let slat=0;slat<5;slat++)shell.add(box(0x9d7949,.12,.035,.75,x-.28+slat*.14,.245+tier*.64,z));
        for(const support of [-.25,.25])shell.add(box(0x796348,.08,.06,.67,x+support,.205+tier*.64,z));
        const c=softPart([0xb7a17f,0xccb897,0xa78d6d][(row+bay)%3],.67,.43,.69,x,.285+tier*.64,z,.012);
        const tape=box(0xe5d7b6,.045,.006,.69,0,.216,0);c.add(tape);
        const label=box(0xe9e5d7,.24,.11,.01,0,-.05,.352);c.add(label);
        this.cargo.push({box:c,label});this.warehouse.add(c);
        shell.add(box(0xe9e2cf,0.22,0.07,0.012,x,0.12+tier*0.64,z+0.482));
      }
    }
    // Yükleme kapıları, güvenlik çizgileri ve paketleme alanı.
    for(const x of [-3.3,0,3.3]) {
      shell.add(box(0x4c5962,1.35,0.15,1.1,x,0,3.55));
      for(const s of [-1,1])shell.add(box(0x2e424a,0.09,1.5,0.16,x+s*0.66,0,2.95));
      shell.add(box(0x137b82,1.42,0.16,0.2,x,1.5,2.95));
      shell.add(box(0xc4ad60,0.035,0.015,1.5,x-0.9,0.01,3.5));
      shell.add(box(0xc4ad60,0.035,0.015,1.5,x+0.9,0.01,3.5));
    }
    shell.add(box(0x57717b,3.4,0.18,0.48,2.4,0.55,1.7));
    for(let i=0;i<17;i++)shell.add(box(0xc5ceca,0.1,0.035,0.44,0.8+i*0.2,0.73,1.7));
    shell.add(box(0x456872,1.05,0.75,0.55,-4,0,1.7));
    shell.add(box(0x85bfca,0.45,0.28,0.04,-4,0.82,1.7));
    for(const x of [-4.5,4.5])shell.add(box(0xf6f1d3,0.05,0.012,6,x,0.06,-1));
    // 3.0: sevkiyat hazırlama alanı (Kenney palet/koli/varil, CC0). Forklift koridoru (x -1.9 ve z 2.35 hattı), raflar,
    // paketleme bandı ve yürüyüş yolları dışında: STAGING_FOOTPRINTS testle doğrulanır.
    this.staging=stagingArea(this.floorTop);
    this.warehouse.add(mergeStatic(shell),this.fork,...this.people,...this.trucks);
    if(this.staging)this.warehouse.add(this.staging);
    for(const x of [-3.3,0,3.3]){const lamp=box(0x598b7e,.09,.09,.08,x+.80,1.3,2.95);this.dockLamps.push(lamp);this.warehouse.add(lamp);}
    // 2.8: sarmal (seksiyonel) kapılar: yatay panel çizgileri olan kepenk; yukarı sarılarak açılır (scale.y)
    for(const x of [-3.3,0,3.3]){
      const panel=new THREE.Group();panel.position.set(x,1.5,2.93);
      const leaf=new THREE.Group();leaf.add(box(0xa9b8bd,1.24,1.5,.04,0,-1.5,0));
      for(let k=1;k<6;k++)leaf.add(box(0x7f9096,1.24,.018,.05,0,-1.5+k*.25,0));
      leaf.add(box(0x3f4f57,1.24,.06,.06,0,-1.5,0));
      panel.add(mergeStatic(leaf));panel.name='dock-door';
      this.doors.push({panel,open:0});this.warehouse.add(panel);
    }
    this.warehouse.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;}});
    for(let i=0;i<5;i++) {
      this.works.add(box(0x6e838d,0.05,2.8,0.05,-4.8+i*2.4,0,-4.5));
      this.works.add(box(0xc1a16b,2.25,0.07,0.5,-3.65+i*2.4,1.2,-4.5));
    }
    this.warehouse.add(this.works);
    for(let i=0;i<3;i++){const c=box(0xc9ac83,.25,.24,.28,1+i*.8,.77,1.7);this.beltCargo.push(c);this.warehouse.add(c);}
    const air=new THREE.Group();air.add(box(0xb8c5c7,20,0.1,17,0,-0.12,0));
    air.add(box(0x435662,3.2,0.03,16,4,0,-0.5));
    for(let i=0;i<10;i++)air.add(box(0xe9ece2,0.1,0.008,0.65,4,0.035,-7+i*1.5));
    air.add(box(0xf2eee3,5,1.8,3,-4,0,-4));air.add(box(0x147c83,5.3,0.13,3.3,-4,1.8,-4));
    for(let i=0;i<4;i++)air.add(box(0x708b97,0.8,1.2,0.02,-5.8+i*1.2,0,-2.49));
    for(let i=0;i<8;i++)air.add(box(i%2?0x3a747e:0xb2bfc0,0.8,0.5,1.6,-6+(i%4)*1.1,0,1+Math.floor(i/4)*2));
    this.apron.add(mergeStatic(air),this.aircraft);
    this.scene.add(this.warehouse,this.apron);
  }
  enter(){this.elapsed=0;this.station='stock';}
  focus(station:'stock'|'docks'|'works'){this.station=station;this.elapsed=0;}
  rotate(d:number){this.yaw+=d;}
  zoom(factor:number){this.zoomScale=THREE.MathUtils.clamp(this.zoomScale*factor,.65,1.3);}
  pickStation(x:number,y:number,width:number,height:number):'stock'|'docks'|'works'|null{
    if(!this.warehouse.visible)return null;
    this.camera.updateMatrixWorld();
    const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(x/width*2-1,1-y/height*2),this.camera);
    const hit=new THREE.Vector3();if(!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),hit))return null;
    if(Math.abs(hit.x)>5.5||hit.z< -5||hit.z>7)return null;
    return hit.z< -4?'works':hit.z>2.5?'docks':'stock';
  }
  update(sim:Sim,b:Building,view:'warehouse'|'air',dt:number,running:boolean,reduced:boolean,width:number,height:number){
    this.elapsed+=dt;if(running&&!reduced)this.motion+=dt;
    const t=this.motion;
    this.warehouse.visible=view==='warehouse';this.apron.visible=view==='air';
    const capacity=sim.depotStorage(b);
    const rackKey=[capacity,...warehouseProducts.map(p=>b.stock[p]??0)].join(':');
    if(rackKey!==this.rackKey){
      this.rackKey=rackKey;
      const slots=warehouseRackSlots(b.stock,capacity,this.cargo.length);
      this.cargo.forEach((c,i)=>{const product=slots[i];c.box.visible=!!product;if(product)c.label.material=mat(productTint(product));});
    }
    const f=activeFlight(sim,b.id),phase=f?flightPhase(f,sim.state.time):'done';
    const docked=activeDepotHandling(sim,b);
    const job=docked.find(v=>(depotCargoAction(sim,v)?.units??0)>0)??docked[0];
    const cargo=job?depotCargoAction(sim,job):null;
    const work=!!b.depotWorks&&b.depotWorks.phase==='work';
    const active=docked.length>0||work;
    const progress=cargo?.progress??(job?Math.max(0,Math.min(1,1-job.actionTimer/Math.max(.01,job.actionTotal))):0);
    const dockIndex=job?Math.max(0,b.dockUsers.indexOf(job.id)):0;
    const dockX=[-3.3,0,3.3][Math.min(2,dockIndex)];
    const pose=job?warehouseForkPose(reduced?.2:progress,job.state==='loading'?'loading':'unloading',dockX,cargo?.units??job.actionAmount,job.actionTotal):null;
    const snap=reduced||this.opsFor!==b.id;this.opsFor=b.id;
    if(snap)this.forkInit=false;
    const tx=pose?.x??-1.9,tz=pose?.z??1.1,tyaw=pose?.yaw??0;
    // 3.11 ışınlanma yok: iş bitince/yeni iş başlayınca forklift hedefe sabit hızla gider (en çok 2.6 birim/sn)
    let fx=tx,fz=tz,fyaw=tyaw;
    if(!reduced&&this.forkInit){
      const ex=tx-this.fork.position.x,ez=tz-this.fork.position.z,d=Math.hypot(ex,ez),maxStep=running?2.6*dt:0;
      if(d>maxStep&&d>1e-4){fx=this.fork.position.x+ex/d*maxStep;fz=this.fork.position.z+ez/d*maxStep;if(d>.35)fyaw=Math.atan2(-ex,-ez);}
      const cy=this.fork.rotation.y,dy=Math.atan2(Math.sin(fyaw-cy),Math.cos(fyaw-cy));
      fyaw=cy+dy*(running?Math.min(1,dt*8):0);
    }
    this.forkInit=true;
    // 2.8: tekerlekler gerçek yer değiştirmeyle döner (ileri yön yerel -Z); duraklatma/azaltılmış harekette poz değişmez → dönmez
    const dx=fx-this.fork.position.x,dz=fz-this.fork.position.z,yaw=this.fork.rotation.y;
    const step=-(dx*Math.sin(yaw)+dz*Math.cos(yaw));
    if(Math.abs(step)<.5)for(const w of this.forklift.wheels)w.mesh.rotation.x-=step/w.radius;
    this.fork.position.set(fx,this.floorTop,fz);this.fork.rotation.y=fyaw;
    this.forklift.carriage.position.y=this.forklift.liftEnabled?(pose?.lift??0):0;this.forklift.load.visible=!!cargo&&!!pose?.loaded;
    if(cargo&&pose?.loaded)this.forklift.setCargo(cargo.product,pose.units);
    this.people.forEach((p,i)=>{
      // Two protected perimeter paths plus a stationary packing station: no walking through the racks.
      const walking=active&&i<2;
      const pz=i<2?(walking?-2+Math.sin(t*.35+i)*1.6:1.1):1.15;
      // 3.11 iş başlayınca/bitince işçi yerine yürüyerek döner (ışınlanmaz)
      const z=snap||!p.userData.placed?pz:p.position.z+Math.sign(pz-p.position.z)*Math.min(Math.abs(pz-p.position.z),running?1.4*dt:0);
      p.userData.placed=true;
      p.position.set(i===0?-4.48:i===1?4.48:4.05,this.floorTop,z);
      p.rotation.y=i<2?(Math.cos(t*.35+i)>=0?Math.PI:0):Math.PI;
      for(let limb=3;limb<7;limb++)p.children[limb].rotation.x=walking&&!reduced?Math.sin(t*4+i+(limb%2)*Math.PI)*.28:i===2&&active&&limb>=5&&!reduced?-.45+Math.sin(t*3)*.13:0;
    });
    this.beltCargo.forEach((c,i)=>{c.visible=!!cargo&&!!pose?.loaded&&i<Math.ceil(pose.units/4);if(cargo)c.material=mat(productTint(cargo.product));c.position.x=.9+((reduced?i*.8:progress*3+i*.8)%2.9);});
    const near=sim.state.vehicles.filter(v=>{
      const distance=Math.hypot(v.pos.x-b.access.x-.5,v.pos.y-b.access.y-.5);
      return distance<7&&(v.homeDepotId===b.id||v.targetBuildingId===b.id);
    }).sort((a,c)=>Number(b.dockUsers.includes(c.id))-Number(b.dockUsers.includes(a.id)));
    // 3.11 ışınlanma yok: her araç kendi modeline kalıcı bağlanır (liste sırası değişince modeller yer değiştirmez);
    // yeni gelen araç apronun dışından girer, ayrılan araç dışarı sürüp sonra gizlenir.
    const nearIds=new Set(near.map(v=>v.id));
    const byId=new Map<string,THREE.Group>();
    for(const g of this.trucks){const id=g.userData.vehicleId as string|undefined;if(id&&nearIds.has(id))byId.set(id,g);else if(id){g.userData.vehicleId=undefined;g.userData.leaving=g.visible;}}
    for(const v of near.slice(0,this.trucks.length)){
      if(byId.has(v.id))continue;
      const g=this.trucks.find(q=>!q.userData.vehicleId&&!q.userData.leaving)??this.trucks.find(q=>!q.userData.vehicleId);
      if(!g)break;
      g.userData.vehicleId=v.id;g.userData.leaving=false;byId.set(v.id,g);
      const lane=this.trucks.indexOf(g);
      // girişte apron dışında (+Z) başlar; azaltılmış harekette doğrudan yerine konur
      g.position.set(-3.3+lane*3.3,this.apronTop,snap?5.5:OUT_Z);g.userData.fresh=snap;
    }
    const drive=(g:THREE.Group,x:number,z:number)=>{
      if(reduced||g.userData.fresh){g.position.set(x,this.apronTop,z);return;}
      if(!running)return;
      const k=1-Math.exp(-dt*2.2),pz=g.position.z;
      // en fazla 3.5 birim/sn: uzaktan gelen araç da süzülerek değil sürerek gelir
      const ex=(x-g.position.x)*k,ez=(z-g.position.z)*k,len=Math.hypot(ex,ez),cap=3.5*dt,sc=len>cap?cap/len:1;
      g.position.x+=ex*sc;g.position.z+=ez*sc;
      // 2.8: yanaşırken/ayrılırken tekerler döner. Modelin yerel +X'i (ön) dünyada +Z'ye bakar: rampaya geri geri yanaşır
      const model=g.children.find(m=>m.visible);const ws=(model?.userData.wheels??[]) as {mesh:THREE.Mesh;radius:number}[];
      const along=(g.position.z-pz)/2.25;for(const w of ws)w.mesh.rotation.z-=along/w.radius;
    };
    this.trucks.forEach((g,lane)=>{
      const id=g.userData.vehicleId as string|undefined;const v=id?near.find(q=>q.id===id):undefined;
      if(!v){
        if(g.userData.leaving&&!reduced){drive(g,g.position.x,OUT_Z+.5);if(g.position.z>=OUT_Z-.05)g.userData.leaving=false;g.visible=!!g.userData.leaving;}
        else{g.visible=false;g.userData.leaving=false;}
        g.rotation.y=Math.PI;return;
      }
      g.visible=true;
      for(const model of g.children)model.visible=model.name===v.type;
      const isDocked=docked.some(d=>d.id===v.id),slot=Math.max(0,b.dockUsers.indexOf(v.id));
      const distance=Math.min(4,Math.hypot(v.pos.x-b.access.x-.5,v.pos.y-b.access.y-.5));
      // Rear door meets the loading platform; idle/waiting trucks stay outside the working bay.
      const rear=v.type==='truck'?1.17:v.type==='van'?.62:.84;
      const x=isDocked?[-3.3,0,3.3][Math.min(2,slot)]:-3.3+lane*3.3,z=isDocked?3.1+rear:5.5+distance*.35;
      drive(g,x,z);g.userData.fresh=false;
      g.rotation.y=Math.PI;
    });
    // kapı: rampada çalışan araç varsa açılır, yoksa kapanır; duraklatmada durur, azaltılmış harekette anında
    this.doors.forEach((d,i)=>{const want=docked.some(v=>b.dockUsers.indexOf(v.id)===i)?1:0;
      if(reduced)d.open=want;else if(running)d.open+=Math.sign(want-d.open)*Math.min(Math.abs(want-d.open),dt/1.2);
      d.panel.scale.y=Math.max(.06,1-d.open);});
    this.dockLamps.forEach((lamp,i)=>{const occupied=docked.some(v=>b.dockUsers.indexOf(v.id)===i);lamp.material=mat(occupied?0xc9a868:0x589e8f,{emissive:occupied?0x443113:0x163b2d});});
    this.works.visible=!!b.depotWorks;
    this.aircraft.position.set(-1,0,0);this.aircraft.rotation.set(0,0,0);this.aircraft.visible=true;
    if(f&&!reduced){const age=Math.max(0,sim.state.time-f.startedAt);
      if(phase==='taxi'){const q=(age-12)/10;this.aircraft.position.set(-1+5*q,0,-2*q)}
      if(phase==='takeoff'){const q=(age-22)/10;this.aircraft.position.set(4,q*q*5,-2-9*q);this.aircraft.rotation.x=-q*0.2}
      if(phase==='flight')this.aircraft.visible=false;
      if(phase==='landing'){const q=(age-118)/12;this.aircraft.position.set(4,(1-q)*4,-11+9*q)}
      if(phase==='unloading'){const q=Math.min(1,(age-130)/(AIR_DURATION-130));this.aircraft.position.set(4-5*q,0,-2+2*q)}
    }
    this.camera.aspect=width/height;
    const intro=reduced?1:Math.min(1,this.elapsed/0.75);// dikeyde yatay görüş açısı daralır: depo kadraja sığsın diye uzaklaşılır (yatay ekranda değişmez)
    const fit=width<height?Math.min(1.9,Math.max(1,0.62/Math.max(0.3,width/height))):1;
    const radius=(view==='air'?23:this.station==='docks'?16:18)*this.zoomScale*fit+(1-intro)*6;
    this.camera.position.set(Math.sin(this.yaw)*radius,(view==='air'?17:12)*fit,Math.cos(this.yaw)*radius);
    // Sağdaki bilgi paneli için sahne sola kaydırılır.
    this.camera.lookAt(width>height?2:0,width>height?0.5:-3,view==='air'?-.5:this.station==='docks'?3.4:this.station==='works'?-2:-.5);this.camera.updateProjectionMatrix();
  }
  dispose(){disposeObject(this.scene,false);this.forklift.disposeMaterials();this.concrete.texture.dispose();this.concrete.material.dispose();}
}

/** 3.0 hazırlama alanı yerleşimi (depo yerel koordinatı): x, z merkez; r yarı genişlik. Testte koridorlarla kesişmediği doğrulanır. */
export const STAGING_FOOTPRINTS:{kind:'pallet'|'barrels';x:number;z:number;r:number}[]=[
  {kind:'pallet',x:-0.75,z:0.85,r:0.42},{kind:'pallet',x:0.15,z:0.85,r:0.42},{kind:'barrels',x:-4.3,z:0.35,r:0.3},
];
function stagingArea(floorTop:number){
  try{
    const g=new THREE.Group();g.name='staging';
    STAGING_FOOTPRINTS.forEach((f,i)=>{
      if(f.kind==='pallet'){
        g.add(propMesh('pallet',0.78,f.x,floorTop,f.z));
        const n=i===0?6:4;
        for(let k=0;k<n;k++)g.add(propMesh('crate',0.3,f.x+((k%2)-0.5)*0.34,floorTop+0.78*0.15+Math.floor(k/4)*0.3,f.z+((Math.floor(k/2)%2)-0.5)*0.34,(k%3)*0.05));
      }else{
        for(let k=0;k<3;k++)g.add(propMesh('barrel',0.42,f.x+(k-1)*0.2,floorTop,f.z+(k%2)*0.12));
      }
    });
    return g;
  }catch(e){console.warn('hazırlama alanı modelleri çözülemedi',e);return null;}
}
