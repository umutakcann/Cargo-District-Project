import { firstDepotPending } from '../sim/founding';
import {
  ArrowUpCircle, Check, CornerDownRight, Eraser, Factory, Flame, GraduationCap, HeartPulse, House, Landmark, Lock, Map as MapIcon, Milestone,
  RotateCw, Shield, Flower2, Sprout, Move, Trash2, Hand, ShoppingBasket, Trees, Undo2, Warehouse, X, Ticket, Route, Truck, Recycle, Eye, EyeOff,
} from './icons';
import { PRODUCTS, VEHICLE_TYPES } from '../config/balance';
import { productsBetween } from '../sim/lines';
import { backhaulPreview } from '../sim/backhaul';
import { PlaytestMarker } from './PlaytestMarker';
import { vehicleName } from '../sim/fleet';
import type { ReactNode } from 'react';
import { BUILDS, CATALOG, FRESH, ROADS, TRAFFIC, type BuildDefId } from '../config/city';
import { currentTask } from '../sim/chapter';
import { money, t, tm, type TKey } from '../i18n';
import { BUILD_TUTORIAL_STEPS, type BuildTab } from '../game/game';
import { parcelInfo } from '../sim/city';
import { parcelImpact } from '../sim/neighborhood';
import { buildLock } from '../sim/services';
import { useGame } from './context';
import { CropIcon, ProductIcon } from './ProductIcon';
import { DECOR_ITEMS, decorById } from '../config/cosmetics';
import { decorPreview } from '../render/preview';
import { CROPS, CROP_IDS, fieldAccess, fieldEta, fieldStage, harvestProgress, harvestWait } from '../sim/fields';

export const BUILD_ICON: Record<BuildDefId, ReactNode> = {
  house: <House size={22} aria-hidden />,
  market: <ShoppingBasket size={22} aria-hidden />,
  depot: <Warehouse size={22} aria-hidden />,
  bridge: <Landmark size={22} aria-hidden />,
  park: <Trees size={22} aria-hidden />,
  school: <GraduationCap size={22} aria-hidden />,
  clinic: <HeartPulse size={22} aria-hidden />,
  fire: <Flame size={22} aria-hidden />,
  police: <Shield size={22} aria-hidden />,
  fun: <Ticket size={22} aria-hidden />,
};

/** İnşa modu: araç seçilmemişse kategorili katalog, seçilmişse aracın çubuğu. */
export function BuildUI() {
  const game = useGame();
  if (game.ui.mode !== 'build') return null;
  const tool = game.ui.tool;
  if (!tool) return <BuildMenu />;
  if (tool.kind === 'place') return <PlaceBar />;
  if (tool.kind === 'land') return <LandBar />;
  if (tool.kind === 'line') return <LineBar />;
  if (tool.kind === 'decor') return <DecorBar />;
  if (tool.kind === 'field') return <FieldBar />;
  return <RoadBar />;
}

function BuildMenu() {
  const game = useGame();
  const sim = game.sim;
  const tab = game.ui.buildTab;
  const tabs: { id: BuildTab; label: string; icon: ReactNode }[] = [
    { id: 'roads', label: t('build.tab.roads'), icon: <Milestone size={16} aria-hidden /> },
    { id: 'homes', label: t('build.tab.homes'), icon: <House size={16} aria-hidden /> },
    { id: 'services', label: t('build.tab.services'), icon: <Trees size={16} aria-hidden /> },
    { id: 'logistics', label: t('build.tab.logistics'), icon: <Factory size={16} aria-hidden /> },
    { id: 'farm', label: t('field.tab'), icon: <Sprout size={16} aria-hidden /> },
    { id: 'land', label: t('build.tab.land'), icon: <MapIcon size={16} aria-hidden /> },
    { id: 'decor', label: t('build.tab.decor'), icon: <Flower2 size={16} aria-hidden /> },
  ];
  return (
    <section className="build-menu" aria-label={t('build.aria')}>
      <TutStrip />
      <header className="build-menu-head">
        <div className="seg seg-scroll" role="tablist">
          {tabs.map((x) => (
            <button key={x.id} role="tab" aria-selected={tab === x.id} className={`seg-btn ${tab === x.id ? 'active' : ''}`} onClick={() => game.setBuildTab(x.id)} data-test={`tab-${x.id}`}>
              {x.icon} {x.label}
            </button>
          ))}
        </div>
        <UndoButton />
        <button className="icon-btn" onClick={() => game.setMode('select')} aria-label={t('common.close')}><X size={20} /></button>
      </header>
      <div className="build-options">
        {(tab === 'homes' || tab === 'services' || tab === 'logistics') && CATALOG[tab].map((id) => <BuildOption key={id} id={id} />)}
        {tab === 'logistics' && sim.state.bridge !== 'done' && (
          <button className="build-opt" onClick={() => game.focusBridge()} data-test="build-bridge">
            <span className="bo-icon">{BUILD_ICON.bridge}</span>
            <span className="bo-text">
              <b>{t('build.bridge')}</b>
              <span className="bo-cost">{t('build.cost', { cost: BUILDS.bridge.cost.toLocaleString('tr'), n: BUILDS.bridge.materials })}</span>
              <span className="bo-desc">{t('build.bridge.desc')}</span>
            </span>
          </button>
        )}
        {tab === 'logistics' && (
          <button className="build-opt" onClick={() => game.startLineTool()} data-test="build-lines">
            <span className="bo-icon"><Route size={22} aria-hidden /></span>
            <span className="bo-text"><b>{t('build.lines')}</b><span className="bo-desc">{t('build.lines.mapDesc')}</span></span>
          </button>
        )}
        {tab === 'roads' && (
          <>
            {(['local', 'main'] as const).map((k) => {
              const r = ROADS[k];
              const locked = sim.level < r.unlockLevel;
              return (
                <button key={k} className={`build-opt ${locked ? 'locked' : ''}`} disabled={locked} onClick={() => game.setTool({ kind: 'road', road: k, a: null, b: null, flip: false })} data-test={`road-${k}`}>
                  <span className={`bo-icon road-${k}`}>{locked ? <Lock size={20} aria-hidden /> : <Milestone size={22} aria-hidden />}</span>
                  <span className="bo-text">
                    <b>{t(`build.road.${k}` as 'build.road.local')}</b>
                    <span className="bo-cost">{t('build.road.cost', { c: r.costPerTile })}</span>
                    <span className="bo-desc">{locked ? t('build.locked', { level: r.unlockLevel }) : t(`build.road.${k}Desc` as 'build.road.localDesc', { c: r.costPerTile, p: Math.round((r.speed - 1) * 100) })}</span>
                  </span>
                </button>
              );
            })}
            {(() => {
              const locked = sim.level < ROADS.main.unlockLevel;
              return (
                <button className={`build-opt ${locked ? 'locked' : ''}`} disabled={locked} onClick={() => game.setTool({ kind: 'upgrade', a: null, b: null, flip: false })} data-test="road-upgrade">
                  <span className="bo-icon road-main">{locked ? <Lock size={20} aria-hidden /> : <ArrowUpCircle size={22} aria-hidden />}</span>
                  <span className="bo-text">
                    <b>{t('build.road.upgrade')}</b>
                    <span className="bo-cost">{t('build.road.cost', { c: ROADS.main.costPerTile - ROADS.local.costPerTile })}</span>
                    <span className="bo-desc">{locked ? t('build.locked', { level: ROADS.main.unlockLevel }) : t('build.road.upgradeDesc', { p: Math.round((ROADS.main.speed - 1) * 100), a: TRAFFIC.capacity.local, b: TRAFFIC.capacity.main })}</span>
                  </span>
                </button>
              );
            })()}
            <button className="build-opt" onClick={() => game.setTool({ kind: 'remove', a: null, b: null, flip: false })} data-test="road-remove">
              <span className="bo-icon remove"><Eraser size={22} aria-hidden /></span>
              <span className="bo-text"><b>{t('build.road.remove')}</b><span className="bo-desc">{t('build.road.removeDesc')}</span></span>
            </button>
          </>
        )}
        {tab === 'land' && <p className="small muted">{t('build.land.desc')}</p>}
        {tab === 'decor' && <DecorOptions />}
      </div>
      <div className="build-menu-foot">
        <button className="btn small" onClick={() => game.goToLand()} data-test="go-land"><MapIcon size={16} aria-hidden /> {t('tool.goLand')}</button>
        {!sim.state.buildTutorial.active && (
          <button className="link-btn btut-start" onClick={() => game.startBuildTutorial()} data-test="btut-start">{sim.state.buildTutorial.completed || sim.state.buildTutorial.offered ? t('btut.restart') : t('btut.start')}</button>
        )}
      </div>
    </section>
  );
}

/** Katalogdaki bina: maliyet, malzeme, işletme gideri, menzil/kapasite; kilitliyse nedeni. */
function BuildOption({ id }: { id: BuildDefId }) {
  const game = useGame();
  const d = BUILDS[id];
  const lock = buildLock(game.sim, id);
  const svc = d.service;
  const facts: string[] = [`${d.w}×${d.h}`];
  if (svc) {
    facts.push(t('build.upkeep', { amount: svc.upkeep }));
    facts.push(svc.access === 'walk' ? t('build.rangeWalk', { n: svc.range }) : t('build.rangeRoad', { n: svc.range }));
    if (svc.capacity) facts.push(t('build.capacity', { n: svc.capacity }));
  }
  return (
    <button className={`build-opt ${lock.ok ? '' : 'locked'}`} disabled={!lock.ok} onClick={() => game.setTool({ kind: 'place', def: id, rot: 0 })} data-test={`build-${id}`}>
      <span className="bo-icon">{lock.ok ? BUILD_ICON[id] : <Lock size={20} aria-hidden />}</span>
      <span className="bo-text">
        <b>{t(`build.${id}` as 'build.house')}</b>
        <span className="bo-cost">{t('build.cost', { cost: (id === 'depot' && firstDepotPending(game.sim) ? 0 : d.cost).toLocaleString('tr'), n: id === 'depot' && firstDepotPending(game.sim) ? 0 : d.materials })} · {facts.join(' · ')}</span>
        <span className="bo-desc">{lock.ok ? t(`build.${id}.desc` as 'build.house.desc') : tm(lock.reason)}</span>
      </span>
    </button>
  );
}

/** Son inşa işlemini geri al: güvenli değilse düğme pasif ve neden yazılı. */
function UndoButton({ inBar = false }: { inBar?: boolean }) {
  const game = useGame();
  const st = game.undoStatus();
  if (!st.entry) return null;
  const label = st.ok ? (st.refund >= 0 ? t('undo.labelRefund', { amount: money(st.refund) }) : t('undo.labelPay', { amount: money(-st.refund) })) : t('undo.label');
  const title = st.ok ? t(`undo.${st.entry.kind}` as 'undo.road') : tm(st.reason);
  return (
    <button className={`btn ${inBar ? '' : 'small'} undo-btn`} disabled={!st.ok} title={title} aria-label={`${t('undo.label')}: ${title}`} onClick={() => game.undo()} data-test="undo">
      <Undo2 size={inBar ? 18 : 16} aria-hidden /> <span className="lbl">{label}</span>
      {!st.ok && !inBar && <span className="undo-why">{title}</span>}
    </button>
  );
}

function ToolFrame({ title, status, statusTone, hint, children }: { title: ReactNode; status?: ReactNode; statusTone?: 'ok' | 'bad' | 'warn' | ''; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="build-bar" role="region" aria-label={t('build.aria')}>
      <TutStrip />
      <div className="build-info">
        <div className="build-title">{title}</div>
        {status && <div className={`build-status ${statusTone ?? ''}`} data-test="build-status">{status}</div>}
        {hint && <div className="hint">{hint}</div>}
      </div>
      <div className="build-actions">{children}</div>
    </div>
  );
}

const DIRS = ['south', 'east', 'north', 'west'] as const;

function PlaceBar() {
  const game = useGame();
  const tool = game.ui.tool;
  if (tool?.kind !== 'place') return null;
  const p = game.ui.placement;
  const d = BUILDS[tool.def];
  const cov = game.ui.coverage;
  const covText = cov ? t(cov.access === 'walk' ? 'tool.coverWalk' : 'tool.coverRoad', { n: cov.houses, r: cov.range }) : null;
  const dir = t(`dir.${DIRS[tool.rot]}` as 'dir.south');
  return (
    <>
      <div className="reticle" aria-hidden><span className={p ? (p.ok ? 'ok' : 'bad') : ''} /></div>
      <ToolFrame
        title={tool.moveId
          ? <>{BUILD_ICON[tool.def]} {t(tool.mode === 'rotate' ? 'tool.rotateTitle' : 'tool.moveTitle', { what: t(`build.${tool.def}` as 'build.house') })} · {money(p?.cost ?? 0)}</>
          : <>{BUILD_ICON[tool.def]} {t(`build.${tool.def}` as 'build.house')} · {t('build.cost', { cost: (tool.def === 'depot' && firstDepotPending(game.sim) ? 0 : d.cost).toLocaleString('tr'), n: tool.def === 'depot' && firstDepotPending(game.sim) ? 0 : d.materials })}</>}
        status={p ? (p.ok
          ? <><Check size={14} aria-hidden /> {t('build.validDir', { dir })}{covText && <span className="cov"> · {covText}</span>}</>
          : <><X size={14} aria-hidden /> {tm(p.reason!)}{covText && <span className="cov"> · {covText}</span>}</>) : t('build.hint')}
        statusTone={p ? (p.ok ? 'ok' : 'bad') : ''}
        hint={tool.moveId ? t(tool.mode === 'rotate' ? 'tool.rotateHint' : 'tool.moveHint') : d.service ? t('tool.place.hintService', { amount: d.service.upkeep }) : t('tool.place.hint')}
      >
        <UndoButton inBar />
        <button aria-label={t('tool.rotate')} title={t('tool.rotate')} className="btn" onClick={() => game.rotateGhost()} data-test="rotate"><RotateCw size={18} /> <span className="lbl">{t('tool.rotate')}</span></button>
        <button aria-label={t('common.cancel')} title={t('common.cancel')} className="btn" onClick={() => game.cancelPlace()} data-test="cancel-place"><X size={18} /> <span className="lbl">{t('common.cancel')}</span></button>
        <button aria-label={t('tool.confirm')} title={t('tool.confirm')} className="btn primary" disabled={!p?.ok} onClick={() => game.confirmBuild()} data-test="confirm-place"><Check size={18} /> <span className="lbl">{t('tool.confirm')}</span></button>
      </ToolFrame>
    </>
  );
}

function RoadBar() {
  const game = useGame();
  const tool = game.ui.tool;
  if (tool?.kind !== 'road' && tool?.kind !== 'remove' && tool?.kind !== 'upgrade') return null;
  const plan = game.ui.roadPlan;
  const title = tool.kind === 'road' ? t(`build.road.${tool.road}` as 'build.road.local') : tool.kind === 'upgrade' ? t('build.road.upgrade') : t('build.road.remove');
  let status: ReactNode = !tool.a ? t(tool.kind === 'upgrade' ? 'tool.upgrade.pickStart' : 'tool.road.pickStart') : t('tool.road.pickEnd');
  let tone: 'ok' | 'bad' | 'warn' | '' = '';
  let hint: ReactNode = !plan ? (tool.kind === 'remove' ? t('tool.road.where') : t('tool.traffic.legend')) : undefined;
  if (plan) {
    const fresh = plan.tiles.filter((x) => x.state === 'new').length;
    const up = plan.tiles.filter((x) => x.state === 'upgrade').length;
    const rem = plan.tiles.filter((x) => x.state === 'remove').length;
    const sum = plan.mode === 'build' ? t('tool.road.summary', { n: fresh, up, cost: plan.cost.toLocaleString('tr') }) : t('tool.remove.summary', { n: rem, cost: plan.cost.toLocaleString('tr') });
    status = plan.ok ? <><Check size={14} aria-hidden /> {sum}</> : <><X size={14} aria-hidden /> {tm(plan.reason!)}</>;
    tone = plan.ok ? 'ok' : 'bad';
    // bağlantı durumu durum satırında da (kısa ekranda ipucu satırı gizlidir): ağa bağlı / bağlı değil
    if (plan.mode === 'build' && plan.ok && plan.connects === false) {
      tone = 'warn';
      status = <>{status} · <b>{t('tool.road.notConnectedShort')}</b></>;
      hint = <span className="warn-text">{t('tool.road.notConnected')}</span>;
    } else if (plan.mode === 'build' && plan.reconnects?.length) {
      hint = <span className="ok-text">{t('tool.road.reconnects', { list: plan.reconnects.map((id) => tm(game.sim.building(id)!.name)).join(', ') })}</span>;
    } else if (plan.mode === 'build' && plan.ok) {
      status = <>{status} · {t('tool.road.connectedShort')}</>;
      hint = t('tool.road.connected');
    }
    // trafik: yükseltmede hangi tıkanıklığı açacağı; yeni yolda güzergâhın tıkalı kısmı
    const tr = plan.traffic;
    if (plan.mode === 'build' && plan.ok && tr) {
      // kısa özet durum satırında (kısa ekranda ipucu satırı gizlidir)
      const short = tool.kind === 'upgrade'
        ? (tr.jamPeak === 0 ? t('tool.traffic.noneShort') : tr.fixedPeak > 0 ? t('tool.traffic.fixShort', { m: tr.fixedPeak, n: tr.jamPeak }) : t('tool.traffic.stillShort', { n: tr.jamPeak }))
        : tr.jamPeak > 0 ? t('tool.traffic.routeShort', { n: tr.jamPeak }) : '';
      if (short) status = <>{status} · <b>{short}</b></>;
      if (tool.kind === 'upgrade') {
        hint = tr.jamPeak === 0 ? t('tool.traffic.upgradeNone')
          : tr.fixedPeak > 0 ? <span className="ok-text">{t('tool.traffic.upgradeFix', { n: tr.jamPeak, m: tr.fixedPeak })}</span>
          : <span className="warn-text">{t('tool.traffic.upgradeStill', { n: tr.jamPeak })}</span>;
      } else if (tr.jamPeak > 0 && !plan.reconnects?.length && plan.connects !== false) hint = <span className="warn-text">{t('tool.traffic.routeJam', { n: tr.jamPeak })}</span>;
    }
    if (plan.disconnects.length) hint = <span className="warn-text">{t('tool.remove.disconnect', { list: plan.disconnects.map((id) => tm(game.sim.building(id)!.name)).join(', ') })}</span>;
  }
  return (
    <ToolFrame title={<><Milestone size={18} aria-hidden /> {title}</>} status={status} statusTone={tone} hint={hint}>
      <UndoButton inBar />
      {tool.a && <button aria-label={t('tool.flip')} title={t('tool.flip')} className="btn" onClick={() => game.flipRoad()}><CornerDownRight size={18} /> <span className="lbl">{t('tool.flip')}</span></button>}
      {tool.a && <button aria-label={t('tool.restart')} title={t('tool.restart')} className="btn" onClick={() => game.restartRoad()} data-test="road-restart"><Eraser size={18} /> <span className="lbl">{t('tool.restart')}</span></button>}
      <button aria-label={t('tool.cancel')} title={t('tool.cancel')} className="btn" onClick={() => game.setTool(null)}><X size={18} /> <span className="lbl">{t('tool.cancel')}</span></button>
      <button aria-label={t('tool.confirm')} title={t('tool.confirm')} className={`btn ${tool.kind === 'remove' ? 'danger' : 'primary'}`} disabled={!plan?.ok} onClick={() => game.confirmRoad()} data-test="confirm-road"><Check size={18} /> <span className="lbl">{t('tool.confirm')}</span></button>
    </ToolFrame>
  );
}

function LandBar() {
  const game = useGame();
  const tool = game.ui.tool;
  if (tool?.kind !== 'land') return null;
  if (tool.selected === null) {
    return (
      <ToolFrame title={<><MapIcon size={18} aria-hidden /> {t('build.tab.land')}</>} hint={t('tool.land.hint')}>
        <UndoButton inBar />
        <button aria-label={t('tool.cancel')} title={t('tool.cancel')} className="btn" onClick={() => game.setBuildTab('homes')}><X size={18} /> <span className="lbl">{t('tool.cancel')}</span></button>
      </ToolFrame>
    );
  }
  const info = parcelInfo(game.sim, tool.selected);
  const p = info.parcel;
  const flags = [p.coastal && t('land.coastal'), p.industrial && t('land.industrial'), p.airport && t('land.airport')].filter(Boolean) as string[];
  const roads = info.roads === 0 ? t('land.roadsNo') : info.connectedRoads > 0 ? t('land.roadsYes', { n: info.roads }) : t('land.roadsLoose', { n: info.roads });
  return (
    <div className="build-bar land" role="region" aria-label={t('land.title')}>
      <TutStrip />
      <div className="build-info">
        <div className="build-title"><MapIcon size={18} aria-hidden /> {t('land.title')} {info.owned && <span className="badge ok">{t('land.owned')}</span>}</div>
        <dl className="facts land-facts">
          {!info.owned && <div><dt>{t('land.price')}</dt><dd>{money(info.price)}</dd></div>}
          <div><dt>{t('land.usable')}</dt><dd>{t('land.tiles', { n: info.usable })}</dd></div>
          <div><dt>{t('land.roads')}</dt><dd>{roads}</dd></div>
          <div><dt>{t('land.flags')}</dt><dd>{flags.length ? flags.join(' · ') : t('land.none')}</dd></div>
        </dl>
        {flags.length > 0 && <div className="hint">{t('land.flagsNote')}</div>}
        {info.owned && !p.starter && <ParcelImpact id={p.id} />}
        {!info.owned && !info.can.ok && 'reason' in info.can && <div className="build-status bad"><X size={14} aria-hidden /> {tm(info.can.reason)}</div>}
      </div>
      <div className="build-actions">
        <UndoButton inBar />
        <button aria-label={t('tool.cancel')} title={t('tool.cancel')} className="btn" onClick={() => game.setBuildTab('homes')}><X size={18} /> <span className="lbl">{t('tool.cancel')}</span></button>
        {!info.owned && <button aria-label={t('land.buy')} title={t('land.buy')} className="btn primary" disabled={!info.can.ok} onClick={() => game.buyLand()} data-test="buy-land"><Check size={18} /> <span className="lbl">{t('land.buy')}</span></button>}
      </div>
    </div>
  );
}

/** İnşa modunda öğretici adımı veya bölüm görevi menünün/çubuğun içinde ince bir şerit olarak görünür. */
function TutStrip() {
  const game = useGame();
  const bt = game.sim.state.buildTutorial;
  if (!bt.active) {
    const task = currentTask(game.sim);
    const buildish = ['road', 'houseSite', 'market', 'needMarket', 'rLand', 'rRoad', 'rHomes', 'rPark', 'rSchool', 'rLine2', 'rFun', 'rDepot'];
    if (!task || !buildish.includes(task.id)) return null;
    return (
      <div className="tut-strip" role="note">
        <span className="ts-step">{t('ch1.task')}</span>
        <span className="ts-text"><b>{t(`${task.chapter}.${task.id}.title` as 'ch1.road.title')}:</b> {t(`${task.chapter}.${task.id}.desc` as 'ch1.road.desc')}</span>
      </div>
    );
  }
  const key = BUILD_TUTORIAL_STEPS[bt.step];
  return (
    <div className="tut-strip" role="note">
      <span className="ts-step">{bt.step + 1}/{BUILD_TUTORIAL_STEPS.length}</span>
      <span className="ts-text"><b>{t(`btut.${key}.title` as 'btut.road.title')}:</b> {t(`btut.${key}.text` as 'btut.road.text')}</span>
      <button className="link-btn" onClick={() => game.skipBuildTutorial()}>{t('btut.skip')}</button>
    </div>
  );
}

/** Şehir kurma öğreticisi: kısa, atlanabilir; her adım gerçek bir eylemle ilerler. */
export function BuildTutorial() {
  const game = useGame();
  const bt = game.sim.state.buildTutorial;
  if (!bt.active || game.ui.mode === 'build' || game.ui.modal || game.ui.overlay !== 'none') return null;
  const key = BUILD_TUTORIAL_STEPS[bt.step];
  return (
    <aside className="coach build-coach" aria-label={t('btut.title')}>
      <div className="coach-head">
        <span className="coach-count">{t('btut.title')} · {bt.step + 1}/{BUILD_TUTORIAL_STEPS.length}</span>
        <button className="link-btn" onClick={() => game.skipBuildTutorial()}>{t('btut.skip')}</button>
      </div>
      <h3>{t(`btut.${key}.title` as 'btut.road.title')}</h3>
      <p>{t(`btut.${key}.text` as 'btut.road.text')}</p>
      <div className="coach-dots" aria-hidden>
        {BUILD_TUTORIAL_STEPS.map((_, i) => <span key={i} className={i < bt.step ? 'done' : i === bt.step ? 'cur' : ''} />)}
      </div>
    </aside>
  );
}


// ---------------------------------------------------------------- v1.8 haritada hat kurma

/** Markete giden çiftlik ürünü "taze gıda" olarak adlandırılır (mahalle kimliği bununla beslenir) */
function prodLabel(p: keyof typeof PRODUCTS, dst: { kind: string; builtBy?: string } | null) {
  return dst?.kind === 'market' && dst.builtBy && p === FRESH.product ? t('fresh.name') : t(`product.${p}` as 'product.goods');
}

const RISK_TONE: Record<string, string> = { low: 'ok-text', mid: 'warn-text', high: 'bad-text' };

function LineBar() {
  const game = useGame();
  const sim = game.sim;
  const tool = game.ui.tool;
  if (tool?.kind !== 'line') return null;
  const plan = game.ui.linePlan;
  const src = tool.sourceId ? sim.building(tool.sourceId) : null;
  const dst = tool.destId ? sim.building(tool.destId) : null;
  const prods = src && dst ? productsBetween(sim, src.id, dst.id) : [];
  const v = tool.vehicleId ? sim.vehicle(tool.vehicleId) : null;
  const back = src && dst && tool.product ? backhaulPreview(sim, src.id, dst.id, tool.product, tool.vehicleId) : null;
  let status: ReactNode;
  let tone: 'ok' | 'bad' | 'warn' | '' = '';
  if (!src) status = t('tool.line.step1');
  else if (!dst) status = <>{t('tool.line.step2')} · <b>{tm(src.name)}</b></>;
  else if (plan && plan.ok) { status = <><Check size={14} aria-hidden /> {tm(src.name)} → {tm(dst.name)} · {t('tool.line.tiles', { n: plan.tiles })}</>; tone = 'ok'; }
  else { status = <><X size={14} aria-hidden /> {plan?.reason ? tm(plan.reason) : t('tool.line.step2')}</>; tone = 'bad'; }
  if (!plan?.ok && plan && !v) tone = 'warn';
  return (
    <div className="build-bar line-bar" role="region" aria-label={t('tool.line.title')} data-test="line-bar">
      <div className="build-info">
        <div className="build-title"><Route size={18} aria-hidden /> {t('tool.line.title')}</div>
        <div className={`build-status ${tone}`} data-test="build-status">{status}</div>
        {tool.note && <div className="line-note warn-text">{tm(tool.note)}</div>}
        {src && dst && (
          <div className="line-chips">
            {prods.length > 1 && prods.map((p) => (
              <button key={p} className={`chip ${tool.product === p ? 'on' : ''}`} onClick={() => game.setLineProduct(p)} aria-pressed={tool.product === p} data-test={`line-prod-${p}`}>
                <ProductIcon product={p} /> {prodLabel(p, dst)}
              </button>
            ))}
            {prods.length === 1 && <span className="chip static"><ProductIcon product={prods[0]} /> {prodLabel(prods[0], dst)}</span>}
            <button className="chip" onClick={() => game.cycleLineVehicle()} data-test="line-veh">
              <Truck size={14} aria-hidden /> {v ? `${tm(vehicleName(v))} · ${VEHICLE_TYPES[v.type].capacity}` : t('tool.line.noVehicle')}
            </button>
            {back && (
              <button className={`chip ${tool.backhaul ? 'on' : ''}`} onClick={() => game.toggleLineBackhaulDraft()} aria-pressed={tool.backhaul} data-test="line-back">
                <Recycle size={14} aria-hidden /> {t('tool.line.back')}
              </button>
            )}
          </div>
        )}
        {plan && plan.path.length > 0 && (
          <dl className="line-est" data-test="line-est">
            <div><dt>{t('tool.line.capacity')}</dt><dd>≈ {Math.round(plan.capacityDay)} / {t('common.day')}</dd></div>
            <div><dt>{t('tool.line.demand')}</dt><dd>{plan.demandDay === null ? t('tool.line.depot') : `≈ ${Math.round(plan.demandDay)} / ${t('common.day')}`}</dd></div>
            <div><dt>{t('tool.line.cost')}</dt><dd>≈ {money(Math.round(plan.runDay))}{plan.wholesaleDay > 0 ? ` + ${money(Math.round(plan.wholesaleDay))} ${t('tool.line.wholesale')}` : ''}</dd></div>
            <div><dt>{t('tool.line.trips')}</dt><dd>≈ {Math.min(plan.tripsDay, plan.unitsDay / plan.cap).toFixed(1)} / {t('common.day')}</dd></div>
          </dl>
        )}
        {back && tool.backhaul && (
          <div className="line-back small" data-test="line-back-info">
            {back.ok
              ? <PlaytestMarker event="estimateViewed">{t('tool.line.backInfo', { n: back.amount, income: money(back.income), d: back.detour, cost: money(Math.round(back.detourCost)), to: tm(back.home) })} · <span className={RISK_TONE[back.risk]}>{t(`risk.${back.risk}` as 'risk.low')}</span></PlaytestMarker>
              : <span className="warn-text">{tm(back.reason)}</span>}
          </div>
        )}
        {plan && plan.path.length > 0 && <div className="line-assume small muted">{t(v ? 'tool.line.assume' : 'tool.line.assumeVan')}</div>}
      </div>
      <div className="build-actions">
        <button aria-label={t(game.ui.showLines ? 'lines.hide' : 'lines.show')} title={t(game.ui.showLines ? 'lines.hide' : 'lines.show')} className="btn" onClick={() => game.setShowLines(!game.ui.showLines)} data-test="lines-toggle">
          {game.ui.showLines ? <EyeOff size={18} /> : <Eye size={18} />} <span className="lbl">{t(game.ui.showLines ? 'lines.hide' : 'lines.show')}</span>
        </button>
        {src && <button aria-label={t('tool.restart')} title={t('tool.restart')} className="btn" onClick={() => game.restartLine()}><Eraser size={18} /> <span className="lbl">{t('tool.restart')}</span></button>}
        <button aria-label={t('tool.cancel')} title={t('tool.cancel')} className="btn" onClick={() => game.setTool(null)}><X size={18} /> <span className="lbl">{t('tool.cancel')}</span></button>
        <button aria-label={t('tool.confirm')} title={t('tool.confirm')} className="btn primary" disabled={!plan?.ok} onClick={() => game.confirmLineTool()} data-test="confirm-line"><Check size={18} /> <span className="lbl">{t('tool.confirm')}</span></button>
      </div>
    </div>
  );
}

/** v1.9 dekor listesi: ücretsiz dekorlar ve sahip olunan paket dekorları; kilitli paket dekoru yalnızca etiketle gösterilir. */
function DecorOptions() {
  const game = useGame();
  const items = DECOR_ITEMS.filter((d) => d.requires === null || game.cos.has(d.requires));
  const lockedPack = DECOR_ITEMS.some((d) => d.requires && !game.cos.has(d.requires));
  return (
    <>
      <p className="small muted">{t('decor.intro')}</p>
      <button className="build-opt" onClick={() => game.startDecor(null)} data-test="decor-select">
        <span className="bo-icon"><Hand size={22} aria-hidden /></span>
        <span className="bo-text"><b>{t('decor.selectTool')}</b><span className="bo-desc">{t('decor.selectToolDesc')}</span></span>
      </button>
      {items.map((d) => (
        <button key={d.id} className="build-opt" onClick={() => game.startDecor(d.id)} data-test={`decor-opt-${d.id}`}>
          <span className="bo-icon"><img src={decorPreview(d.id)} alt="" width={40} height={40} /></span>
          <span className="bo-text"><b>{t(`decor.${d.id}` as 'decor.tree')}</b><span className="bo-desc">{t(d.size === 2 ? 'decor.size2' : 'decor.size1')}{d.requires ? ` · ${t('decor.fromPack')}` : ` · ${t('decor.free')}`}</span></span>
        </button>
      ))}
      {lockedPack && game.commerceEnabled && <p className="hint">{t('decor.moreInStore')}</p>}
    </>
  );
}

function DecorBar() {
  const game = useGame();
  const tool = game.ui.tool;
  if (tool?.kind !== 'decor') return null;
  const sel = tool.selected ? game.sim.state.looks.decor.find((d) => d.id === tool.selected) : null;
  const item = tool.item ? decorById(tool.item) : null;
  const status = tool.note ? tm(tool.note) : sel ? (tool.moving ? t('decor.moveHint') : t('decor.selected', { name: t(`decor.${sel.item}` as 'decor.tree') })) : item ? t('decor.placeHint', { name: t(`decor.${item.id}` as 'decor.tree') }) : t('decor.selectHint');
  return (
    <ToolFrame title={<><Flower2 size={18} aria-hidden /> {t('build.tab.decor')}</>} status={status} statusTone={tool.note ? 'bad' : ''}>
      {sel && <button className={`btn ${tool.moving ? 'primary' : ''}`} onClick={() => game.decorAction('move')} data-test="decor-move"><Move size={18} /> <span className="lbl">{t('decor.move')}</span></button>}
      {sel && <button className="btn" onClick={() => game.decorAction('rotate')} data-test="decor-rotate"><RotateCw size={18} /> <span className="lbl">{t('decor.rotate')}</span></button>}
      {sel && <button className="btn danger" onClick={() => game.decorAction('remove')} data-test="decor-remove"><Trash2 size={18} /> <span className="lbl">{t('decor.remove')}</span></button>}
      {!sel && item && <button className="btn" onClick={() => { tool.rot = (tool.rot + 1) % 4; game.bump(); }}><RotateCw size={18} /> <span className="lbl">{t('decor.rotate')}</span></button>}
      <button aria-label={t('tool.cancel')} className="btn" onClick={() => game.setTool(null)} data-test="decor-done"><X size={18} /> <span className="lbl">{t('decor.done')}</span></button>
    </ToolFrame>
  );
}

/** 3.33 · Tarla aracı: ürün seç → haritada köşeye dokun (3×3 önizleme) → Ek. Mevcut tarlaya dokununca kartı açılır. */
function FieldBar() {
  const game = useGame(), sim = game.sim, tool = game.ui.tool;
  if (tool?.kind !== 'field') return null;
  const now = sim.state.time;
  const sel = tool.selected ? sim.state.fields?.find((f) => f.id === tool.selected) ?? null : null;
  const why = game.fieldPreviewReason();
  const noAccess = tool.at && !why && !fieldAccess(sim, tool.at);
  let status: ReactNode = null, tone: 'ok' | 'bad' | 'warn' | '' = '';
  if (tool.note) { status = tm(tool.note); tone = 'bad'; }
  else if (sel) status = null;
  else if (!tool.crop) status = t('field.hint');
  else if (!tool.at) status = t('field.pick');
  else if (why) { status = tm(why); tone = 'bad'; }
  else if (noAccess) { status = t('field.noRoad'); tone = 'warn'; }
  else { status = `${t(`crop.${tool.crop}` as TKey)} · ${money(CROPS[tool.crop].cost)}`; tone = 'ok'; }
  return (
    <div className="build-bar field-bar" role="region" aria-label={t('field.title')} data-test="field-bar">
      <TutStrip />
      <div className="build-info">
        <div className="build-title">{sel ? <CropIcon crop={sel.crop} size={18} /> : <Sprout size={18} aria-hidden />} {sel ? <>{t(`crop.${sel.crop}` as TKey)}{sel.sample && <span className="badge">{t('field.sample')}</span>}</> : t('field.title')}</div>
        {!sel && <div className="field-crops" role="radiogroup" aria-label={t('field.title')}>
          {CROP_IDS.map((c) => {
            const d = CROPS[c], locked = sim.level < d.unlockLevel;
            return <button key={c} role="radio" aria-checked={tool.crop === c} disabled={locked} className={`field-crop ${tool.crop === c ? 'active' : ''}`} onClick={() => game.fieldAction('crop', c)} data-test={`crop-${c}`}>
              <b>{locked ? <Lock size={14} aria-hidden /> : <CropIcon crop={c} size={18} />} {t(`crop.${c}` as TKey)}</b>
              <span>{locked ? t('build.locked', { level: d.unlockLevel }) : `${money(d.cost)} · ${d.yield}`}</span>
            </button>;
          })}
        </div>}
        {sel && (() => {
          const st = fieldStage(sel, now), p = harvestProgress(sel, now), w = harvestWait(sim, sel), d = CROPS[sel.crop];
          const line = sel.haul ? t('field.hauling', { s: Math.max(0, Math.ceil(sel.haul.duration - now + sel.haul.startedAt)) })
            : p != null ? t('field.harvesting', { p: Math.round(p * 100) })
            : st >= 3 && w ? tm(w)
            : st >= 3 ? t('field.ready') : t('field.eta', { s: Math.ceil(fieldEta(sel, now)) });
          return <dl className="facts field-facts" data-test="field-card">
            <div><dt>{t(`stage.${st}` as TKey)}</dt><dd data-test="field-line">{line}</dd></div>
            <div><dt>{t('field.harvests', { n: sel.harvests })}</dt><dd>{t('field.yield', { units: d.yield, min: ((d.stageSec * 3 + 18) / 60).toFixed(1), seed: money(d.seed) })}</dd></div>
          </dl>;
        })()}
        {status && <div className={`build-status ${tone}`} data-test="build-status">{status}</div>}
        {sel && <div className="hint">{t('field.removeNote')}</div>}
      </div>
      <div className="build-actions">
        {sel && <button className="btn danger" onClick={() => game.fieldAction('remove')} data-test="field-remove"><Trash2 size={18} /> <span className="lbl">{t('field.remove')}</span></button>}
        {!sel && tool.at && tool.crop && <button className="btn primary" disabled={!!why} onClick={() => game.fieldAction('plant')} data-test="field-plant"><Check size={18} /> <span className="lbl">{t('field.plant')} · {money(CROPS[tool.crop].cost)}</span></button>}
        <button aria-label={t('tool.cancel')} className="btn" onClick={() => (sel || tool.at) ? game.fieldAction('deselect') : game.setBuildTab('homes')} data-test="field-done"><X size={18} /> <span className="lbl">{t('tool.cancel')}</span></button>
      </div>
    </div>
  );
}

/** 3.26 · Mahalle önce/şimdi: satın alma anındaki şehir ölçümü ile canlı değer; parselin kendi katkısı ayrı. */
function ParcelImpact({ id }: { id: number }) {
  const sim = useGame().sim, { before, now, here } = parcelImpact(sim, id);
  const row = (k: string, b: number | null, n: number, fmt: (v: number) => string = String) => <tr key={k}>
    <th scope="row">{t(`hood.${k}` as TKey)}</th><td>{b === null ? '—' : fmt(b)}</td><td>{fmt(n)}</td>
    <td className={b === null || n === b ? '' : n > b ? 'pos' : 'neg'}>{b === null ? '' : `${n - b >= 0 ? '+' : ''}${fmt(n - b)}`}</td></tr>;
  return <div className="hood-impact" data-test="parcel-impact">
    <b>{t('hood.title')}</b>
    <p className="small">{t('hood.here', { houses: here.houses, residents: here.residents, sites: here.sites, linked: here.linked, roads: here.connected })}</p>
    <table><thead><tr><th /><th>{t('hood.before')}</th><th>{t('hood.now')}</th><th>Δ</th></tr></thead><tbody>
      {row('pop', before?.pop ?? null, now.pop)}{row('houses', before?.houses ?? null, now.houses)}
      {row('served', before?.served ?? null, now.served)}{row('tax', before?.tax ?? null, now.tax, v => money(v))}{row('cars', before?.cars ?? null, now.cars)}
    </tbody></table>
    {!before && <p className="small muted">{t('hood.noBefore')}</p>}
    {here.houses + here.sites > 0 && here.linked < here.houses && <p className="small reason">{t('hood.unlinked')}</p>}
  </div>;
}
