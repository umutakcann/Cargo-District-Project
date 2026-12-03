// 3.11 denge botu: saf simülasyonla N oyun günü oynar (oyuncu her 10 oyun dakikasında bir bakar).
// passive: hiçbir şey yapmaz · careful: tekliflerde arayüzün gösterdiği kâr tahminine ve süreye bakar
// careless: gördüğü her teklifi kabul eder, boşta araç neyse onu yollar.
// builder (3.11): careful gibi oynar + kasada fazla para varsa konut kurar, şantiyelere malzeme taşır. Sonuçlar ölçüm içindir.
import {Sim} from '../../src/sim/sim';
import {acceptContract, assignVehicle, canAssign, estimate} from '../../src/sim/contracts';
import {buyVehicle, canBuyVehicle} from '../../src/sim/fleet';
import {checkPlacement, placeBuilding, type Rot} from '../../src/sim/city';
import {upgradeDepot, upgradeInfo} from '../../src/sim/build';
import {BUILDS} from '../../src/config/city';
import {VEHICLE_TYPES, SIM_DT, SIM_SECONDS_PER_DAY, SIM_SECONDS_PER_GAME_HOUR} from '../../src/config/balance';
import type {Contract, Vehicle} from '../../src/sim/types';
export type Strategy='passive'|'careful'|'careless'|'builder';
export interface DayRow{cats?:Record<string,number>;day:number;pop:number;houses:number;cash:number;level:number;xp:number;done:number;failed:number;rep:number;vehicles:number;penalty:number}
export interface BotResult{days:DayRow[];idleShare:number;offersSeen:number;negativeOffers:number;wrongVehicleNegative:number;earlyShare:number;levelAt:Record<number,number>}
const profitWith=(sim:Sim,c:Contract,v:Vehicle)=>estimate(sim,c,v.type,v);
export function playBot(strategy:Strategy,days:number,seed?:number,opts:{build?:boolean; start?:'classic'|'small'; decisionInterval?:number; snapshotSeconds?:number}={}):BotResult{
 const builds=strategy==='builder'||!!opts.build; // şehir de kurar
 const sim=opts.start==='small'?Sim.newGame(seed):Sim.newGameClassic(seed);const s=sim.state;const rows:DayRow[]=[];let idleSamples=0,idleTotal=0,last=0;
 const seen=new Set<string>();let negative=0,wrongNeg=0,lastBuild=0;const levelAt:Record<number,number>={};
 for(let d=0;d<days;d++){
  while(s.time<(d+1)*(opts.snapshotSeconds??SIM_SECONDS_PER_DAY)){
   sim.step(SIM_DT);
   if(!levelAt[s.progress.level])levelAt[s.progress.level]=s.time/60; // gerçek dakika (1×)
   if(s.time-last<(opts.decisionInterval??5))continue;last=s.time;
   idleSamples+=s.vehicles.length;idleTotal+=s.vehicles.filter(v=>v.state==='idle').length;
   for(const c of s.contracts)if(c.status==='open'&&!c.internal&&!seen.has(c.id)){seen.add(c.id);
     const types=Array.from(new Set(s.vehicles.map(v=>v.type)));if(types.every(t=>estimate(sim,c,t).profit<0))negative++;else if(types.some(t=>estimate(sim,c,t).profit<0))wrongNeg++;}
   if(strategy==='passive')continue;
   const idle=s.vehicles.filter(v=>v.state==='idle'&&!v.lineId);
   const assignBest=(c:Contract)=>{
     const fits=idle.filter(v=>canAssign(sim,c,v).ok);
     if(!fits.length)return false;
     const v=strategy==='careful'?fits.sort((a,b)=>profitWith(sim,c,b).profit-profitWith(sim,c,a).profit)[0]:fits[0];
     if(assignVehicle(sim,c.id,v.id).ok){idle.splice(idle.indexOf(v),1);return true;}return false;};
   // kurucu: şantiye malzemesi önce (iç sevkiyat, kâr yok)
   if(builds)for(const c of s.contracts.filter(c=>c.internal&&c.status==='accepted'&&!c.vehicleId)){const v=idle.find(v=>canAssign(sim,c,v).ok);if(v&&assignVehicle(sim,c.id,v.id).ok)idle.splice(idle.indexOf(v),1);}
   for(const c of s.contracts.filter(c=>c.status==='accepted'&&!c.vehicleId&&!c.internal))assignBest(c);
   if(builds&&s.time-lastBuild>=30){lastBuild=s.time;
     const sites=s.buildings.filter(b=>b.construction).length;
     // kurucu: iş akışı arttıkça depo kapasitesini/rampayı büyütür (araçlar meşgulse)
     const dep=sim.ownedDepots()[0];
     if(idle.length===0)for(const k of ['capacity','dock'] as const){const u=upgradeInfo(sim,dep.id,k) as {ok?:boolean;cost?:number};if(u&&u.ok&&s.cash>(u.cost??0)+6000){upgradeDepot(sim,dep.id,k);break;}}
     if(sites<1&&s.cash>BUILDS.house.cost+6000){
       const n=sim.map.size;let done=false;
       for(let y=1;y<n-2&&!done;y++)for(let x=1;x<n-2&&!done;x++)for(const r of [0,1,2,3] as Rot[]){if(checkPlacement(sim,'house',x,y,r).ok){done=placeBuilding(sim,'house',x,y,r).ok;break;}}
     }}
   const open=s.contracts.filter(c=>c.status==='open'&&!c.internal);
   if(strategy==='careless'){for(const c of open)if(acceptContract(sim,c.id).ok)assignBest(c);}
   else if(false){}
   else{
     // dikkatli: boşta araç varsa, o araçla süreye sığan ve kârlı en iyi teklifi al
     const scored=open.map(c=>{let best=-Infinity;for(const v of idle){const e=profitWith(sim,c,v);if(e.reachable&&e.hoursMax<=c.durationHours*0.9)best=Math.max(best,e.profit);}return{c,best};})
       .filter(x=>x.best>0).sort((a,b)=>b.best-a.best);
     for(const {c} of scored.slice(0,idle.length))if(acceptContract(sim,c.id).ok&&!assignBest(c)){/* kabul edildi, sonraki bakışta atanır */}
     const depot=sim.ownedDepots()[0];
     if(!idle.length&&s.cash>(strategy==='builder'?9000:12000))for(const t of ['truck','medium','van'] as const)if(canBuyVehicle(sim,t,depot).ok&&s.cash>VEHICLE_TYPES[t].price*2.5){buyVehicle(sim,t,depot.id);break;}
   }
  }
  rows.push({cats:{...(s.yesterday.byCategory??{})} as Record<string,number>,day:d+1,pop:sim.population(),houses:s.buildings.filter(b=>b.kind==='house'&&b.builtBy).length,cash:Math.round(s.cash),level:s.progress.level,xp:s.progress.xp,done:s.completedContracts,failed:s.progress.failedContracts,rep:s.reputation,vehicles:s.vehicles.length,penalty:Math.round(-(s.yesterday.byCategory?.penalty??0))});
 }
 void SIM_SECONDS_PER_GAME_HOUR;
 const fin=s.contracts.filter(c=>!c.internal&&c.status==='completed');return {days:rows,idleShare:idleTotal/Math.max(1,idleSamples),offersSeen:seen.size,negativeOffers:negative,wrongVehicleNegative:wrongNeg,earlyShare:fin.filter(c=>c.early).length/Math.max(1,fin.length),levelAt};
}

/** Günlük işletme geliri: yatırımlar (inşaat, malzeme, araç alımı, depo büyütme) hariç gelir − gider. */
const INVEST=new Set(['construction','materials','vehicle_purchase','depot_upgrade','depot_build','parcel']);
export function opIncome(row:DayRow){return Object.entries(row.cats??{}).reduce((a,[k,v])=>INVEST.has(k)?a:a+v,0);}
export function avgOp(r:BotResult,from:number,to:number){const xs=r.days.slice(from-1,to).map(opIncome);return xs.reduce((a,b)=>a+b,0)/xs.length;}
