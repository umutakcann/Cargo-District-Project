import { useState } from 'react';
import { Ship, Truck } from './icons';
import { useGame } from './context';
import { t, tm, money, type TKey } from '../i18n';
import { PRODUCTS, type ProductId } from '../config/balance';
import type { Building } from '../sim/types';
import {
  PORT_OPEN_COST, QUAY_CAP, SHIP_CAP, SHIP_DURATION, SHIP_FEE, SHIP_MIN, STAGE_QTY, bestCargo, openPort, portOpenReason,
  quayTotal, sail, sailReason, shipPhase, shipRevenue, stageReason, stageToQuay, transferDuration,
} from '../sim/port';

/** 3.30 · Liman: depo → (kamyon) → rıhtım → (gemi) → teslim. Rakamlar simülasyondan okunur. */
export function PortPanel({ depot }: { depot: Building }) {
  const g = useGame(), sim = g.sim, port = sim.state.port;
  const [product, setProduct] = useState<ProductId>('raw_food');
  const done = () => { g.sfx('build'); g.operationsChanged(); };
  const head = <><small>{t('port.kicker')}</small><h2>{t('port.title')}</h2><p>{t('port.note')}</p></>;
  if (!port) {
    const r = portOpenReason(sim, depot);
    return <div data-test="port-panel">{head}
      <ol className="port-steps"><li>{t('port.step.truck')}</li><li>{t('port.step.quay')}</li><li>{t('port.step.ship')}</li></ol>
      <p>{t('port.terms', { cap: SHIP_CAP, fee: money(SHIP_FEE), h: (SHIP_DURATION / 60).toFixed(0) })}</p>
      <button className="ops-primary" data-test="port-open" disabled={!!r} onClick={() => { if (openPort(sim, depot.id)) done(); }}>{t('port.open')} · {money(PORT_OPEN_COST)}</button>
      {r && <p role="status" className="ops-note">{t(r as TKey)}</p>}
    </div>;
  }
  const home = sim.building(port.depotId);
  if (port.depotId !== depot.id) return <div data-test="port-panel">{head}<p className="ops-note">{t('port.otherDepot', { name: home ? tm(home.name) : '—' })}</p></div>;
  const sr = stageReason(sim, product), sh = sailReason(sim), ph = shipPhase(sim), cargo = bestCargo(port), v = port.voyage;
  const now = sim.state.time;
  return <div data-test="port-panel">{head}
    <div className="port-chain" data-test="port-chain">
      <section><strong><Truck size={20}/>{t('port.step.truck')}</strong>
        <label htmlFor="port-product">{t('ops.cargo')}</label>
        <select id="port-product" value={product} onChange={e => setProduct(e.target.value as ProductId)}>{(Object.keys(PRODUCTS) as ProductId[]).map(p => <option key={p} value={p}>{t(`product.${p}` as TKey)} · {Math.floor(sim.available(depot, p))}</option>)}</select>
        <button className="ops-primary" data-test="port-stage" disabled={!!sr} onClick={() => { if (stageToQuay(sim, product)) done(); }}>{t('port.stage', { n: STAGE_QTY, s: transferDuration(depot) })}</button>
        {sr && <p role="status" className="ops-note">{t(sr as TKey)}</p>}
        {port.transfers.map(tr => <p key={tr.id} data-test="port-transfer"><progress max={tr.duration} value={now - tr.startedAt} aria-label={t('port.step.truck')}/> {tr.amount} {t(`product.${tr.product}` as TKey)} · {Math.max(0, Math.ceil(tr.duration - now + tr.startedAt))} s</p>)}
      </section>
      <section data-test="port-quay"><strong>{t('port.step.quay')}</strong>
        <div className="ops-big">{quayTotal(port)} <small>/ {QUAY_CAP}</small></div>
        {(Object.entries(port.quay) as [ProductId, number][]).map(([p, n]) => <p key={p}>{t(`product.${p}` as TKey)}: <strong>{n}</strong></p>)}
      </section>
      <section data-test="port-ship"><strong><Ship size={20}/>{t('port.step.ship')}</strong>
        <p data-test="port-phase">{t(`port.phase.${ph.phase}` as TKey)}</p>
        {v ? <><progress max={SHIP_DURATION} value={now - v.departAt} aria-label={t('port.step.ship')}/><p>{v.amount} {t(`product.${v.product}` as TKey)} · {t('ops.receipt')}: {money(shipRevenue(v.product, v.amount))} · {Math.max(0, Math.ceil(SHIP_DURATION - now + v.departAt))} s</p></>
          : <><p>{cargo ? `${cargo.amount} ${t(`product.${cargo.product}` as TKey)} → ${money(shipRevenue(cargo.product, cargo.amount))}` : t('port.empty', { n: SHIP_MIN })}</p>
            <button className="ops-primary" data-test="port-sail" disabled={!!sh} onClick={() => { if (sail(sim)) done(); }}>{t('port.sail')} · {money(SHIP_FEE)}</button>
            {sh && <p role="status" className="ops-note">{t(sh as TKey, { n: SHIP_MIN })}</p>}</>}
        <label className="port-auto"><input type="checkbox" checked={port.autoSail} onChange={e => { port.autoSail = e.target.checked; g.operationsChanged(); }}/>{t('port.auto', { n: SHIP_CAP })}</label>
      </section>
    </div>
    <hr/><p>{t('port.voyages')}: {port.voyages} · {t('port.revenue')}: {money(port.revenue)}</p>
  </div>;
}
