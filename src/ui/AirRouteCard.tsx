import { useState } from 'react';
import { Repeat2 } from './icons';
import type { Building } from '../sim/types';
import { PRODUCTS, type ProductId } from '../config/balance';
import { configureAirRoute, stopAirRoute, airRouteReason, AIR_QTY, AIR_FEE } from '../sim/logistics';
import { t, money, type TKey } from '../i18n';
import { useGame } from './context';
export function AirRouteCard({b}:{b:Building}) {
 const g=useGame(),route=g.sim.state.ventures.routes.find(r=>r.depotId===b.id);
 const [product,setProduct]=useState<ProductId>(route?.product??'raw_food');
 const [reserve,setReserve]=useState(route?.reserve??40);
 const [buffer,setBuffer]=useState(route?.cashBuffer??1000);
 const [error,setError]=useState(false);
 if(!b.airLink)return null;
 const locked=g.sim.state.ventures.ranks.aviation<1;
 const reason=route?airRouteReason(g.sim,route):null;
 return <section className="air-route-card">
  <h3><Repeat2 size={18}/>{t('auto.title')}</h3>
  <p className="ops-note">{t('auto.note',{n:AIR_QTY,cash:money(AIR_FEE)})}</p>
  {locked?<p>{t('auto.locked')}</p>:<>
  {route&&<p className="auto-route-status" role="status">{t('auto.enabled')} · {t((reason??'auto.ready') as TKey)}<br/>{t(`product.${route.product}` as TKey)} · {t('auto.savedRules',{n:route.reserve,cash:money(route.cashBuffer)})}</p>}
  <label>{t('ops.cargo')}<select value={product} onChange={e=>setProduct(e.target.value as ProductId)}>{(Object.keys(PRODUCTS) as ProductId[]).map(p=><option key={p} value={p}>{t(`product.${p}` as TKey)}</option>)}</select></label>
  <label>{t('auto.reserve')}<select value={reserve} onChange={e=>setReserve(Number(e.target.value))}>{[0,20,40,80].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
  <label>{t('auto.buffer')}<select value={buffer} onChange={e=>setBuffer(Number(e.target.value))}>{[500,1000,2000].map(n=><option key={n} value={n}>{money(n)}</option>)}</select></label>
  <button className="ops-primary" onClick={()=>{const ok=configureAirRoute(g.sim,{depotId:b.id,product,reserve,cashBuffer:buffer});setError(!ok);if(ok)g.operationsChanged();}}>{t(route?'auto.update':'auto.enable')}</button>
  {route&&<button className="btn full" onClick={()=>{stopAirRoute(g.sim,b.id);g.operationsChanged();}}>{t('auto.stop')}</button>}
  {error&&<p role="alert">{t('lab.changed')}</p>}
  <p className="ops-note">{t('auto.stopNote')}</p>
  </>}
 </section>;
}
