import { ShipmentJourney } from './LivingDistrict';
import { DepotWorksCard } from './DepotWorksCard';
import { depotWorkSpec } from '../sim/depotWorks';
import { Recycle, ArrowUpRight, CircleCheck, CircleX, Crosshair, Flame, House, Lock, Move, Smile, Sprout, Truck, Users, Warehouse, Wrench } from './icons';
import { BUILDS, FRESH, FUN, HOUSING, PACKAGING, RETAIL, type BuildDefId, type ServiceId } from '../config/city';
import { houseCap, houseLevel, isService, missingFor, repairInfo } from '../sim/services';
import type { ServiceKind } from '../sim/types';
import { growthProgress, maxStockOf } from '../sim/growth';
import { BUSINESS_DEFS, DEPOT, PRODUCTS, VEHICLE_RESALE_RATIO, VEHICLE_TYPES, type ProductId } from '../config/balance';
import { km, money, signed, t, tm } from '../i18n';
import { upgradeInfo } from '../sim/build';
import { bridgeStartInfo, cancelInfo, demolishInfo, moveInfo, siteActivity, siteInbound, siteStage, siteSupply } from '../sim/city';
import { dockInfo } from '../sim/contracts';
import { congestionAt, pathTraffic } from '../sim/traffic';
import { canSellVehicle, vehicleName } from '../sim/fleet';
import type { Building, Vehicle } from '../sim/types';
import type { Sim } from '../sim/sim';
import { useGame } from './context';
import { DistrictCard, PackagingRow } from './DistrictCard';
import { districtOf } from '../sim/identity';
import { buildLock as buildLockImpl } from '../sim/services';
import { ActionButton, Bar, Sheet } from './components';
import { VehicleRow, stateTone } from './FleetPanel';
import { BUILDING_THEMES, LIVERIES } from '../config/cosmetics';
import { cancelUpgradeInfo, upgradeReady, upgradeStage, upgradeSupply } from '../sim/upgrade';
import { buildingActions } from '../game/actions';

export function InfoPanel() {
  const game = useGame();
  const sel = game.ui.selection;
  if (!sel || game.ui.mode === 'build') return null;
  if (sel.type === 'vehicle') {
    const v = game.sim.vehicle(sel.id);
    return v ? <VehicleInfo v={v} /> : null;
  }
  const b = game.sim.building(sel.id);
  // v2.0: oyuncu binalarında bilgi kartı işlem menüsündeki "Bilgi" ile açılır
  if (!game.ui.infoOpen) return null;
  if (b?.kind === 'site') return <SiteInfo b={b} />;
  if (b?.kind === 'bridge') return <BridgeInfo b={b} />;
  if (b?.kind === 'plaza') return <PlazaInfo b={b} />;
  return b ? <BuildingInfo b={b} /> : null;
}

function BuildingInfo({ b }: { b: Building }) {
  const game = useGame();
  const sim = game.sim;
  const def = BUSINESS_DEFS[b.kind];
  const locked = !sim.isUnlocked(b);
  const products: ProductId[] = (['raw_food', 'processed_food', 'goods', 'materials'] as ProductId[]).filter((p) => b.stock[p] !== undefined || def.produces === p || def.consumes === p);
  const related = sim.state.contracts.filter((c) => (c.sourceId === b.id || c.destId === b.id) && (c.status === 'open' || c.status === 'accepted' || c.status === 'in_transit'));
  return (
    <Sheet side="right" title={tm(b.name)} onClose={() => game.closeInfo()}>
      <p className="muted small">{b.owned ? t('info.yourDepot') : t(`bkind.${b.kind}` as 'bkind.farm')}</p>
      {locked && <p className="reason"><Lock size={12} aria-hidden /> {b.district === 'east' ? t('info.lockedBridge') : t('info.locked', { level: def.unlockLevel ?? 1 })}</p>}
      {b.kind !== 'depot' && b.kind !== 'house' && !(b.kind === 'market' && b.builtBy) && !isService(b.kind) && <p className="small">{t(`bdesc.${b.kind}` as 'bdesc.farm', { rate: def.productionPerHour ?? def.consumptionPerHour ?? 0 })}</p>}
      {b.kind === 'house' && <HouseDetails b={b} />}
      {b.kind === 'market' && b.builtBy && <PlayerMarketDetails b={b} />}
      {isService(b.kind) && <ServiceDetails b={b} />}
      {b.builtBy && !sim.connected(b.access) && (
        <Issue title={t('issue.noRoad')} text={t('issue.noRoadText')} action={t('issue.openRoad')} onAction={() => { game.select(null); game.setTool({ kind: 'road', road: 'local', a: null, b: null, flip: false }); }} />
      )}
      {b.kind === 'depot' ? <DepotDetails b={b} /> : isService(b.kind) && b.kind !== 'fun' ? null : (
        <div className="stock-list">
          {products.map((p) => (
            <div key={p} className="stock-row">
              <span className="stock-name"><span className="dot" style={{ background: PRODUCTS[p].color }} />{t(`product.${p}` as 'product.goods')}</span>
              <Bar value={b.stock[p] ?? 0} max={maxStockOf(b)} reserved={b.reserved[p] ?? 0} color={PRODUCTS[p].color} label={t(`product.${p}` as 'product.goods')} />
              <span className="stock-num">
                {Math.floor(b.stock[p] ?? 0)}/{maxStockOf(b)}
                {(b.reserved[p] ?? 0) > 0 && <span className="muted"> · {t('info.reserved', { n: b.reserved[p]! })}</span>}
              </span>
            </div>
          ))}
        </div>
      )}
      {b.kind !== 'depot' && <GrowthBox b={b} />}
      <LookRow b={b} />
      {!b.owned && !locked && b.kind !== 'house' && !b.builtBy && (
        <ActionButton variant="primary" label={<><Truck size={16} aria-hidden /> {t('info.startDelivery')}</>} onClick={() => game.quickDelivery(b.id)} disabledReason={(() => { const c = game.quickDeliveryCheck(b.id); return c.ok ? null : c.reason; })()} />
      )}
      <p className="small muted">{related.length ? t('info.related', { n: related.length }) : t('info.noRelated')}</p>
      {related.length > 0 && <button className="btn small" onClick={() => game.setPanel('contracts')}>{t('info.openContracts')}</button>}
      {b.builtBy && (() => {
        const mv = moveInfo(sim, b);
        return <ActionButton small label={<><Move size={14} aria-hidden /> {t('info.move', { amount: mv.cost.toLocaleString('tr') })}</>} onClick={() => game.startMove(b.id)} disabledReason={mv.ok ? null : mv.reason} />;
      })()}
      {b.builtBy && (() => {
        const d = demolishInfo(sim, b);
        return <ActionButton small variant="danger" label={t('info.demolish', { amount: d.refund.toLocaleString() })} onClick={() => game.demolishBuilding(b.id)} disabledReason={d.ok ? null : d.reason} />;
      })()}
    </Sheet>
  );
}

/** İnşaat alanı: 5 aşama, malzeme durumu, taşıma ve iptal. */
function SiteInfo({ b }: { b: Building }) {
  const game = useGame();
  const sim = game.sim;
  const con = b.construction!;
  const st = siteStage(b);
  const sup = siteSupply(sim, b);
  const waiting = sup.contracts.filter((c) => !c.vehicleId).reduce((a, c) => a + c.quantity - c.delivered, 0);
  const moving = sup.contracts.filter((c) => c.vehicleId).reduce((a, c) => a + c.quantity - c.delivered, 0);
  const srcs = [...new Set(sup.contracts.map((c) => c.sourceId))].map((id) => sim.building(id)!).filter(Boolean);
  const cancel = cancelInfo(sim, b);
  const haul = game.quickDeliveryCheck(b.id);
  return (
    <Sheet side="right" title={tm(b.name)} onClose={() => game.closeInfo()}>
      <p className="muted small">{t('bkind.site')} · {t('site.result', { what: t(`build.${con.def}` as 'build.house') })}</p>
      <ol className="site-stages" aria-label={t('site.stage', { n: st.stage })}>
        {[1, 2, 3, 4, 5].map((n) => (
          <li key={n} className={n < st.stage ? 'done' : n === st.stage ? 'cur' : ''}>
            <span className="ss-dot">{n}</span>
            <span className="ss-label">{t(`site.stage${n}` as 'site.stage1')}</span>
          </li>
        ))}
      </ol>
      <div className="stock-row">
        <span className="stock-name"><span className="dot" style={{ background: PRODUCTS.materials.color }} />{t('site.materials')}</span>
        <Bar value={con.delivered} max={con.required} reserved={moving} color={PRODUCTS.materials.color} label={t('site.materials')} />
        <span className="stock-num">{con.delivered}/{con.required}{moving > 0 && <span className="muted"> · {t('site.inbound', { n: moving })}</span>}</span>
      </div>
      <p className="small" data-test="site-activity"><b>{siteActivityText(sim, b)}</b></p>
      {con.phase === 'materials' ? (
        <>
          {waiting > 0 && <p className="small">{t('site.waiting', { n: waiting })}</p>}
          {srcs.map((s) => <p key={s.id} className="small muted">{t('site.from', { src: tm(s.name), how: s.kind === 'materials' ? t('site.sourcePlant', { p: PRODUCTS.materials.unitValue }) : t('site.sourceDepot') })}</p>)}
          {sup.need > 0 && !sup.contracts.length && <p className="reason">{t('site.noSource')}</p>}
          {waiting > 0 && <ActionButton variant="primary" label={<><Truck size={16} aria-hidden /> {t('site.haul')}</>} onClick={() => game.haulToSite(b.id)} disabledReason={haul.ok ? null : haul.reason} />}
          {waiting > 0 && !sim.state.vehicles.some((v) => !v.lineId && !v.contractId) && (
            <Issue title={t('issue.noVehicle')} text={t('issue.noVehicleText')} action={t('issue.openFleet')} onAction={() => game.setPanel('fleet')} />
          )}
        </>
      ) : (
        <>
          <Bar value={st.frac} max={1} label={t(`site.stage${st.stage}` as 'site.stage3')} />
          <p className="small">{t('site.working')}</p>
        </>
      )}
      {!sim.connected(b.access) && <p className="reason">{t('map.disconnected')}</p>}
      {con.def !== 'bridge' && <ActionButton small variant="danger" label={t('site.cancel', { amount: cancel.refund.toLocaleString() })} onClick={() => game.cancelSite(b.id)} disabledReason={cancel.ok ? null : cancel.reason} />}
    </Sheet>
  );
}

/** Teslimatla gelişim: hedef, ilerleme ve ödül (yalnızca büyüyebilir işletmelerde). */
export function GrowthBox({ b }: { b: Building }) {
  const g = growthProgress(b);
  if (!g) return null;
  return (
    <div className={`growth-box ${g.done ? 'done' : g.frac >= 0.75 ? 'near' : ''}`}>
      <div className="growth-head"><Sprout size={16} aria-hidden /> <b>{t('growth.title')}</b>{g.done ? <span className="badge ok">{t('growth.done')}</span> : g.frac >= 0.75 ? <span className="badge rec">{t('growth.near')}</span> : null}</div>
      {!g.done && <p className="small">{t(`growth.${g.id}.goal` as 'growth.market.goal', { target: g.target })}</p>}
      {!g.done && <Bar value={g.delivered} max={g.target} label={t('growth.title')} />}
      {!g.done && <p className="small muted">{t('growth.progress', { cur: Math.min(g.delivered, g.target), target: g.target })}</p>}
      <p className="small">{t(`growth.${g.id}.reward` as 'growth.market.reward')}</p>
    </div>
  );
}

function DepotDetails({ b }: { b: Building }) {
  const game = useGame();
  const sim = game.sim;
  const used = sim.depotUsed(b);
  const storage = sim.depotStorage(b);
  const dock = dockInfo(b);
  const veh = sim.vehiclesAt(b);
  const capUp = upgradeInfo(sim, b.id, 'capacity');
  const dockUp = upgradeInfo(sim, b.id, 'dock');
  const nextCap = DEPOT.capacityLevels[b.capacityLevel + 1];
  const nextDock = DEPOT.dockLevels[b.dockLevel + 1];
  return (
    <div className="depot">
      <div className="stock-row">
        <span className="stock-name"><Warehouse size={14} aria-hidden /> {t('info.storage')}</span>
        <Bar value={used - b.incoming} max={storage} label={t('info.storage')} />
        <span className="stock-num">{Math.floor(used - b.incoming)}/{storage}{b.incoming > 0 && <span className="muted"> · {t('info.incoming', { n: b.incoming })}</span>}</span>
      </div>
      <dl className="facts">
        <div><dt>{t('info.fleet')}</dt><dd>{veh.length}/{sim.depotFleetSlots(b)}</dd></div>
        <div><dt>{t('info.docks')}</dt><dd>{dock.docks} · {t('info.rate', { n: dock.rate })}</dd></div>
        <div><dt>{t('info.atDock')}</dt><dd>{b.dockUsers.length}{b.dockQueue.length ? ` + ${b.dockQueue.length}` : ''}</dd></div>
        <div><dt>{t('info.daily')}</dt><dd>{money(DEPOT.dailyCost)}</dd></div>
      </dl>
      {used - b.incoming >= storage && <Issue title={t('issue.depotFull')} text={t('issue.depotFullText')} action={t('issue.makeLine')} onAction={() => { game.openLineEditor(); game.editLineDraft({ sourceId: b.id }); }} />}
      <GrowthBox b={b} />
      <DepotWorksCard b={b} />
      <div className="upgrades">
        <UpgradeRow title={t('info.capUpgrade', { a: b.capacityLevel + 1, b: DEPOT.capacityLevels.length })} next={nextCap ? t('info.capNext', { s: nextCap.storage, f: nextCap.fleetSlots }) : null} details={depotWorkSpec('capacity',b.capacityLevel+1)} info={capUp} onClick={() => game.upgrade(b.id, 'capacity')} test="upgrade-capacity" />
        <UpgradeRow title={t('info.dockUpgrade', { a: b.dockLevel + 1, b: DEPOT.dockLevels.length })} next={nextDock ? t('info.dockNext', { d: nextDock.docks, r: nextDock.rate }) : null} details={depotWorkSpec('dock',b.dockLevel+1)} info={dockUp} onClick={() => game.upgrade(b.id, 'dock')} test="upgrade-dock" />
      </div>
      {veh.length > 0 && <ul className="vehicle-list compact">{veh.map((v) => <VehicleRow key={v.id} v={v} />)}</ul>}
    </div>
  );
}

function UpgradeRow({ title, next, info, onClick, details, test }: { test?: string; details: {materials:number;seconds:number}; title: string; next: string | null; info: ReturnType<typeof upgradeInfo>; onClick: () => void }) {
  return (
    <div className="upgrade">
      <div>
        <div className="small strong">{title}</div>
        {next && <div className="small muted">{next}</div>}
        {info.level<info.max&&<div className="small muted">{t('works.quote',{n:details.materials,s:details.seconds})}</div>}
        {!info.ok && info.reason && <div className="reason inline">{tm(info.reason)}</div>}
      </div>
      <button className="btn small primary" data-test={test} disabled={!info.ok} onClick={onClick}>
        {info.level >= info.max ? <><Lock size={12} /> {t('info.max')}</> : <><ArrowUpRight size={14} /> {money(info.cost)}</>}
      </button>
    </div>
  );
}

function VehicleInfo({ v }: { v: Vehicle }) {
  const game = useGame();
  const sim = game.sim;
  const d = VEHICLE_TYPES[v.type];
  const c = sim.contract(v.contractId);
  const home = sim.building(v.homeDepotId);
  const target = sim.building(v.targetBuildingId);
  const sell = canSellVehicle(sim, v);
  const following = game.ui.following === v.id;
  const line = v.lineId ? sim.state.lines.find((l) => l.id === v.lineId) : undefined;
  const moving = v.state === 'to_pickup' || v.state === 'to_delivery' || v.state === 'returning';
  const remaining = moving ? Math.max(0, v.path.length - 1 - v.pathIndex) : 0;
  // trafik: bulunduğu hücrenin hız çarpanı ve rotanın kalanındaki tıkalı hücreler
  const here = moving && v.path[v.pathIndex + 1] ? congestionAt(sim.map, v.path[v.pathIndex + 1].y * sim.map.size + v.path[v.pathIndex + 1].x) : 1;
  const jam = moving ? pathTraffic(sim.map, v.path, v.pathIndex + 1).jammed : 0;
  // bekleme nedeni: rampa, rota, trafik, hat durumu veya görevsizlik
  const wait = v.waitingForDock ? t('veh.why.dock')
    : here < 0.999 ? t('veh.wait.traffic', { p: Math.round(here * 100) })
    : v.state === 'no_route' ? t('veh.why.route')
    : line && v.state === 'idle' && line.status !== 'running' ? t(`lines.st.${line.status}` as 'lines.st.running')
    : !line && v.state === 'idle' && !v.contractId ? t('veh.why.noTask')
    : null;
  return (
    <Sheet side="right" title={tm(vehicleName(v))} onClose={() => game.closeInfo()}>
      <p className="muted small">{t(`vehicle.${v.type}` as 'vehicle.van')} · {home ? tm(home.name) : ''}</p>
      <div className={`state-pill big t-${stateTone(v.state)}`}><span className="state-dot" aria-hidden />{t(`veh.state.${v.state}` as 'veh.state.idle')}{v.waitingForDock ? ` · ${t('veh.waitDock')}` : ''}</div>
      <LiveryRow v={v} />
      {c && <ShipmentJourney contract={c} />}
      {v.noRoute && <p className="reason">{tm(v.noRoute)}</p>}
      {target && v.state !== 'idle' && <p className="small">{t('veh.target')}: <b>{tm(target.name)}</b>{remaining > 0 && <span className="muted"> · {t('veh.routeLeft', { n: remaining })}</span>}{jam > 0 && <span className="warn-text"> · {t('veh.routeJam', { n: jam })}</span>}</p>}
      {line && (
        <div className="card mini">
          <div className="small strong">{t('lines.name', { n: line.num })}: {tm(sim.building(line.sourceId)?.name ?? { k: 'common.dash' })} → {tm(sim.building(line.destId)?.name ?? { k: 'common.dash' })}</div>
          <div className="small">{t(`lines.st.${line.status}` as 'lines.st.running')}</div>
        </div>
      )}
      {wait && <p className="small wait-why"><b>{t('veh.waitWhy')}:</b> {wait}</p>}
      {v.back && (
        <div className="stock-row" data-test="veh-back">
          <span className="stock-name"><Recycle size={14} aria-hidden /> {t('veh.back')}</span>
          <Bar value={v.back.amount} max={VEHICLE_TYPES[v.type].capacity} color="#9aa3a8" label={t('veh.back')} />
          <span className="stock-num">{v.back.amount} · {t(v.back.loaded ? 'veh.backTo' : 'veh.backLoading', { to: tm(sim.building(v.homeDepotId)?.name ?? { k: 'common.dash' }) })}</span>
        </div>
      )}
      <div className="stock-row">
        <span className="stock-name">{t('veh.cargo')}</span>
        <Bar value={v.cargo} max={d.capacity} color={v.cargoProduct ? PRODUCTS[v.cargoProduct].color : undefined} label={t('veh.cargo')} />
        <span className="stock-num">{v.cargo}/{d.capacity}{v.cargoProduct ? ` · ${t(`product.${v.cargoProduct}` as 'product.goods')}` : ''}</span>
      </div>
      {(v.state === 'loading' || v.state === 'unloading') && !v.waitingForDock && (
        <div className="stock-row">
          <span className="stock-name">{t(`veh.state.${v.state}` as 'veh.state.loading')}</span>
          <Bar value={v.actionTotal - v.actionTimer} max={v.actionTotal} label={t(`veh.state.${v.state}` as 'veh.state.loading')} />
        </div>
      )}
      {c ? (
        <div className="card mini">
          <div className="small strong">{tm(sim.building(c.sourceId)!.name)} → {tm(sim.building(c.destId)!.name)}</div>
          <div className="small">{t(`product.${c.product}` as 'product.goods')} · {t('contracts.deliveredN', { a: c.delivered, b: c.quantity })}</div>
        </div>
      ) : <p className="small muted">{t('fleet.noTask')}</p>}
      <dl className="facts">
        <div><dt>{t('contracts.distance')}</dt><dd>{km(v.distance)}</dd></div>
        <div><dt>{t('contracts.revenue')}</dt><dd className="pos">{money(v.income)}</dd></div>
        <div><dt>{t('contracts.cost')}</dt><dd className="neg">{money(v.expense)}</dd></div>
        <div><dt>{t('finance.net')}</dt><dd className={v.income - v.expense >= 0 ? 'pos' : 'neg'}>{signed(v.income - v.expense)}</dd></div>
      </dl>
      <div className="btn-row">
        <button className={`btn small ${following ? 'active' : ''}`} onClick={() => game.follow(following ? null : v.id)} aria-pressed={following}>
          <Crosshair size={16} /> {following ? t('veh.stopFollow') : t('veh.follow')}
        </button>
        {!v.contractId && v.state !== 'idle' && v.state !== 'returning' && (
          <button className="btn small" onClick={() => game.sendHome(v.id)}><House size={16} /> {t('veh.sendHome')}</button>
        )}
      </div>
      <ActionButton small variant="danger" label={t('veh.sell', { amount: money(d.price * VEHICLE_RESALE_RATIO) })} onClick={() => game.sell(v.id)} disabledReason={sell.ok ? null : sell.reason} />
    </Sheet>
  );
}

/** Sorun ve çözüm: düğme ilgili ekrana götürür; hiçbir şeyi kendiliğinden satın almaz. */
function Issue({ title, text, action, onAction, ok = false }: { title: string; text: string; action?: string; onAction?: () => void; ok?: boolean }) {
  return (
    <div className={`issue ${ok ? 'ok' : ''}`} role="status">
      <span className="issue-text"><b>{title}</b>{text}</span>
      {action && onAction && <button className="btn small" onClick={onAction}>{action}</button>}
    </div>
  );
}

/** Konut: kademe, nüfus, memnuniyet ve "bu bina neden gelişmiyor?" sorusunun cevabı (eksik hizmet ve çözüm düğmesi). */
/** v2.0 süren konut yükseltmesi: aşamalar, malzeme, araç ataması ve iptal (nedenleriyle). */
function UpgradeProgress({ b }: { b: Building }) {
  const game = useGame();
  const sim = game.sim;
  const u = b.upgrade!;
  const st = upgradeStage(b);
  const sup = upgradeSupply(sim, b);
  const moving = sup.contracts.filter((c) => c.vehicleId).reduce((a, c) => a + c.quantity - c.delivered, 0);
  const waiting = sup.contracts.filter((c) => !c.vehicleId).reduce((a, c) => a + c.quantity - c.delivered, 0);
  const cancel = cancelUpgradeInfo(sim, b);
  const haul = buildingActions(sim, b).find((a) => a.id === 'haul');
  return (
    <div className="dev-box upgrading" data-test="upgrade-progress">
      <div className="dev-head"><ArrowUpRight size={15} aria-hidden /> <b>{t('house.upgrading', { level: t(`house.level${u.to}` as 'house.level2') })}</b></div>
      <ol className="site-stages">
        {[1, 2, 3, 4, 5].map((n) => (
          <li key={n} className={n < st.stage ? 'done' : n === st.stage ? 'cur' : ''}>
            <span className="ss-dot">{n}</span>
            <span className="ss-label">{t(`upStage.${n}` as 'upStage.1')}</span>
          </li>
        ))}
      </ol>
      <div className="stock-row">
        <span className="stock-name"><span className="dot" style={{ background: PRODUCTS.materials.color }} />{t('site.materials')}</span>
        <Bar value={u.delivered} max={u.required} reserved={moving} color={PRODUCTS.materials.color} label={t('site.materials')} />
        <span className="stock-num">{u.delivered}/{u.required}{moving > 0 && <span className="muted"> · {t('site.inbound', { n: moving })}</span>}</span>
      </div>
      <p className="small" data-test="site-activity"><b>{siteActivityText(sim, b)}</b></p>
      {u.phase === 'materials' && waiting > 0 && <p className="small">{t('site.waiting', { n: waiting })}</p>}
      {u.phase === 'materials' && sup.need > 0 && !sup.contracts.length && <p className="reason">{t('site.noSource')}</p>}
      {u.phase === 'work' && <p className="small">{t('house.upWork')}</p>}
      <p className="small muted">{t('upgradeDlg.during1')}</p>
      {u.phase === 'materials' && <ActionButton variant="primary" small label={<><Truck size={14} aria-hidden /> {t('site.haul')}</>} onClick={() => game.haulToSite(b.id)} disabledReason={haul?.reason ?? null} />}
      <ActionButton small variant="ghost" label={t('house.upCancel', { amount: money(cancel.refund) })} onClick={() => game.cancelUpgrade(b.id)} disabledReason={cancel.ok ? null : cancel.reason} />
    </div>
  );
}

function HouseDetails({ b }: { b: Building }) {
  const game = useGame();
  const sim = game.sim;
  const lvl = houseLevel(b);
  const cap = houseCap(b);
  const pop = Math.floor(b.residents ?? 0);
  const next = lvl < 3 ? ((lvl + 1) as 2 | 3) : null;
  const need = next ? missingFor(b, next) : [];
  const build = (def: BuildDefId) => { game.select(null); game.setTool({ kind: 'place', def, rot: 0 }); };
  const fix: Partial<Record<ServiceKind, () => void>> = {
    market: () => {
      const m = sim.building(typeof b.svc?.market === 'string' ? b.svc.market : null);
      if (m?.builtBy === 'player') game.openLineEditor(m.id);
      else build('market');
    },
    park: () => build('park'), school: () => build('school'), clinic: () => build('clinic'), fire: () => build('fire'), police: () => build('police'), fun: () => build('fun'),
  };
  const rows: ServiceKind[] = ['market', 'park', 'school', 'clinic', 'fire', 'police', 'fun'];
  const repair = repairInfo(sim, b);
  return (
    <>
      <div className="house-level"><House size={16} aria-hidden /> <b>{t(`house.level${lvl}` as 'house.level1')}</b> <span className="muted small">{t('house.levelN', { n: lvl })}</span></div>
      <div className="stock-row">
        <span className="stock-name"><Users size={14} aria-hidden /> {t('info.population')}</span>
        <Bar value={pop} max={cap} label={t('info.population')} />
        <span className="stock-num">{pop}/{cap}</span>
      </div>
      <div className="stock-row">
        <span className="stock-name"><Smile size={14} aria-hidden /> {t('house.sat')}</span>
        <Bar value={b.sat ?? 0} max={100} color={(b.sat ?? 0) >= 70 ? '#5fd39a' : (b.sat ?? 0) >= 45 ? '#f0a23b' : '#ff8a78'} label={t('house.sat')} />
        <span className="stock-num">{b.sat ?? 0}</span>
      </div>
      {b.fire?.phase === 'burning' && <Issue title={t('issue.fire')} text={b.fire.covered ? t('issue.fireCovered') : t('issue.fireUncovered')} action={b.fire.covered ? undefined : t('issue.buildFire')} onAction={b.fire.covered ? undefined : () => build('fire')} />}
      {b.fire?.phase === 'damaged' && (
        <div className="issue" role="status">
          <span className="issue-text"><b><Flame size={14} aria-hidden /> {t('issue.damaged')}</b>{t('issue.damagedText', { amount: money(repair.cost) })}</span>
          <ActionButton small variant="primary" label={<><Wrench size={14} aria-hidden /> {t('issue.repair', { amount: money(repair.cost) })}</>} onClick={() => game.repair(b.id)} disabledReason={repair.ok ? null : repair.reason} />
        </div>
      )}
      {!b.served && <Issue title={t('issue.noMarket')} text={t('issue.noMarketText')} action={t('issue.buildMarket')} onAction={() => build('market')} />}
      {b.served && !b.supplied && (() => {
        // hizmet veren market oyuncununsa hat önerilir; şehrin marketiyse (hatla beslenemez) kendi marketini kurmak önerilir
        const m = sim.building(typeof b.svc?.market === 'string' ? b.svc.market : null);
        const own = m?.builtBy === 'player';
        return <Issue title={t('issue.marketEmpty')} text={own ? t('issue.marketEmptyText') : t('issue.cityMarketEmptyText')} action={own ? t('issue.makeLine') : t('issue.buildMarket')} onAction={() => (own ? game.openLineEditor(m!.id) : build('market'))} />;
      })()}
      {b.upgrade && <UpgradeProgress b={b} />}
      {next && !b.upgrade ? (
        <div className="dev-box">
          <div className="dev-head"><Sprout size={15} aria-hidden /> <b>{t('house.next', { level: t(`house.level${next}` as 'house.level2') })}</b></div>
          {need.length === 0 && !b.fire ? (
            upgradeReady(b) ? (
              <>
                <p className="small">{t('house.upReadyText')}</p>
                <ActionButton variant="primary" label={<><ArrowUpRight size={16} aria-hidden /> {t('actions.upgrade')}</>} onClick={() => game.runAction(b.id, 'upgrade')} />
              </>
            ) : (
              <>
                <p className="small">{t('house.devWait')}</p>
                <Bar value={b.dev?.up ?? 0} max={HOUSING.upgradeSec} label={t('house.devWait')} />
              </>
            )
          ) : <p className="small">{t('house.whyNot', { n: need.length })}</p>}
          <ul className="need-list">
            {rows.map((k) => {
              const v = k === 'market' ? (b.supplied ? b.svc?.market : b.served ? 'full' : null) : b.svc?.[k];
              const required = (next === 2 ? ['market', 'park', 'school'] : ['market', 'park', 'school', 'clinic', 'fire', 'police']).includes(k);
              const ok = !!v && v !== 'full';
              const lock = k !== 'market' ? buildLockFor(sim, k as ServiceId) : { ok: true as const };
              const why = ok ? t(`svc.${k}.ok` as 'svc.park.ok') : v === 'full' ? t(`svc.${k}.full` as 'svc.park.full') : t(`svc.${k}.none` as 'svc.park.none');
              return (
                <li key={k} className={ok ? 'ok' : required ? 'missing' : 'optional'}>
                  {ok ? <CircleCheck size={15} aria-hidden /> : <CircleX size={15} aria-hidden />}
                  <span className="need-text"><b>{t(`svc.${k}` as 'svc.park')}</b>{!required && <span className="muted"> · {t('house.optional')}</span>}<span className="need-why">{why}</span></span>
                  {!ok && fix[k] && (lock?.ok ? <button className="btn small" onClick={fix[k]}>{t('issue.build')}</button> : lock && <span className="small muted">{tm(lock.reason)}</span>)}
                </li>
              );
            })}
          </ul>
          {lvl >= 2 && (b.dev?.down ?? 0) > 0 && <p className="reason">{t('house.downWarn', { s: Math.ceil(HOUSING.downgradeSec - (b.dev?.down ?? 0)) })}</p>}
        </div>
      ) : <Issue ok title={t('house.maxTitle')} text={t('house.maxText')} />}
      {(() => {
        // v1.8: marketin toplanmayan ambalajı bu konutun memnuniyetini düşürüyor
        const m = sim.building(typeof b.svc?.market === 'string' ? b.svc.market : null);
        if (!m || (m.packaging ?? 0) < PACKAGING.nuisanceAt) return null;
        const line = sim.state.lines.find((l) => l.destId === m.id);
        return <Issue title={t('pack.houseIssue')} text={t('pack.houseIssueText', { sat: -PACKAGING.nuisanceSat })} action={line && !line.backhaul ? t('pack.enable', { n: line.num }) : undefined} onAction={line && !line.backhaul ? () => game.setLineBackhaul(line.id, true) : undefined} />;
      })()}
      <DistrictCard id={districtOf(b)} />
      <p className="small muted">{t('house.taxNote')}</p>
    </>
  );
}

function buildLockFor(sim: ReturnType<typeof useGame>['sim'], id: ServiceId) {
  return buildLockImpl(sim, id);
}

/** Hizmet binası: menzil, kapasite, hizmet verilen sakin, işletme gideri; eğlence merkezinde stok, ziyaretçi ve gelir. */
function ServiceDetails({ b }: { b: Building }) {
  const game = useGame();
  const sim = game.sim;
  const d = BUILDS[b.kind as ServiceId];
  const svc = d.service!;
  const covered = sim.state.buildings.filter((h) => h.kind === 'house' && h.svc?.[b.kind as ServiceKind] === b.id);
  const fullCount = b.kind === 'school' || b.kind === 'clinic' ? sim.state.buildings.filter((h) => h.kind === 'house' && h.svc?.[b.kind as ServiceKind] === 'full').length : 0;
  return (
    <>
      <p className="small">{t(`svcdesc.${b.kind}` as 'svcdesc.park')}</p>
      <dl className="facts">
        <div><dt>{t('svcinfo.range')}</dt><dd>{svc.access === 'walk' ? t('build.rangeWalk', { n: svc.range }) : t('build.rangeRoad', { n: svc.range })}</dd></div>
        <div><dt>{t('svcinfo.houses')}</dt><dd>{covered.length}</dd></div>
        <div><dt>{t('svcinfo.users')}</dt><dd>{b.users ?? 0}{svc.capacity ? ` / ${svc.capacity}` : ''}</dd></div>
        <div><dt>{t('info.daily')}</dt><dd className="neg">{money(svc.upkeep)}</dd></div>
      </dl>
      {fullCount > 0 && <Issue title={t('svcinfo.fullTitle')} text={t('svcinfo.fullText', { n: fullCount })} action={t('issue.build')} onAction={() => { game.select(null); game.setTool({ kind: 'place', def: b.kind as ServiceId, rot: 0 }); }} />}
      {covered.length === 0 && <Issue title={t('svcinfo.noHouses')} text={t('svcinfo.noHousesText')} />}
      {b.kind === 'fun' && <FunDetails b={b} />}
    </>
  );
}

function FunDetails({ b }: { b: Building }) {
  const game = useGame();
  const sim = game.sim;
  const feeding = sim.state.lines.filter((l) => l.destId === b.id);
  const empty = (b.stock[FUN.product] ?? 0) < FUN.goodsPerVisitor;
  const visitors = Math.min(FUN.visitorsPerHour, b.demand ?? 0);
  return (
    <>
      <dl className="facts">
        <div><dt>{t('fun.demand')}</dt><dd>{(Math.round(visitors * 10) / 10).toLocaleString('tr')} / {FUN.visitorsPerHour}</dd></div>
        <div><dt>{t('fun.service')}</dt><dd>{Math.round((b.service ?? 0) * 100)}%</dd></div>
        <div><dt>{t('fun.today')}</dt><dd className="pos">{money(b.sales?.revenue ?? 0)}</dd></div>
        <div><dt>{t('info.linesIn')}</dt><dd>{feeding.length}</dd></div>
      </dl>
      <PackagingRow b={b} />
      <DistrictCard id={districtOf(b)} compact />
      <p className="small muted">{t('fun.how', { ticket: FUN.ticket, per: Math.round(1 / FUN.goodsPerVisitor) })}</p>
      {empty && <Issue title={t('fun.empty')} text={t('fun.emptyText')} action={feeding.length ? t('issue.seeLines') : t('issue.makeLine')} onAction={() => (feeding.length ? game.openLineEditor(null, feeding[0].id) : game.startLineTool({ destId: b.id }))} />}
      {!empty && feeding.length === 0 && <Issue title={t('issue.noLine')} text={t('fun.noLineText')} action={t('issue.makeLine')} onAction={() => game.startLineTool({ destId: b.id })} />}
    </>
  );
}

/** Nehir Meydanı: Bölüm 2 ödülü */
function PlazaInfo({ b }: { b: Building }) {
  const game = useGame();
  const near = game.sim.state.buildings.filter((h) => h.kind === 'house' && h.svc?.plaza === b.id).length;
  return (
    <Sheet side="right" title={tm(b.name)} onClose={() => game.closeInfo()}>
      {b.open ? <Issue ok title={t('plaza.openTitle')} text={t('plaza.openText', { n: near })} /> : <p className="small">{t('plaza.locked')}</p>}
    </Sheet>
  );
}

function PlayerMarketDetails({ b }: { b: Building }) {
  const game = useGame();
  const sim = game.sim;
  const feeding = sim.state.lines.filter((l) => l.destId === b.id);
  const empty = (b.stock.processed_food ?? 0) < 1;
  const demand = RETAIL.baseDemandPerHour + (b.demand ?? 0);
  return (
    <>
      <p className="small">{t('info.playerMarketDesc', { price: Math.round(PRODUCTS.processed_food.unitValue * RETAIL.priceMul) })}</p>
      <dl className="facts">
        <div><dt>{t('info.demandH')}</dt><dd>{(Math.round(demand * 10) / 10).toLocaleString('tr')}</dd></div>
        <div><dt>{t('info.salesToday')}</dt><dd className="pos">{money(b.sales?.revenue ?? 0)}</dd></div>
        <div><dt>{t('info.linesIn')}</dt><dd>{feeding.length}</dd></div>
      </dl>
      <div className="stock-row" data-test="fresh-row">
        <span className="stock-name">{t('fresh.name')}</span>
        <Bar value={b.stock[FRESH.product] ?? 0} max={FRESH.maxStock} color={PRODUCTS[FRESH.product].color} label={t('fresh.name')} />
        <span className="stock-num">{Math.floor(b.stock[FRESH.product] ?? 0)}/{FRESH.maxStock}</span>
      </div>
      <p className="small muted">{t('fresh.note', { price: Math.round(PRODUCTS[FRESH.product].unitValue * FRESH.priceMul) })}</p>
      <PackagingRow b={b} />
      <DistrictCard id={districtOf(b)} compact />
      {empty && <Issue title={t('issue.noStock')} text={t('issue.noStockText')} action={feeding.length ? t('issue.seeLines') : t('issue.makeLine')} onAction={() => (feeding.length ? game.openLineEditor(null, feeding[0].id) : game.startLineTool({ destId: b.id }))} />}
      {!empty && feeding.length === 0 && <Issue title={t('issue.noLine')} text={t('issue.noLineText')} action={t('issue.makeLine')} onAction={() => game.startLineTool({ destId: b.id })} />}
    </>
  );
}

/** Köprü projesi: başlat, ilerleme (şantiye kartında), açılınca bilgi. */
function BridgeInfo({ b }: { b: Building }) {
  const game = useGame();
  const sim = game.sim;
  const info = bridgeStartInfo(sim);
  return (
    <Sheet side="right" title={tm(b.name)} onClose={() => game.closeInfo()}>
      {b.open ? (
        <>
          <Issue ok title={t('bridge.openTitle')} text={t('bridge.openText')} />
        </>
      ) : (
        <>
          <p className="small">{t('bridge.desc')}</p>
          <dl className="facts">
            <div><dt>{t('bridge.cost')}</dt><dd>{money(info.cost)}</dd></div>
            <div><dt>{t('site.materials')}</dt><dd>{info.materials}</dd></div>
          </dl>
          <p className="small muted">{t('bridge.unlocks')}</p>
          <ActionButton variant="primary" label={t('bridge.start')} onClick={() => game.startBridgeProject()} disabledReason={info.ok ? null : info.reason} />
        </>
      )}
    </Sheet>
  );
}

/** v1.9 Görünüm: bu binaya sahip olunan temayı uygula veya ücretsiz görünüme dön (ücretsiz; tekrar ödeme yok). */
function LookRow({ b }: { b: Building }) {
  const game = useGame();
  const themes = BUILDING_THEMES.filter((th) => (th.kinds as string[]).includes(b.kind) && (b.kind === 'depot' ? b.owned : b.builtBy === 'player'));
  if (!themes.length) return null;
  const owned = themes.filter((th) => game.cos.has(th.requires));
  if (!owned.length) return null; // satın alınmamış temalar burada satış penceresi açmaz (mağaza oyuncunun isteğiyle açılır)
  const cur = game.sim.state.looks.buildings[b.id] ?? null;
  return (
    <div className="look-row" role="group" aria-label={t('look.title')}>
      <span className="small strong">{t('look.title')}</span>
      <button className={`btn small ${!cur ? 'primary' : ''}`} aria-pressed={!cur} onClick={() => cur && game.applyTheme(cur as 'med', { kind: 'free', id: b.id })} data-test="look-free">{t('look.free')}</button>
      {owned.map((th) => (
        <button key={th.id} className={`btn small ${cur === th.id ? 'primary' : ''}`} aria-pressed={cur === th.id} onClick={() => game.applyTheme(th.id, { kind: 'one', id: b.id })} data-test={`look-${th.id}`}>{t(`theme.${th.id}` as 'theme.med')}</button>
      ))}
    </div>
  );
}

/** v1.9 Araç kaplaması: genel kaplama veya sahip olunan kaplamalardan biri (araç bazında). */
function LiveryRow({ v }: { v: Vehicle }) {
  const game = useGame();
  const owned = LIVERIES.filter((l) => l.requires && game.cos.has(l.requires));
  if (!owned.length) return null;
  const cur = game.sim.state.looks.vehicles[v.id] ?? '';
  return (
    <label className="look-row">
      <span className="small strong">{t('look.livery')}</span>
      <select value={cur} onChange={(e) => game.applyLivery(e.target.value || null, { kind: 'one', id: v.id })} data-test="vehicle-livery">
        <option value="">{t('look.liveryGlobal')}</option>
        {owned.map((l) => <option key={l.id} value={l.id}>{t(`livery.${l.id}` as 'livery.standard')}</option>)}
      </select>
    </label>
  );
}

/** 3.25: "malzeme yolda" yalnız araçta yük varken; araç boşken yük almaya gittiği söylenir. */
function siteActivityText(sim: Sim, b: Building) {
  const act = siteActivity(sim, b), phase = b.kind === 'site' ? b.construction?.phase : b.kind === 'house' ? b.upgrade?.phase : b.depotWorks?.phase;
  if (act !== 'working') return t('site.actWaiting');
  if (phase !== 'materials') return t('site.actCrew');
  const inbound = siteInbound(sim, b);
  return inbound.onboard > 0 ? t('site.actOnboard', { n: inbound.onboard }) : t('site.actPickup');
}
