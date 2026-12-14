import { findPath } from '../sim/pathfinding';
import { computeTraffic } from '../sim/traffic';
import { ROADS, lineColor } from '../config/city';
import { holdsPackaging } from '../sim/backhaul';
import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, MapPin, Pause, Pencil, Play, Plus, Recycle, Route, Trash2 } from './icons';
import { PRODUCTS, VEHICLE_TYPES, VEHICLE_DELIVERY_SEC, type ProductId, type VehicleTypeId } from '../config/balance';
import { isPlayerOwned, lineDefaults, lineDests, lineProducts, lineSources, validateLine } from '../sim/lines';
import { km, money, signed, t, tm } from '../i18n';
import { canBuyVehicle, vehicleName, vehicleArrivalSeconds } from '../sim/fleet';
import type { Building, DeliveryLine, LineStatus, Vehicle } from '../sim/types';
import { useGame } from './context';
import { ProductIcon } from './ProductIcon';
import { filterVehicles, selectable, type FleetFilter } from '../game/cardView';
import { ActionButton, Sheet, Tabs } from './components';

export function FleetPanel() {
  const game = useGame();
  const sim = game.sim;
  const tab = game.ui.fleetTab;
  const setTab = (x: typeof tab) => game.setFleetTab(x);
  const depots = sim.ownedDepots();
  const [depotId, setDepotId] = useState<string>(depots[0]?.id);
  const depot = sim.building(depotId) ?? depots[0];
  return (
    <Sheet
      title={t('fleet.title')}
      onClose={() => game.setPanel('fleet')}
      tabs={<Tabs value={tab} onChange={setTab} items={[
        { id: 'vehicles', label: t('fleet.tab.vehicles'), count: sim.state.vehicles.length },
        { id: 'lines', label: t('lines.tab'), count: sim.state.lines.length || undefined },
        { id: 'buy', label: t('fleet.tab.buy') },
      ]} />}
    >
      {tab === 'vehicles' && <VehiclesTab />}
      {tab === 'lines' && <LinesTab />}
      {tab === 'buy' && (
        <>
          {depots.length > 1 && (
            <label className="field">
              {t('fleet.homeDepot')}
              <select value={depot?.id} onChange={(e) => setDepotId(e.target.value)}>
                {depots.map((d) => <option key={d.id} value={d.id}>{tm(d.name)} ({sim.vehiclesAt(d).length}/{sim.depotFleetSlots(d)})</option>)}
              </select>
            </label>
          )}
          <div className="buy-grid">
            {(Object.keys(VEHICLE_TYPES) as VehicleTypeId[]).map((ty) => <BuyCard key={ty} type={ty} depot={depot} />)}
          </div>
          <p className="muted small">{t('fleet.costNote')}</p>
        </>
      )}
    </Sheet>
  );
}

/** UI-3 (3.38.0): durum çipleri + çoklu seçim + bekleyen işlere toplu atama. */
function VehiclesTab() {
  const game = useGame();
  const sim = game.sim;
  const [f, setF] = useState<FleetFilter>('all');
  const [sel, setSel] = useState<Set<string> | null>(null);
  const all = sim.state.vehicles;
  const shown = filterVehicles(all, f);
  const waiting = sim.state.contracts.filter((c) => c.status === 'accepted' && !c.vehicleId && !c.internal).length;
  const count = (x: FleetFilter) => filterVehicles(all, x).length;
  const toggle = (id: string) => setSel((cur) => { const n = new Set(cur ?? []); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <>
      {all.length > 1 && (
        <div className="filter-row" role="group" aria-label={t('filter.label')} data-test="fleet-filters">
          {(['all', 'idle', 'busy', 'line'] as FleetFilter[]).filter((x) => x === 'all' || count(x) > 0).map((x) => (
            <button key={x} className={`chip-btn${f === x ? ' on' : ''}`} aria-pressed={f === x} onClick={() => setF(x)} data-test={`fleet-filter-${x}`}>
              {t(`fleet.filter.${x}` as 'fleet.filter.all')} <span className="muted">{count(x)}</span>
            </button>
          ))}
          {!sel && all.some(selectable) && <button className="chip-btn select-btn" onClick={() => setSel(new Set())} data-test="fleet-select">{t('fleet.select')}</button>}
        </div>
      )}
      {sel && (
        <div className="batch-bar" data-test="batch-bar">
          <span className="small"><b>{t('fleet.selectN', { n: sel.size })}</b> · {t('fleet.batchHint', { n: waiting })}</span>
          <div className="btn-row">
            <button className="btn small" onClick={() => setSel(new Set(all.filter((v) => selectable(v) && v.state === 'idle').map((v) => v.id)))} data-test="fleet-select-idle">{t('fleet.selectIdle')}</button>
            <button className="btn small" onClick={() => setSel(null)}>{t('fleet.cancelSelect')}</button>
            <button className="btn small primary" disabled={sel.size === 0 || waiting === 0} onClick={() => { if (game.batchAssign([...sel]) > 0) setSel(null); }} data-test="fleet-batch-assign">{t('fleet.batchAssign')}</button>
          </div>
        </div>
      )}
      <ul className="vehicle-list">
        {all.length === 0 && <p className="empty">{t('fleet.empty')}</p>}
        {shown.map((v) => <VehicleRow key={v.id} v={v} pick={sel && selectable(v) ? { on: sel.has(v.id), toggle: () => toggle(v.id) } : undefined} />)}
      </ul>
    </>
  );
}

function BuyCard({ type, depot }: { type: VehicleTypeId; depot?: Building }) {
  const game = useGame();
  const d = VEHICLE_TYPES[type];
  const chk = canBuyVehicle(game.sim, type, depot);
  const locked = game.sim.level < d.unlockLevel;
  return (
    <div className={`card buy ${locked ? 'locked' : ''}`}>
      <div className="buy-name">{locked && <Lock size={14} aria-hidden />} {t(`vehicle.${type}` as 'vehicle.van')}</div>
      <p className="small muted">{t(`vehicle.${type}.desc` as 'vehicle.van.desc')}</p>
      <dl className="facts compact">
        <div><dt>{t('fleet.capacity')}</dt><dd>{t('contracts.units', { n: d.capacity })}</dd></div>
        <div><dt>{t('fleet.speed')}</dt><dd>{t(d.speed >= 2.2 ? 'fleet.speedHigh' : d.speed >= 1.6 ? 'fleet.speedMid' : 'fleet.speedLow')}</dd></div>
        <div><dt>{t('fleet.perKm')}</dt><dd>{money(d.costPerTile * 5)}</dd></div>
        <div><dt>{t('fleet.daily')}</dt><dd>{money(d.dailyCost)}</dd></div>
        <div><dt>{t('intro318.arrivalLabel')}</dt><dd>{t('intro318.seconds', { s: VEHICLE_DELIVERY_SEC[type] })}</dd></div>
      </dl>
      <ActionButton variant="primary" label={`${t('fleet.buy')} · ${money(d.price)}`} onClick={() => depot && game.buy(type, depot.id)} disabledReason={chk.ok ? null : chk.reason} />
    </div>
  );
}

export function VehicleRow({ v, pick }: { v: Vehicle; pick?: { on: boolean; toggle: () => void } }) {
  const game = useGame();
  const c = game.sim.contract(v.contractId);
  const selected = game.ui.selection?.id === v.id;
  const arrival = vehicleArrivalSeconds(game.sim, v);
  const tone = arrival ? 'go' : stateTone(v.state);
  return (
    <li className={`vehicle-row ${selected ? 'selected' : ''}${pick?.on ? ' picked' : ''}`}>
      {pick && (
        <label className="pick" data-test="fleet-pick">
          <input type="checkbox" checked={pick.on} onChange={pick.toggle} aria-label={tm(vehicleName(v))} />
        </label>
      )}
      <div className="v-main">
        <span className="v-name">{tm(vehicleName(v))}</span>
        <span className={`state-pill t-${tone}`}><span className="state-dot" aria-hidden />{arrival ? t('intro318.arriving', { s: arrival }) : t(`veh.state.${v.state}` as 'veh.state.idle')}</span>
        <span className="muted small">
          {t('fleet.load', { a: v.cargo, b: VEHICLE_TYPES[v.type].capacity })}
          {c ? ` · ${tm(game.sim.building(c.sourceId)!.name)} → ${tm(game.sim.building(c.destId)!.name)}` : ` · ${t('fleet.noTask')}`}
        </span>
        <span className="small">{t('fleet.netLine', { inc: money(v.income), exp: money(v.expense), net: signed(v.income - v.expense), dist: km(v.distance) })}</span>
      </div>
      <button className="btn small" disabled={arrival > 0} title={arrival ? t('intro318.arriving', { s: arrival }) : undefined} onClick={() => { game.setPanel('fleet'); game.selectAndFocus({ type: 'vehicle', id: v.id }); }} aria-label={t('fleet.find')}>
        <MapPin size={16} /> {t('fleet.find')}
      </button>
    </li>
  );
}

export function stateTone(s: Vehicle['state']): 'idle' | 'go' | 'work' | 'stop' {
  if (s === 'idle' || s === 'returning') return 'idle';
  if (s === 'loading' || s === 'unloading' || s === 'collecting') return 'work';
  if (s === 'no_route') return 'stop';
  return 'go';
}

// ---------------------------------------------------------------- dağıtım hatları

const STATUS_TONE: Record<LineStatus, string> = {
  running: 'running', paused: 'paused', waitingStock: 'warn', destFull: '', noRoute: 'warn', noVehicle: 'warn', vehicleBusy: 'warn', missing: 'warn', backhaul: 'running',
};

function LinesTab() {
  const game = useGame();
  const sim = game.sim;
  if (game.ui.lineEdit) return <LineEditor />;
  return (
    <div className="lines">
      <p className="small muted">{t('lines.intro')}</p>
      <div className="btn-row">
        <button className="btn primary" onClick={() => game.startLineTool()} data-test="line-map" disabled={!lineProducts(sim).length}>
          <Route size={16} aria-hidden /> {t('lines.newMap')}
        </button>
        <button className="btn" onClick={() => game.openLineEditor()} data-test="line-new" disabled={!lineProducts(sim).length}>
          <Plus size={16} aria-hidden /> {t('lines.new')}
        </button>
        <button className="btn" onClick={() => game.setShowLines(!game.ui.showLines)} aria-pressed={game.ui.showLines} data-test="lines-toggle-panel">
          {game.ui.showLines ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />} {t(game.ui.showLines ? 'lines.hide' : 'lines.show')}
        </button>
      </div>
      {!lineProducts(sim).length && <p className="reason">{t('lines.needDest')}</p>}
      <ul className="line-list">
        {sim.state.lines.map((l) => {
          const src = sim.building(l.sourceId), dst = sim.building(l.destId), v = sim.vehicle(l.vehicleId);
          return (
            <li key={l.id} className="line-card" data-test="line-card">
              <div className="line-head">
                <b><span className="line-swatch" style={{ background: `#${lineColor(l.num).toString(16).padStart(6, '0')}` }} aria-hidden /> {t('lines.name', { n: l.num })}</b>
                <span className={`line-status ${STATUS_TONE[l.status]}`}>{t(`lines.st.${l.status}` as 'lines.st.running')}</span>
              </div>
              <div className="line-route">
                <ProductIcon product={l.product} />
                {src ? tm(src.name) : '—'} <ArrowRight size={14} aria-hidden /> {dst ? tm(dst.name) : '—'}
              </div>
              <div className="small muted">{v ? tm(vehicleName(v)) : t('lines.noVehicle')} · {t('lines.stats', { trips: l.trips, moved: Math.round(l.moved) })}</div>
              <LineFix l={l} />
              <BackhaulRow l={l} />
              <div className="btn-row">
                <button className="btn small" onClick={() => game.toggleLine(l.id)}>{l.active ? <><Pause size={14} /> {t('lines.pause')}</> : <><Play size={14} /> {t('lines.run')}</>}</button>
                <button className="btn small" onClick={() => game.openLineEditor(null, l.id)}><Pencil size={14} /> {t('lines.edit')}</button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function LineEditor() {
  const game = useGame();
  const sim = game.sim;
  const e = game.ui.lineEdit!;
  const d = e.draft;
  const products = lineProducts(sim);
  const sources = lineSources(sim, d.product).filter((b) => b.id !== d.destId);
  const dests = lineDests(sim, d.product).filter((b) => b.id !== d.sourceId);
  const vehicles = sim.state.vehicles.filter((v) => !v.lineId || v.lineId === e.id);
  const chk = validateLine(sim, d, e.id ?? undefined);
  const src = sim.building(d.sourceId);
  const paid = src && !isPlayerOwned(src);
  const num = (k: 'maxLoad' | 'targetStock' | 'minLoad', label: string, max: number) => (
    <label className="field">{label}
      <input type="number" min={1} max={max} value={d[k]} onChange={(ev) => game.editLineDraft({ [k]: Math.max(1, Math.min(max, Math.round(Number(ev.target.value) || 1))) })} />
    </label>
  );
  return (
    <form className="line-form" onSubmit={(ev) => { ev.preventDefault(); game.saveLine(); }}>
      <h3 className="section-title">{e.id ? t('lines.editTitle') : t('lines.newTitle')}</h3>
      <label className="field">{t('lines.product')}
        <select value={d.product} onChange={(ev) => game.editLineDraft({ ...lineDefaults(sim, null, ev.target.value as ProductId), vehicleId: d.vehicleId })}>
          {products.map((p) => <option key={p} value={p}>{t(`product.${p}` as 'product.goods')}</option>)}
        </select>
      </label>
      <label className="field">{t('lines.source')}
        <select value={d.sourceId} onChange={(ev) => game.editLineDraft({ sourceId: ev.target.value })} data-test="line-source">
          {sources.map((b) => <option key={b.id} value={b.id}>{tm(b.name)} · {t('lines.has', { n: sim.available(b, d.product) })}{isPlayerOwned(b) ? '' : ` · ${t('lines.buys')}`}</option>)}
        </select>
      </label>
      <label className="field">{t('lines.dest')}
        <select value={d.destId} onChange={(ev) => game.editLineDraft({ destId: ev.target.value })} data-test="line-dest">
          {dests.map((b) => <option key={b.id} value={b.id}>{tm(b.name)}</option>)}
        </select>
      </label>
      <label className="field">{t('lines.vehicle')}
        <select value={d.vehicleId ?? ''} onChange={(ev) => {
          const v = sim.vehicle(ev.target.value);
          game.editLineDraft({ vehicleId: ev.target.value || null, maxLoad: v ? Math.min(d.maxLoad, VEHICLE_TYPES[v.type].capacity) || VEHICLE_TYPES[v.type].capacity : d.maxLoad });
        }} data-test="line-vehicle">
          <option value="">{t('lines.noVehicle')}</option>
          {vehicles.map((v) => <option key={v.id} value={v.id}>{tm(vehicleName(v))} · {VEHICLE_TYPES[v.type].capacity} {t('lines.units')}{v.contractId ? ` · ${t('lines.busyNow')}` : ''}</option>)}
        </select>
      </label>
      <div className="row2">
        {num('maxLoad', t('lines.maxLoad'), 200)}
        {num('targetStock', t('lines.target'), 300)}
        {num('minLoad', t('lines.minLoad'), 200)}
      </div>
      {dests.find((b) => b.id === d.destId && b.builtBy === 'player' && (b.kind === 'market' || b.kind === 'fun')) && (
        <label className="check-field"><input type="checkbox" checked={!!d.backhaul} onChange={(ev) => game.editLineDraft({ backhaul: ev.target.checked })} /> {t('lines.backhaul')}</label>
      )}
      <p className="line-econ">{paid ? t('lines.econBuy', { p: PRODUCTS[d.product].unitValue }) : t('lines.econFree')} {t('lines.econNote')}</p>
      {!chk.ok && <p className="reason">{tm(chk.reason)}</p>}
      <div className="btn-row">
        <button type="button" className="btn" onClick={() => game.cancelLineEdit()}>{t('common.cancel')}</button>
        {e.id && <button type="button" className="btn danger" onClick={() => game.removeLine(e.id!)}><Trash2 size={14} /> {t('lines.delete')}</button>}
        <button type="submit" className="btn primary" disabled={!chk.ok} data-test="line-save">{t('lines.save')}</button>
      </div>
    </form>
  );
}

/** Hat sorununa uygun çözüm düğmesi: ilgili ekrana götürür, hiçbir şeyi kendiliğinden satın almaz. */
function LineFix({ l }: { l: DeliveryLine }) {
  const game = useGame();
  const dst = game.sim.building(l.destId);
  const src = game.sim.building(l.sourceId);
  let text = '', action = '', run: (() => void) | null = null;
  if (l.status === 'destFull' && dst?.kind === 'depot') { text = t('issue.depotFull'); action = t('issue.inspectDepot'); run = () => game.selectAndFocus({ type: 'building', id: dst.id }); }
  else if (l.status === 'noVehicle' || l.status === 'vehicleBusy') { text = t(`lines.st.${l.status}` as 'lines.st.noVehicle'); action = l.status === 'noVehicle' ? t('lines.pickVehicle') : t('issue.openFleet'); run = () => (l.status === 'noVehicle' ? game.openLineEditor(null, l.id) : game.setFleetTab('vehicles')); }
  else if (l.status === 'noRoute') { text = t('issue.noRoad'); action = t('issue.openRoad'); run = () => { game.setPanel('fleet'); game.setTool({ kind: 'road', road: 'local', a: null, b: null, flip: false }); }; }
  else if (l.status === 'waitingStock' && src) { text = t('lines.st.waitingStock'); action = t('issue.inspectSource'); run = () => game.selectAndFocus({ type: 'building', id: src.id }); }
  else if (src && dst) {
    // trafik: hat güzergâhı akşam yoğunluğunda tıkalı hücreden geçiyor mu?
    const sim = game.sim;
    const path = findPath(sim.map, src.access, dst.access);
    if (path) {
      const peak = computeTraffic(sim.map, sim.state.buildings, 18);
      const n = path.filter((p) => peak.factor[p.y * sim.map.size + p.x] < 0.999).length;
      if (n > 0) {
        text = t('lines.jam', { n });
        const canUp = sim.level >= ROADS.main.unlockLevel;
        action = canUp ? t('lines.jamFix') : t('issue.openRoad');
        run = () => game.setTool(canUp ? { kind: 'upgrade', a: null, b: null, flip: false } : { kind: 'road', road: 'local', a: null, b: null, flip: false });
      }
    }
  }
  if (!run) return null;
  return (
    <div className="issue">
      <span className="issue-text">{text}</span>
      <button className="btn small" onClick={run}>{action}</button>
    </div>
  );
}

/** v1.8 dönüş yükü satırı: aç/kapat, sonuçlar ve son seferde neden alınmadığı */
function BackhaulRow({ l }: { l: DeliveryLine }) {
  const game = useGame();
  const dst = game.sim.building(l.destId);
  if (!holdsPackaging(dst)) return null;
  const v = game.sim.vehicle(l.vehicleId);
  return (
    <div className="back-row" data-test="back-row">
      <label className="check-field small"><input type="checkbox" checked={!!l.backhaul} onChange={(ev) => game.setLineBackhaul(l.id, ev.target.checked)} data-test="back-toggle" /> <Recycle size={14} aria-hidden /> {t('lines.backhaul')}</label>
      {l.backhaul && <span className="small muted">{t('lines.backStats', { trips: l.backTrips ?? 0, n: Math.round(l.backUnits ?? 0), income: money(Math.round(l.backIncome ?? 0)) })} · {t('lines.backWaiting', { n: Math.floor(dst!.packaging ?? 0) })}</span>}
      {l.backhaul && v?.back && <span className="small ok-text">{t(v.back.loaded ? 'lines.backCarrying' : 'lines.backLoading', { n: v.back.amount })}</span>}
      {l.backhaul && !v?.back && l.backSkip && <span className="small warn-text">{t('lines.backSkipped')}: {tm(l.backSkip)}</span>}
    </div>
  );
}
