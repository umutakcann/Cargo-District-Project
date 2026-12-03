import { blankContract, type Sim } from './sim';
import { materialSources } from './city';
import { msg, type Building, type Contract } from './types';
import { DEPOT } from '../config/balance';

export interface DepotWorks {
  kind: 'capacity' | 'dock'; to: number; required: number; delivered: number;
  phase: 'materials' | 'work'; elapsed: number; duration: number; paid: number;
}
export const depotWorkSpec = (kind:'capacity'|'dock',to:number) => ({ materials:(kind==='capacity'?16:8)*to, seconds:(kind==='capacity'?35:25)*to });
export const isDepotSupply = (b:Building,c:Contract) => !!b.depotWorks && !!c.internal && !!c.depotWorkSupply && !c.lineId && c.product==='materials' && c.destId===b.id;
export function planDepotSupply(sim:Sim,b:Building) {
 const w=b.depotWorks;if(!w||w.phase!=='materials')return;
 const active=sim.state.contracts.filter(c=>isDepotSupply(b,c)&&(c.status==='accepted'||c.status==='in_transit'));
 let need=Math.max(0,w.required-w.delivered-active.reduce((sum,c)=>sum+c.quantity-c.delivered,0));
 // On-site unreserved material is moved into the construction budget, not invented.
 const local=Math.min(need,Math.floor(sim.available(b,'materials')));
 if(local>0){b.stock.materials=(b.stock.materials??0)-local;w.delivered+=local;need-=local;}
 if(w.delivered>=w.required){w.phase='work';return;}
 if(need<=0)return;
 let count=active.length;
 for(const src of materialSources(sim,b)){
  if(src.b.id===b.id||need<=0||count>=3)continue;
  const qty=Math.min(need,Math.floor(src.avail));if(qty<=0)continue;
  const c=blankContract({id:sim.newId('c'),sourceId:src.b.id,destId:b.id,product:'materials',quantity:qty,payment:0,penalty:0,durationHours:0,createdAt:sim.state.time,expiresAt:Infinity,routeTiles:src.tiles});
  c.internal=true;c.depotWorkSupply=true;c.status='accepted';c.acceptedAt=sim.state.time;c.deadline=null;c.reservedRemaining=qty;
  src.b.reserved.materials=(src.b.reserved.materials??0)+qty;sim.state.contracts.push(c);need-=qty;count++;
 }
}
export function unloadDepotSupply(b:Building,amount:number){
 const w=b.depotWorks;if(!w)return;
 b.stock.materials=Math.max(0,(b.stock.materials??0)-amount);
 w.delivered=Math.min(w.required,w.delivered+amount);
 if(w.delivered===w.required)w.phase='work';
}
export function tickDepotWorks(sim:Sim,dt:number){
 if(dt<=0||!Number.isFinite(dt))return;
 for(const b of sim.state.buildings){const w=b.depotWorks;if(!w)continue;
  if(w.phase==='materials'){planDepotSupply(sim,b);continue;}
  w.elapsed=Math.min(w.duration,w.elapsed+dt);
  if(w.elapsed<w.duration)continue;
  if(w.kind==='capacity')b.capacityLevel=w.to;else b.dockLevel=w.to;
  b.depotWorks=undefined;b.renovationAt=undefined;
  sim.emit({type:'depot_upgraded',kind:w.kind});
  sim.notify('success',msg('n.upgraded',{depot:b.name}),`up-${b.id}-${w.kind}`,0);
 }
}
export function depotWorkProgress(b:Building){const w=b.depotWorks;return !w?1:w.phase==='materials'?.55*w.delivered/w.required:.55+.45*w.elapsed/w.duration;}
/** Strict validation avoids silently discarding a paid project or its reserved freight. */
export function validDepotWorks(b:Building){
 const w=b.depotWorks;if(!w)return true;
 if(b.kind!=='depot'||!b.owned||(w.kind!=='capacity'&&w.kind!=='dock'))return false;
 const levels=w.kind==='capacity'?DEPOT.capacityLevels:DEPOT.dockLevels;
 const current=w.kind==='capacity'?b.capacityLevel:b.dockLevel;
 if(!Number.isInteger(w.to)||w.to!==current+1||w.to>=levels.length)return false;
 const spec=depotWorkSpec(w.kind,w.to);
 return w.required===spec.materials&&w.duration===spec.seconds&&Number.isFinite(w.paid)&&w.paid>=0&&Number.isFinite(w.delivered)&&w.delivered>=0&&w.delivered<=w.required&&Number.isFinite(w.elapsed)&&w.elapsed>=0&&w.elapsed<=w.duration&&(w.phase==='materials'||w.phase==='work')&&(w.phase!=='work'||w.delivered===w.required);
}

/** Live manifest. A reservation may need several trips; count only cargo actually aboard. */
export function depotWorkManifest(sim:Sim,b:Building){
 const w=b.depotWorks;
 const orders=w?.phase==='materials'?sim.state.contracts.filter(c=>isDepotSupply(b,c)&&(c.status==='accepted'||c.status==='in_transit')):[];
 const rows=orders.map(c=>{
  const v=sim.vehicle(c.vehicleId);
  const vehicle=v?.contractId===c.id?v:undefined;
  const remaining=Math.max(0,c.quantity-c.delivered);
  const aboard=Math.min(remaining,Math.max(0,vehicle?.cargo??0));
  return {contract:c,vehicle,remaining,aboard};
 });
 const missing=Math.max(0,(w?.required??0)-(w?.delivered??0)-rows.reduce((n,r)=>n+r.remaining,0));
 return {rows,missing};
}
