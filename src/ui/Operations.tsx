import { AirRouteCard } from './AirRouteCard';
import { DepotWorksCard } from './DepotWorksCard';
import { depotWorkSpec } from '../sim/depotWorks';
import { DepotControl } from './DepotControl';
import { useState, useEffect } from 'react';
import { ArrowLeft, RotateCw, Package, Plane, Users, Pause, Play, Ship } from './icons';
import { PortPanel } from './PortPanel';
import { useGame } from './context';
import { t, tm, money, type TKey } from '../i18n';
import { PRODUCTS, type ProductId } from '../config/balance';
import { airVsLand, activeFlight, airLinkReason, openAirLink, dispatchAir, dispatchReason, airRevenue, flightPhase, cityPopulation, AIR_DURATION, AIR_FEE, AIR_LINK_COST, AIR_QTY } from '../sim/logistics';
import { upgradeInfo } from '../sim/build';
import { SHIP_CAP, SHIP_PRICE_MUL } from '../sim/port';
export function Operations(){
 const g=useGame(), o=g.ui.operations!, b=g.sim.building(o.id);
 const [product,setProduct]=useState<ProductId>('raw_food');
 const [people,setPeople]=useState(false);
 const [showPanel,setShowPanel]=useState(true);
 const station=o.station??'stock';
 useEffect(()=>setShowPanel(true),[station]);
 if(!b)return <button onClick={()=>g.closeOperations()}>{t('common.close')}</button>;
 const f=activeFlight(g.sim,b.id), pop=cityPopulation(g.sim), used=g.sim.depotUsed(b),cap=g.sim.depotStorage(b);
 const reason=b.airLink?dispatchReason(g.sim,b,product):airLinkReason(g.sim,b);
 const upgrade=upgradeInfo(g.sim,b.id,'capacity');
 const dockUpgrade=upgradeInfo(g.sim,b.id,'dock');
 const quote=depotWorkSpec('capacity',b.capacityLevel+1),dockQuote=depotWorkSpec('dock',b.dockLevel+1);
 const action=()=>{if(b.airLink?dispatchAir(g.sim,b.id,product):openAirLink(g.sim,b.id)){g.sfx('build');g.operationsChanged();}};
 return <section className="operations" aria-label={t('ops.title')}>
  <header className="ops-header"><button onClick={()=>g.closeOperations()}><ArrowLeft size={18}/><span>{t('ops.back')}</span></button><div><small>{t('ops.title')}</small><strong>{tm(b.name)}</strong></div><span className="ops-money">{money(g.sim.state.cash)}</span><button onClick={()=>g.togglePause()} aria-label={t(g.ui.paused?'hud.resume':'hud.pause')}>{g.ui.paused?<Play size={18}/>:<Pause size={18}/>}</button></header>
  <nav className="ops-tabs"><button className={o.view==='warehouse'?'active':''} onClick={()=>{g.operationsView('warehouse');setPeople(false)}}><Package size={18}/>{t('ops.warehouse')}</button><button className={o.view==='air'?'active':''} onClick={()=>{g.operationsView('air');setPeople(false)}}><Plane size={18}/>{t('ops.air')}</button>{g.sim.state.chapter.flags.includes('coast324')&&<button data-test="ops-port-tab" className={o.view==='port'?'active':''} onClick={()=>{g.operationsView('port');setPeople(false)}}><Ship size={18}/>{t('port.tab')}</button>}<button aria-label={t('ops.population')} aria-pressed={people} onClick={()=>setPeople(!people)}><Users size={18}/>{pop.population}</button></nav>
  <button className="ops-rotate" onClick={()=>g.renderer?.rotateOperations(Math.PI/4)}><RotateCw size={18}/>{t('actions.rotate')}</button>
  <button className="ops-panel-toggle" onClick={()=>setShowPanel(!showPanel)} aria-expanded={showPanel}>{t(showPanel?'ops.hidePanel':'ops.showPanel')}</button>
  {o.view==='warehouse'&&!people&&<div className="ops-stations">{(['stock','docks','works'] as const).map(k=><button key={k} className={station===k?'active':''} onClick={()=>{g.operationsStation(k);setShowPanel(true)}}>{t(`ops.station.${k}`)}</button>)}</div>}
  <aside className="ops-panel" hidden={!showPanel}><div className="ops-panel-body">
   {people ? <><small>{t('ops.city')}</small><h2>{t('ops.population')}</h2><div className="ops-big">{pop.population.toLocaleString()}</div><p>{t('ops.housing')}: {pop.capacity}</p><p>{t('ops.happiness')}: %{pop.happiness}</p><p>{t('ops.supplied')}: {pop.supplied}</p><p>{t('ops.tax')}: {money(pop.tax)}</p><hr/><p>{t('ops.jobs')}: {pop.jobs}</p><p>{t('ops.workforce')}: {pop.workforce}</p><p>{t('ops.employed')}: {pop.employed}</p><p className="ops-note">{t('ops.populationNote')}</p></> : o.view==='warehouse' ? <>
   <small>{t('ops.live')}</small><h2>{t('ops.warehouse')}</h2><div className="ops-big">{Math.round(used)} <small>/ {cap}</small></div><progress aria-label={t('ops.utilization')} value={used} max={cap}/><p>{t('ops.stockBreakdown', { onHand: Math.round(used-b.incoming), incoming: Math.round(b.incoming) })}</p>
   {station==='stock'&&<><div className="ops-stock">{(Object.keys(PRODUCTS) as ProductId[]).map(p=><div key={p}><span><i className="ops-stock-key" style={{backgroundColor:PRODUCTS[p].color}} aria-hidden="true"/>{t(`product.${p}` as TKey)}</span><strong>{Math.floor(b.stock[p]??0)}</strong><small>{t('ops.available')}: {Math.floor(g.sim.available(b,p))}</small></div>)}</div><p className="ops-note">{t('ops.realStock')}</p><button className="ops-primary" onClick={()=>g.operationsStation('docks')}>{t('ops.control')}</button></>}
   {station==='docks'&&<DepotControl key={b.id} depot={b}/>}
   {station==='works'&&<><DepotWorksCard b={b}/><p>{t('works.quote',{n:quote.materials,s:quote.seconds})}</p><button className="ops-primary" disabled={!upgrade.ok} onClick={()=>g.upgrade(b.id,'capacity')}>{t('ops.upgrade')} · {money(upgrade.cost)}</button>{upgrade.reason&&<p className="ops-note">{tm(upgrade.reason)}</p>}
   <hr/><p>{t('works.quote',{n:dockQuote.materials,s:dockQuote.seconds})}</p><button className="ops-primary" disabled={!dockUpgrade.ok} onClick={()=>g.upgrade(b.id,'dock')}>{t('ops.dockUpgrade')} · {money(dockUpgrade.cost)}</button>{dockUpgrade.reason&&<p className="ops-note">{tm(dockUpgrade.reason)}</p>}</>}
   <p className="ops-note">{t('ops.detailNote')}</p>
   </> : o.view==='port' ? <PortPanel depot={b}/> : <><small>{t('ops.regional')}</small><h2>{t('ops.air')}</h2><p>{t('ops.airNote')}</p>
    {f?<><div className="ops-flight"><Plane size={28}/><strong>{t(`ops.phase.${flightPhase(f,g.sim.state.time)}` as TKey)}</strong></div><progress aria-label={t('ops.air')} max={AIR_DURATION} value={g.sim.state.time-f.startedAt}/><p>{f.amount} {t(`product.${f.product}` as TKey)} · {Math.max(0,Math.ceil(AIR_DURATION-g.sim.state.time+f.startedAt))} s</p></>:<><label htmlFor="air-product">{t('ops.cargo')}</label><select id="air-product" value={product} onChange={e=>setProduct(e.target.value as ProductId)}>{(Object.keys(PRODUCTS) as ProductId[]).map(p=><option key={p} value={p}>{t(`product.${p}` as TKey)}</option>)}</select><p>{AIR_QTY} {t('ops.units')} · {t('ops.fee')}: {money(AIR_FEE)}</p><p>{t('ops.receipt')}: {money(airRevenue(product))}</p><AirVsLand depotId={b.id} product={product}/><button className="ops-primary" disabled={!!reason} onClick={action}>{b.airLink?t('ops.dispatch'):`${t('ops.openLink')} · ${money(AIR_LINK_COST)}`}</button>{reason&&<p role="status" className="ops-note">{t(reason as TKey)}</p>}</>}
    <AirRouteCard key={b.id} b={b}/><hr/><p>{t('ops.completed')}: {g.sim.state.logistics?.completed??0}</p>
   </>}
  </div></aside>
 </section>
}

/** 3.27 · Hava/kara kararı: aynı ürün için gerçek seçenekler (kara alıcısı yoksa uydurulmaz). Liman zinciri hazır olmadığı açıkça yazılır. */
function AirVsLand({ depotId, product }: { depotId: string; product: ProductId }) {
 const g=useGame(), b=g.sim.building(depotId); if(!b)return null;
 const { air, land } = airVsLand(g.sim, b, product);
 const coast = g.sim.state.chapter.flags.includes('coast324');
 const better = land ? (air.perUnit >= land.perUnit ? 'air' : 'land') : null;
 return <div className="air-vs-land" data-test="air-vs-land">
  <strong>{t('avl.title')}</strong>
  <table><thead><tr><th/><th>{t('avl.units')}</th><th>{t('avl.net')}</th><th>{t('avl.perUnit')}</th><th>{t('avl.time')}</th></tr></thead><tbody>
   <tr className={better==='air'?'best':''}><th scope="row">{t('avl.air')}</th><td>{air.units}</td><td>{money(air.net)}</td><td>{money(air.perUnit)}</td><td>{air.hours.toFixed(1)} {t('avl.h')}</td></tr>
   {land ? <tr className={better==='land'?'best':''}><th scope="row">{t('avl.land')} · #{land.id.toUpperCase()}</th><td>{land.units}</td><td>{money(land.net)}</td><td>{money(land.perUnit)}</td><td>{land.hours.toFixed(1)} {t('avl.h')}</td></tr>
    : <tr><th scope="row">{t('avl.land')}</th><td colSpan={4}>{t('avl.noLand')}</td></tr>}
  </tbody></table>
  <p className="ops-note">{t('avl.note')}</p>
  {coast && <p className="ops-note" data-test="port-status">{t('avl.port')} {t('port.compare',{units:SHIP_CAP,mul:SHIP_PRICE_MUL})}</p>}
 </div>;
}
