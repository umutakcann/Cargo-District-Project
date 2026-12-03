import { ArrowRight, Building2, MapPin, Package, Truck, Users } from './icons';
import { num, t, tm } from '../i18n';
import type { Contract } from '../sim/types';
import { shipmentJourney } from '../sim/journey';
import { growthProgress } from '../sim/growth';
import { currentTask, taskProgress } from '../sim/chapter';
import { useGame } from './context';
import { Bar } from './components';

export function ShipmentJourney({ contract: c }: { contract: Contract }) {
  const game = useGame(), sim = game.sim;
  const j = shipmentJourney(c, c.vehicleId ? sim.vehicle(c.vehicleId) : undefined);
  const source = sim.building(c.sourceId), dest = sim.building(c.destId);
  const focus = (id: string) => { game.setPanel('none'); game.selectAndFocus({ type: 'building', id }); };
  return <article className="journey-card" data-journey={c.id}>
    <div className="journey-heading"><Package size={17} aria-hidden /><strong>{t(`product.${c.product}`)}</strong><span>{t(`journey.${j.stage}`)}</span></div>
    <div className="journey-route">
      <button disabled={!source} onClick={() => focus(c.sourceId)}><Building2 size={18} aria-hidden /><small>{t('journey.source')}</small><b>{source ? tm(source.name) : '—'}</b></button>
      <ArrowRight size={16} aria-hidden />
      <button disabled={!j.vehicle} onClick={() => { game.setPanel('none'); game.selectAndFocus({ type: 'vehicle', id: j.vehicle!.id }); }}><Truck size={18} aria-hidden /><small>{t('journey.onboard')}</small><b>{num(j.onboard)}</b></button>
      <ArrowRight size={16} aria-hidden />
      <button disabled={!dest} onClick={() => focus(c.destId)}><MapPin size={18} aria-hidden /><small>{t('journey.destination')}</small><b>{dest ? tm(dest.name) : '—'}</b></button>
    </div>
    <Bar value={Math.min(j.delivered,j.quantity)} max={j.quantity} label={t('journey.delivered')} />
    <p className="small muted">{t('journey.progress', { n: num(j.delivered), total: num(j.quantity) })}</p>
    {j.stage === 'assign' && <button className="btn" onClick={() => game.setPanel('contracts')}>{t('journey.orders')}</button>}
    {j.stage === 'blocked' && <p className="reason">{t('journey.routeHelp')}</p>}
  </article>;
}

export function LivingDistrict() {
  const game = useGame(), sim = game.sim;
  const active = sim.state.contracts.filter(c => c.status === 'accepted' || c.status === 'in_transit');
  const growing = sim.state.buildings.flatMap(b => { const p = growthProgress(b); return p ? [{ b, p }] : []; });
  const task = currentTask(sim), progress = task ? taskProgress(sim,task.id) : null;
  return <div className="living-district">
    <div className="district-intro"><span className="district-eyebrow">CARGO DISTRICT</span><h3>{t('living.title')}</h3><p>{t('living.intro')}</p>
      <div className="district-metrics"><span><Users size={18} aria-hidden /><b>{num(sim.population())}</b>{t('living.people')}</span><span><Truck size={18} aria-hidden /><b>{active.length}</b>{t('living.shipments')}</span></div>
    </div>
    {task && progress && <section className="journey-card"><small className="district-eyebrow">{t('living.next')}</small><h3>{t(`${task.chapter}.${task.id}.title` as 'ch1.road.title')}</h3><p>{t(`${task.chapter}.${task.id}.desc` as 'ch1.road.desc')}</p><Bar value={progress.cur} max={progress.target} label={t('living.next')} /><button className="btn primary" onClick={() => { game.setPanel('none'); game.chapterFocus(task); }}>{t('living.do')}</button></section>}
    <h3>{t('living.growth')}</h3><p className="small muted">{t('growth.intro')}</p>
    {growing.map(({ b,p }) => <section className="journey-card" key={b.id}><div className="journey-heading"><Building2 size={18} aria-hidden /><strong>{tm(b.name)}</strong><span>{p.done ? t('growth.done') : `${Math.floor(p.delivered)}/${p.target}`}</span></div><Bar value={p.done?p.target:p.delivered} max={p.target} label={tm(b.name)} /><p>{t(`growth.${p.id}.reward`)}</p><p className="small muted">{t(`growth.${p.id}.goal`, { target:p.target })}</p><button className="btn" onClick={() => { game.setPanel('none'); game.selectAndFocus({ type:'building', id:b.id }); }}>{t('growth.show')}</button></section>)}
    <h3>{t('living.shipments')}</h3>
    {active.length ? active.map(c => <ShipmentJourney key={c.id} contract={c} />) : <section className="journey-card"><p>{t('living.empty')}</p><button className="btn primary" onClick={() => game.setPanel('contracts')}>{t('journey.orders')}</button></section>}
  </div>;
}
