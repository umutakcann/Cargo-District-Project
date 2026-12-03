import { Hammer, Truck } from './icons';
import { useGame } from './context';
import { t,tm,type TKey } from '../i18n';
import type { Building } from '../sim/types';
import { depotWorkProgress,depotWorkManifest } from '../sim/depotWorks';
import { canAssign } from '../sim/contracts';
import { vehicleName } from '../sim/fleet';
export function DepotWorksCard({b}:{b:Building}){
 const g=useGame(),w=b.depotWorks;if(!w)return null;
 const {rows,missing}=depotWorkManifest(g.sim,b);
 return <section className="works-card" aria-label={t('works.title')}>
  <strong><Hammer size={16}/>{t('works.title')}</strong>
  <progress max={1} value={depotWorkProgress(b)} aria-label={t('works.title')}/>
  <p>{w.phase==='materials'?t('works.materials',{a:w.delivered,b:w.required}):t('works.remaining',{s:Math.ceil(w.duration-w.elapsed)})}</p>
  <small>{t('works.capacityHeld')}</small>
  {missing>0&&<p>{t('works.unsourced',{n:missing})}</p>}
  {rows.map(({contract:c,vehicle:v,remaining,aboard})=>{
   const source=g.sim.building(c.sourceId);
   const ready=!v&&g.sim.state.vehicles.find(candidate=>canAssign(g.sim,c,candidate).ok);
   return <article key={c.id} className="works-order">
    <b>{source?tm(source.name):'—'} → {tm(b.name)}</b>
    <span>{t('works.manifest',{n:remaining,load:aboard})}</span>
    {v?<><small>{tm(vehicleName(v))} · {v.waitingForDock?t('ops.queue'):t(`veh.state.${v.state}` as TKey)}</small>
    <button className="btn" onClick={()=>{g.closeOperations();g.selectAndFocus({type:'vehicle',id:v.id});}}>{t('ops.locateVehicle')}</button></>:
    <><small>{t(ready?'works.ready':'works.vehicleNeeded')}</small><button className="btn primary" disabled={!ready} onClick={()=>{if(ready)g.assign(c.id,ready.id);}}><Truck size={16}/>{t('works.haul')}</button></>}
   </article>;
  })}
 </section>
}
