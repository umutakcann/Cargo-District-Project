import { useState } from 'react';
import { SIM_SECONDS_PER_GAME_HOUR } from '../config/balance';
import { money, t, tm, type TKey } from '../i18n';
import { dockInfo } from '../sim/contracts';
import { activeDepotHandling, depotCargoAction, depotDispatchCheck, depotJobs } from '../sim/depotControl';
import { vehicleName } from '../sim/fleet';
import { shipmentTrace } from '../sim/journey';
import type { Building } from '../sim/types';
import { useGame } from './context';

export function DepotControl({ depot }: { depot: Building }) {
  const g = useGame(), sim = g.sim;
  const [jobId, setJob] = useState(''), [vehicleId, setVehicle] = useState('');
  const [feedback, setFeedback] = useState('');
  const jobs = depotJobs(sim, depot), fleet = sim.state.vehicles.filter(v => v.homeDepotId === depot.id);
  const job = jobs.find(j => j.id === jobId) ?? jobs[0];
  const vehicle = fleet.find(v => v.id === vehicleId) ?? fleet.find(v => job && depotDispatchCheck(sim, depot, job, v).ok) ?? fleet[0];
  const check = job && vehicle ? depotDispatchCheck(sim, depot, job, vehicle) : null;
  const active = activeDepotHandling(sim, depot);
  const queue = depot.dockQueue.flatMap(id => { const v = sim.vehicle(id); return v?.waitingForDock && v.targetBuildingId === depot.id ? [v] : []; });
  const track = (id: string) => { g.closeOperations(); g.selectAndFocus({ type: 'vehicle', id }); };
  const building = (id: string) => { const b = sim.building(id); return b ? tm(b.name) : '—'; };
  return <div className="depot-control" data-testid="depot-control">
    <h3>{t('ops.control')}</h3>
    <p>{t('ops.rampSummary', { used: active.length, total: dockInfo(depot).docks, waiting: queue.length })}</p>
    {active.map(v => { const cargo = depotCargoAction(sim, v); return <article key={v.id}>
      <strong>{tm(vehicleName(v))}</strong>
      <span>{t(`veh.state.${v.state}` as TKey)} · {cargo && <>{t(`product.${cargo.product}` as TKey)} · {cargo.units} {t('ops.units')}</>}</span>
      {(() => { const c = sim.contract(v.contractId); if (!c) return null; const tr = shipmentTrace(sim, c);
        return <small data-test="dock-trace">#{c.id.toUpperCase()} · {t('trace.trip', { n: tr.trip, total: tr.trips })} · {t('trace.leftAfter', { n: Math.max(0, tr.remaining - (cargo?.phase === 'unloading' ? cargo.units : 0)) })}</small>; })()}
      <progress aria-label={t(`veh.state.${v.state}` as TKey)} max={1} value={cargo?.progress ?? 0}/>
      <button onClick={() => track(v.id)}>{t('ops.locateVehicle')}</button>
    </article>; })}
    {queue.length > 0 && <h4>{t('ops.queue')}</h4>}
    {queue.map((v, i) => <article key={v.id}>
      <strong>{i + 1}. {tm(vehicleName(v))}</strong>
      {i > 0 && <button onClick={() => { const r = g.prioritizeDepot(depot.id, v.id); setFeedback(r.ok ? t('ops.priorityDone') : tm(r.reason)); }}>{t('ops.priority')}</button>}
    </article>)}
    <hr/>
    <h3>{t('ops.dispatchTitle')}</h3>
    {!job ? <p className="ops-note">{t('ops.noDepotJobs')}</p> : <>
      <label htmlFor="depot-job">{t('ops.job')}</label>
      <select id="depot-job" value={job.id} onChange={e => { setJob(e.target.value); setFeedback(''); }}>
        {jobs.map(c => <option key={c.id} value={c.id}>{building(c.sourceId)} → {building(c.destId)} · {c.quantity} {t(`product.${c.product}` as TKey)}</option>)}
      </select>
      <article>
        <strong>{t(`product.${job.product}` as TKey)} · {job.quantity} {t('ops.units')}</strong>
        <span>{t('ops.jobPay', { amount: money(job.payment) })}</span>
        <span>{t('ops.jobTime', { hours: (job.deadline == null ? job.durationHours : Math.max(0, job.deadline - sim.state.time) / SIM_SECONDS_PER_GAME_HOUR).toFixed(1) })}</span>
      </article>
      {fleet.length > 0 && <><label htmlFor="depot-vehicle">{t('ops.vehicle')}</label>
        <select id="depot-vehicle" value={vehicle?.id ?? ''} onChange={e => { setVehicle(e.target.value); setFeedback(''); }}>
          {fleet.map(v => <option key={v.id} value={v.id}>{tm(vehicleName(v))} · {t(`veh.state.${v.state}` as TKey)}</option>)}
        </select></>}
      {(!vehicle || (check && !check.ok)) && <p className="ops-note">{check && !check.ok ? tm(check.reason) : t('ops.noHomeFleet')}</p>}
      <button className="ops-primary" disabled={!check?.ok} onClick={() => {
        if (!vehicle) return;
        const r = g.dispatchDepot(depot.id, job.id, vehicle.id);
        setFeedback(r.ok ? t('ops.dispatchDone', { vehicle: tm(vehicleName(vehicle)) }) : tm(r.reason));
      }}>{t(job.status === 'open' ? 'ops.acceptAndSend' : 'ops.send')}</button>
    </>}
    {feedback && <p className="ops-note" role="status">{feedback}</p>}
  </div>;
}
