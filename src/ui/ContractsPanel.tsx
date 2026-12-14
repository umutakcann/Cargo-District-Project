import { contractReceipt } from '../sim/receipt';
import { ResidentTag } from './Residents';
import { ShipmentTrace } from './LivingDistrict';
import { useEffect, useState, type ReactNode } from 'react';
import { deliveryIntroOn } from '../sim/deliveryIntro';
import { Star as Sparkles } from './icons';
import { weekThemeDaysLeft } from '../game/weekTheme';
import { contractNet, filterContracts, jobLength, NO_FILTER, productsIn, type ContractFilter } from '../game/cardView';
import type { ProductId } from '../config/balance';
import { ArrowRight, ChevronDown, Clock, Gift, Package, RefreshCw, Route, Zap } from './icons';
import { BUSINESS_DEFS, CONTRACTS, PRODUCTS, REWARDS, SIM_SECONDS_PER_GAME_HOUR, VEHICLE_TYPES, type VehicleTypeId } from '../config/balance';
import { duration, hours, km, money, signed, t, tm } from '../i18n';

/** Süre tahmini: rampa sırası belirsizse aralık olarak (ör. "2 sa – 3 sa") gösterilir. */
function hoursRange(e: { hours: number; hoursMax: number; uncertain: boolean }) {
  if (!e.uncertain || e.hoursMax - e.hours < 0.05) return hours(e.hours);
  return t('contracts.hoursRange', { min: hours(e.hours), max: hours(e.hoursMax) });
}
import { canAccept, canAssign, canClaimSponsor, estimate, offerFlow, recommendVehicleType, sponsorAmount } from '../sim/contracts';
import { vehicleName, vehicleArrivalSeconds } from '../sim/fleet';
import type { Contract } from '../sim/types';
import { useGame } from './context';
import { DailyOrders } from './Economy36';
import { ActionButton, Sheet, Tabs } from './components';

type Tab = 'open' | 'active' | 'history';

/** 3.11 erken teslim sınırı (oyun saati): par × earlyParMul, en çok sürenin yarısı. Par'sız eski işlerde sürenin payı. */
function earlyHours(c: Contract): number | null {
  if (c.durationHours <= 0) return null;
  const lim = c.parHours !== undefined ? c.parHours * CONTRACTS.earlyParMul : c.durationHours * CONTRACTS.earlyRatio;
  return Math.max(0.1, Math.min(lim, c.durationHours * 0.5));
}

/** 3.11 şehir ile iş akışı arasındaki bağ görünür olsun: nüfus → açık teklif sınırı ve yeni teklif aralığı. */
function CityFlow() {
  const game = useGame();
  const f = offerFlow(game.sim);
  return (
    <p className="city-flow small" data-test="city-flow">
      {t('contracts.cityFlow', { pop: f.pop, max: f.maxOpen, every: hours(f.interval / SIM_SECONDS_PER_GAME_HOUR) })}
      {' · '}
      <span className="muted">{f.nextAt !== null ? t('contracts.cityNext', { n: f.nextAt }) : t('contracts.cityMax')}</span>
    </p>
  );
}

export function ContractsPanel() {
  const game = useGame();
  const [tab, setTab] = useState<Tab>(() => { const h = game.ui.contractsTabHint; game.ui.contractsTabHint = undefined; return h ?? 'open'; });
  const cs = game.sim.state.contracts;
  const lists: Record<Tab, Contract[]> = {
    open: cs.filter((c) => c.status === 'open'),
    active: cs.filter((c) => c.status === 'accepted' || c.status === 'in_transit'),
    history: cs.filter((c) => c.status === 'completed' || c.status === 'failed').slice().reverse().slice(0, 15),
  };
  const lastDelivery = cs.filter(c => !c.internal && c.status === 'completed').reduce<Contract | null>((last, c) => !last || (c.finishedAt ?? 0) > (last.finishedAt ?? 0) ? c : last, null);
  // 3.24: rehberli ilk teslimatta kabul edilen iş kendiliğinden Aktif sekmesinde açılır (araç ataması tek ekranda)
  const introAccepted = deliveryIntroOn(game.sim.state) && game.sim.state.tutorial.active && lists.active.some((c) => c.status === 'accepted');
  useEffect(() => { if (introAccepted && tab === 'open') setTab('active'); }, [introAccepted]);
  const [filter, setFilter] = useState<ContractFilter>(NO_FILTER);
  const shown = tab === 'history' ? lists.history : filterContracts(game.sim, lists[tab], filter);
  const refresh = game.rewardedStatus('refresh_offers');
  const left = REWARDS.refreshPerDay - game.sim.state.progress.refreshesToday;
  return (
    <Sheet
      title={t('contracts.title')}
      onClose={() => game.setPanel('contracts')}
      tabs={<Tabs value={tab} onChange={setTab} items={[
        { id: 'open', label: t('contracts.tab.open'), count: lists.open.length },
        { id: 'active', label: t('contracts.tab.active'), count: lists.active.length },
        { id: 'history', label: t('contracts.tab.history') },
      ]} />}
    >
      {tab !== 'history' && lastDelivery && <DeliveryReceipt c={lastDelivery} />}
      {tab === 'open' && game.sim.state.smallStart && game.sim.state.progress.totalDeliveries === 0 && <p className="card small">{t('intro318.flow')}</p>}
      {tab === 'open' && <WeekThemeBanner />}
      {tab === 'open' && <CityFlow />}
      {tab === 'open' && <DailyOrders />}
      {tab === 'open' && game.commerceEnabled && (
        <div className="refresh-row">
          <span className="muted small">{t('contracts.refreshHint', { n: Math.max(0, left) })}</span>
          <button className="btn small ghost" disabled={left <= 0} onClick={() => game.openRewarded('refresh_offers')} title={!refresh.ok ? tm(refresh.reason) : ''}>
            <RefreshCw size={14} /> {t('contracts.refresh')}
          </button>
        </div>
      )}
      {tab !== 'history' && lists[tab].length > 1 && <FilterChips list={lists[tab]} f={filter} set={setFilter} />}
      {lists[tab].length === 0 && <p className="empty">{t(`contracts.empty.${tab}` as 'contracts.empty.open')}</p>}
      {lists[tab].length > 0 && shown.length === 0 && (
        <p className="empty" data-test="filter-empty">{t('filter.none')} <button className="btn small" onClick={() => setFilter(NO_FILTER)}>{t('filter.clear')}</button></p>
      )}
      {shown.map((c) => <ContractCard key={c.id} c={c} />)}
    </Sheet>
  );
}

/** UI-3 (3.38.0): ürün / mesafe / kâr çipleri. Seçili çip yeniden dokununca kalkar. */
function FilterChips({ list, f, set }: { list: Contract[]; f: ContractFilter; set: (f: ContractFilter) => void }) {
  const prods = productsIn(list);
  const chip = <K extends keyof ContractFilter>(dim: K, val: ContractFilter[K], label: ReactNode, test: string) => {
    const on = f[dim] === val;
    return (
      <button key={test} className={`chip-btn${on ? ' on' : ''}`} aria-pressed={on} data-test={`filter-${test}`}
        onClick={() => set({ ...f, [dim]: on ? 'all' : val })}>{label}</button>
    );
  };
  return (
    <div className="filter-row" role="group" aria-label={t('filter.label')} data-test="contract-filters">
      {prods.length > 1 && prods.map((p: ProductId) => chip('product', p, <><span className="dot" style={{ background: PRODUCTS[p].color }} />{t(`product.${p}` as 'product.goods')}</>, `p-${p}`))}
      {chip('dist', 'near', t('filter.near'), 'near')}
      {chip('dist', 'far', t('filter.far'), 'far')}
      {chip('profit', 'gain', t('filter.gain'), 'gain')}
    </div>
  );
}

function KindBadge({ c }: { c: Contract }) {
  const game = useGame();
  const dst = game.sim.building(c.destId)!;
  return (
    <>
      {c.internal && <span className="badge internal">{t('contracts.internal')}</span>}
      {c.kind === 'express' && <span className="badge express"><Zap size={12} aria-hidden /> {t('kind.express')}</span>}
      {c.kind === 'bulk' && <span className="badge bulk">{t('kind.bulk')}</span>}
      {BUSINESS_DEFS[dst.kind].premium && <span className="badge premium">{t('kind.premium')}</span>}
    </>
  );
}

/** CANLI-1 (3.37.0): haftalık tema bandı (Günün Rotası'nda yok). */
function WeekThemeBanner() {
  const game = useGame();
  const th = game.weekTheme();
  if (!th) return null;
  return (
    <div className="card week-theme" data-test="week-theme">
      <strong><Sparkles size={16} aria-hidden /> {t('week.title', { name: t(`week.${th.id}` as 'week.harvest') })}</strong>
      <span className="small">{t('week.body', { product: t(`product.${th.product}` as 'product.goods'), pct: Math.round((th.mul - 1) * 100), days: weekThemeDaysLeft(game.todayKey()) })}</span>
    </div>
  );
}

function ContractCard({ c }: { c: Contract }) {
  const game = useGame();
  const sim = game.sim;
  const src = sim.building(c.sourceId)!;
  const dst = sim.building(c.destId)!;
  const now = sim.state.time;
  return (
    <article className={`card contract s-${c.status}${c.residentId ? ' from-resident' : ''}`}>
      {c.residentId && <ResidentTag residentId={c.residentId} />}
      <div className="card-row">
        <span className="chip"><span className="dot" style={{ background: PRODUCTS[c.product].color }} />{t(`product.${c.product}` as 'product.goods')}</span>
        <span className="qty"><Package size={14} aria-hidden /> {t('contracts.units', { n: c.quantity })}</span>
        <KindBadge c={c} />
        {c.status === 'open' && !c.internal && game.weekTheme()?.product === c.product && <span className="chip week-tag" data-test="week-tag"><Sparkles size={12} aria-hidden /> {t('week.tag', { pct: Math.round((game.weekTheme()!.mul - 1) * 100) })}</span>}
        <span className={`status-tag st-${c.status}`}>{t(`cstatus.${c.status}` as 'cstatus.open')}</span>
      </div>
      <div className="route-line">
        <button className="link-btn strong" onClick={() => game.selectAndFocus({ type: 'building', id: src.id })}>{tm(src.name)}</button>
        <ArrowRight size={14} aria-hidden />
        <button className="link-btn strong" onClick={() => game.selectAndFocus({ type: 'building', id: dst.id })}>{tm(dst.name)}</button>
      </div>
      {c.status === 'in_transit' && <ShipmentTrace contract={c} />}
      {(dst.kind === 'depot' || src.kind === 'depot') && <p className="note">{t(dst.kind === 'depot' ? 'contracts.toDepot' : 'contracts.fromDepot')}</p>}
      {c.internal && <p className="note">{t('contracts.internalNote')}</p>}
      <NetLine c={c} />
      <details className="card-more">
        <summary>{t('contracts.details')}</summary>
        <dl className="facts">
          {!c.internal && <div><dt>{t('contracts.pay')}</dt><dd className="pos">{money(c.payment)}</dd></div>}
          {!c.internal && <div><dt>{t('contracts.penalty')}</dt><dd className="neg">{money(c.penalty)}</dd></div>}
          <div>
            <dt><Clock size={12} aria-hidden /> {c.status === 'open' || c.finishedAt !== null ? t('contracts.duration') : t('contracts.timeLeft')}</dt>
            <dd>{c.internal ? '—' : c.status === 'open' || c.deadline === null || c.finishedAt !== null ? hours(c.durationHours) : duration(c.deadline - now)}</dd>
          </div>
          <div><dt><Route size={12} aria-hidden /> {t('contracts.distance')}</dt><dd>{km(c.routeTiles)}</dd></div>
          {/* 3.11 erken teslim hedefi görünür: bu sürede biterse +%15 */}
          {!c.internal && earlyHours(c) !== null && (c.status === 'open' || c.status === 'accepted' || c.status === 'in_transit') && (
            <div data-test="early-target"><dt><Zap size={12} aria-hidden /> {t('contracts.earlyTarget')}</dt><dd className="pos">{hours(earlyHours(c)!)}</dd></div>
          )}
        </dl>
      </details>
      {c.status === 'open' && <OpenActions c={c} />}
      {c.status === 'accepted' && <AssignList c={c} />}
      {c.status === 'in_transit' && <TransitInfo c={c} />}
      {(c.status === 'completed' || c.status === 'failed') && <Outcome c={c} />}
    </article>
  );
}

/** UI-3 (3.38.0): kart başına tek sayı satırı — net kâr; yanında süre, mesafe ve kısa/uzun etiketi. */
function NetLine({ c }: { c: Contract }) {
  const game = useGame();
  const net = contractNet(game.sim, c);
  const done = c.status === 'completed' || c.status === 'failed';
  const live = c.status === 'accepted' || c.status === 'in_transit';
  return (
    <p className="net-line" data-test="net-line">
      {net !== null && <><span className="muted small">{t(done ? 'contracts.netActual' : 'contracts.netEst')}</span> <b className={net >= 0 ? 'pos' : 'neg'}>{signed(net)}</b></>}
      <span className="muted small">
        {net !== null ? ' · ' : ''}<Clock size={12} aria-hidden /> {live && c.deadline !== null ? duration(c.deadline - game.sim.state.time) : hours(c.durationHours)}
        {' · '}<Route size={12} aria-hidden /> {km(c.routeTiles)}
      </span>
      {!c.internal && !done && <span className={`badge len-${jobLength(c)}`} data-test="job-length">{t(jobLength(c) === 'short' ? 'contracts.short' : 'contracts.long')}</span>}
    </p>
  );
}

function Recommendation({ c }: { c: Contract }) {
  const game = useGame();
  const [open, setOpen] = useState(false);
  const rec = recommendVehicleType(game.sim, c);
  const types = Array.from(new Set(game.sim.state.vehicles.map((v) => v.type)));
  if (!types.length) types.push('van');
  const e = rec ? estimate(game.sim, c, rec) : null;
  return (
    <div className="recommend">
      <button className="rec-line" onClick={() => setOpen(!open)} aria-expanded={open}>
        {rec && e ? (
          <span>{t('contracts.recommend', { vehicle: t(`vehicle.${rec}` as 'vehicle.van'), trips: e.trips })} · {t('contracts.estProfit')} <b className={e.profit >= 0 ? 'pos' : 'neg'}>{signed(e.profit)}</b></span>
        ) : (
          <span className="reason inline">{t('contracts.noFit')}</span>
        )}
        <ChevronDown size={16} className={open ? 'flip' : ''} aria-hidden />
      </button>
      {open && (
        <table className="est-table">
          <caption>{t('contracts.estCaption')}</caption>
          <thead><tr><th>{t('contracts.vehicle')}</th><th>{t('contracts.trips')}</th><th>{t('contracts.cost')}</th><th>{t('contracts.profit')}</th><th>{t('contracts.time')}</th></tr></thead>
          <tbody>
            {(types as VehicleTypeId[]).map((ty) => {
              const x = estimate(game.sim, c, ty);
              return (
                <tr key={ty}>
                  <td>{t(`vehicle.${ty}` as 'vehicle.van')}</td>
                  <td>{x.trips}</td>
                  <td>{money(x.cost)}</td>
                  <td className={x.profit >= 0 ? 'pos' : 'neg'}>{signed(x.profit)}</td>
                  <td>{hoursRange(x)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

function OpenActions({ c }: { c: Contract }) {
  const game = useGame();
  const chk = canAccept(game.sim, c);
  return (
    <>
      <Recommendation c={c} />
      <div className="card-actions primary-right">
        <span className="muted small">{t('contracts.expiresIn', { time: duration(c.expiresAt - game.sim.state.time) })}</span>
        <ActionButton variant="primary" dataTest="contract-accept" label={t('contracts.accept')} onClick={() => game.accept(c.id)} disabledReason={chk.ok ? null : chk.reason} />
      </div>
    </>
  );
}

function AssignList({ c }: { c: Contract }) {
  const game = useGame();
  const sim = game.sim;
  const rec = recommendVehicleType(sim, c);
  const vehicles = sim.state.vehicles.slice().sort((a, b) => {
    const ok = (v: typeof a) => (canAssign(sim, c, v).ok ? 0 : 1);
    return ok(a) - ok(b) || (a.type === rec ? -1 : 0) - (b.type === rec ? -1 : 0);
  });
  return (
    <div className="assign">
      <p className="assign-title">{t('contracts.assignTitle')}</p>
      {vehicles.length === 0 && <p className="reason">{t('contracts.noVehicles')}</p>}
      <ul>
        {vehicles.map((v) => {
          const chk = canAssign(sim, c, v);
          const e = estimate(sim, c, v.type, v);
          return (
            <li key={v.id} className={chk.ok ? '' : 'disabled'}>
              <div className="assign-main">
                <span className="assign-name">{tm(vehicleName(v))} {v.type === rec && chk.ok && <span className="badge rec">{t('contracts.recommended')}</span>}</span>
                <span className="muted small">{vehicleArrivalSeconds(sim, v) > 0 ? t('intro318.arriving', { s: vehicleArrivalSeconds(sim, v) }) : t(`veh.state.${v.state}` as 'veh.state.idle')} · {t('contracts.units', { n: VEHICLE_TYPES[v.type].capacity })}</span>
                {chk.ok ? (
                  <span className="small">{t('contracts.tripsN', { n: e.trips })} · {t('contracts.cost')} {money(e.cost)} · {t('contracts.profit')} <b className={e.profit >= 0 ? 'pos' : 'neg'}>{signed(e.profit)}</b> · {hoursRange(e)}</span>
                ) : (
                  <span className="reason inline">{tm(chk.reason)}</span>
                )}
              </div>
              <button className="btn small primary" data-test="assign-btn" disabled={!chk.ok} onClick={() => game.assign(c.id, v.id)}>{t('contracts.assign')}</button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TransitInfo({ c }: { c: Contract }) {
  const game = useGame();
  const v = game.sim.vehicle(c.vehicleId);
  return (
    <div className="transit">
      <div className="progress" role="progressbar" aria-valuenow={c.delivered} aria-valuemax={c.quantity} aria-label={t('contracts.delivered')}>
        <span className="progress-loaded" style={{ width: `${(c.loaded / c.quantity) * 100}%` }} />
        <span className="progress-fill" style={{ width: `${(c.delivered / c.quantity) * 100}%` }} />
      </div>
      <div className="card-row small between">
        <span>{t('contracts.deliveredN', { a: c.delivered, b: c.quantity })}</span>
        <span className="muted">{t('contracts.loadedN', { n: c.loaded })}</span>
      </div>
      {v && (
        <div className="card-actions">
          <span className="small">{tm(vehicleName(v))} · {t(`veh.state.${v.state}` as 'veh.state.idle')}</span>
          <button className="btn small" data-test="follow-btn" onClick={() => { game.setPanel('contracts'); game.selectAndFocus({ type: 'vehicle', id: v.id }); game.follow(v.id); }}>{t('veh.follow')}</button>
        </div>
      )}
      {c.estimate && <p className="small muted">{t('contracts.costSoFar', { est: money(c.estimate.cost), act: money(c.actualCost) })}</p>}
    </div>
  );
}

function DeliveryReceipt({ c }: { c: Contract }) {
  const r = contractReceipt(c);
  return <section className="card delivery-receipt" data-test="delivery-receipt" aria-label={t('intro318.receipt')}>
    <h3>{t('intro318.receipt')}</h3>
    <dl className="facts compact">
      <div><dt>{t('intro318.payment')}</dt><dd>{money(r.payment)}</dd></div>
      <div><dt>{t('intro318.bonus')}</dt><dd>{money(r.bonus)}</dd></div>
      <div><dt>{t('intro318.cost')}</dt><dd>{money(r.cost)}</dd></div>
      <div><dt>{t('intro318.net')}</dt><dd className={r.net >= 0 ? 'pos' : 'neg'}>{signed(r.net)}</dd></div>
    </dl>
    <p className="small muted">{t('intro318.costNote')}</p>
  </section>;
}

function Outcome({ c }: { c: Contract }) {
  const game = useGame();
  const failed = c.status === 'failed';
  const actualProfit = c.actualRevenue - c.actualCost - (failed ? c.penalty : 0);
  const sponsor = canClaimSponsor(game.sim, c);
  return (
    <>
      <table className="est-table outcome">
        <thead><tr><th></th><th>{t('contracts.estimate')}</th><th>{t('contracts.actual')}</th></tr></thead>
        <tbody>
          <tr><td>{t('contracts.revenue')}</td><td>{money(c.payment)}</td><td>{money(c.actualRevenue)}</td></tr>
          <tr><td>{t('contracts.cost')}</td><td>{c.estimate ? money(c.estimate.cost) : '—'}</td><td>{money(c.actualCost + (failed ? c.penalty : 0))}</td></tr>
          <tr><td>{t('contracts.profit')}</td><td>{c.estimate ? signed(c.estimate.profit) : '—'}</td><td className={actualProfit >= 0 ? 'pos' : 'neg'}>{signed(actualProfit)}</td></tr>
        </tbody>
      </table>
      {!failed && !c.internal && <DeliveryReceipt c={c} />}
      {c.early && <p className="small pos">{t('contracts.earlyDone')}</p>}
      {c.xpGained > 0 && <p className="small muted">{t('contracts.xpGained', { xp: c.xpGained })}</p>}
      {c.liquidated > 0 && <p className="reason">{t('contracts.liquidated', { n: c.liquidated })}</p>}
      {sponsor.ok && game.commerceEnabled && (
        <button className="btn small ghost sponsor" onClick={() => game.openRewarded('sponsor_bonus', c.id)}>
          <Gift size={14} /> {t('sponsor.button', { amount: money(sponsorAmount(c)) })}
        </button>
      )}
      {c.sponsorClaimed && c.status === 'completed' && <p className="small muted">{t('sponsor.claimed')}</p>}
    </>
  );
}
