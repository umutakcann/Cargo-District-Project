import { ResidentCard } from './Residents';
import { DailyChip } from './DailyRoute';
import { dockAlerts, type DockAlert } from '../sim/alerts';
import { claimableOrders } from '../sim/orders';
import { ventureObjectives } from '../sim/ventures';
import { cityInteractionBlocked, eventCardVisible } from '../game/uiBlocking';
import { useEffect, useRef, useState } from 'react';
import {
  Cloud, CloudRain, Moon, Sun,
  Building2, Check, CircleAlert, CircleCheck, Crosshair, FileText, Info, LocateFixed, Navigation2, Menu, OctagonAlert, Pause, Play, RotateCcw, RotateCw,
  Hammer, Star, Target, Truck, X, MessageCircle,
} from './icons';
import { GOALS } from '../config/balance';
import { money, pct, signed, t, tm } from '../i18n';
import { currentGoal, goalProgress } from '../sim/goals';
import { CHAPTER1, CHAPTER2, currentTask, taskIndex, taskProgress } from '../sim/chapter';
import { TUTORIAL_STEPS, type Speed } from '../game/game';
import { useGame } from './context';
import { foundingPhase } from '../sim/founding';
import { FreePlayChip } from './FreePlay';
import { freePlayOpen } from '../sim/freeplay';
import { Bar } from './components';

// ---------------------------------------------------------------- üst çubuk

function AnimatedCash({ value, reduced }: { value: number; reduced: boolean }) {
  const [shown, setShown] = useState(value);
  const [flash, setFlash] = useState<'' | 'up' | 'down'>('');
  const prev = useRef(value);
  const rounded = Math.round(value);
  useEffect(() => {
    const diff = value - prev.current;
    const from = prev.current;
    prev.current = value;
    if (Math.abs(diff) < 50 || reduced) {
      setShown(value);
      return;
    }
    setFlash(diff > 0 ? 'up' : 'down');
    const t0 = setTimeout(() => setFlash(''), 700);
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / 450);
      setShown(from + (value - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rounded]);
  return <span className={`cash ${flash} ${value < 0 ? 'negative' : ''}`}>{money(shown)}</span>;
}

export function TopBar() {
  const game = useGame();
  const s = game.sim.state;
  const clock = game.sim.gameClock();
  const lp = game.sim.levelProgress();
  const net = s.today.income - s.today.expense;
  const speeds: Speed[] = [1, 2, 4];
  const founder = game.appearance().showFounderBadge;
  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" onClick={() => game.openPause()} aria-label={t('hud.menu')}>
        <Menu size={22} />
      </button>
      <button className="tb-group cash-btn" onClick={() => game.openCompany('finance')} aria-label={`${t('hud.cash')} · ${t('company.tab.finance')}`} data-test="tb-cash">
        <span className="tb-label">{t('hud.cash')}</span>
        <AnimatedCash value={s.cash} reduced={game.settings.reducedMotion} />
      </button>
      <div className="tb-group wide-only" title={t('hud.todayNet')}>
        <span className="tb-label">{t('hud.today')}</span>
        <span className={`tb-value ${net >= 0 ? 'pos' : 'neg'}`}>{signed(net)}</span>
      </div>
      <button className="tb-group level" onClick={() => game.setPanel('company')} aria-label={t('hud.levelAria', { level: lp.next ? s.progress.level : s.progress.level })}>
        <span className="tb-label">
          {t('hud.level', { level: s.progress.level })}
          {founder && <span className="founder-badge" title={t('cos.founderBadge')}>★</span>}
        </span>
        <Bar value={lp.frac * 100} max={100} label={t('hud.xp')} />
      </button>
      <div className="tb-group wide-only" title={t('hud.repHint')}>
        <span className="tb-label">{t('hud.rep')}</span>
        <span className="tb-value rep"><Star size={13} aria-hidden /> {Math.round(s.reputation)}</span>
      </div>
      <div className="tb-group clock">
        <span className="tb-label">{t('hud.day', { day: clock.day })}</span>
        <span className="tb-value">{String(clock.hour).padStart(2, '0')}:{String(clock.minute).padStart(2, '0')} <WeatherIcon hour={clock.hour} /></span>
      </div>
      <button className={`icon-btn inbox-btn ${game.ui.inbox.open ? 'active' : ''}`} onClick={() => game.toggleInbox()} aria-expanded={game.ui.inbox.open} data-test="inbox-btn"
        aria-label={game.ui.inbox.unread ? t('inbox.openNew', { n: game.ui.inbox.unread }) : t('inbox.title')}>
        <MessageCircle size={20} aria-hidden />{game.ui.inbox.unread > 0 && <span className="inbox-badge" aria-hidden>{game.ui.inbox.unread > 9 ? '9+' : game.ui.inbox.unread}</span>}
      </button>
      <div className="speed" role="group" aria-label={t('hud.speed')}>
        <button className={`spd ${game.ui.paused ? 'active' : ''}`} onClick={() => game.togglePause()} aria-pressed={game.ui.paused} aria-label={game.ui.paused ? t('hud.resume') : t('hud.pause')}>
          {game.ui.paused ? <Play size={18} /> : <Pause size={18} />}
        </button>
        {speeds.map((sp) => (
          <button key={sp} className={`spd spd-fixed ${!game.ui.paused && game.ui.speed === sp ? 'active' : ''}`} aria-pressed={!game.ui.paused && game.ui.speed === sp} onClick={() => game.setSpeed(sp)}>
            {sp}×
          </button>
        ))}
        {/* 3.34: dar ekranda tek hız düğmesi (1× → 2× → 4×) */}
        <button className={`spd spd-cycle ${!game.ui.paused ? 'active' : ''}`} data-test="speed-cycle" aria-label={`${t('hud.speed')}: ${game.ui.speed}×`}
          onClick={() => game.setSpeed(speeds[(speeds.indexOf(game.ui.speed) + 1) % speeds.length])}>
          {game.ui.speed}×
        </button>
      </div>
      {game.ui.saveError && <span className="save-warn" role="status"><CircleAlert size={14} /> {t('hud.saveFailed')} <button className="btn small" onClick={() => game.saveNow()}>{t('common.retry')}</button></span>}
    </header>
  );
}

// ---------------------------------------------------------------- hedef çipi

export function ObjectiveChip() {
  const game = useGame();
  if (game.ui.mode === 'build') return null;
  if (game.ui.daily) return <DailyChip />;
  const active = game.sim.state.ventures.active;
  if (active) {
    const objectives = ventureObjectives(game.sim, active.path, active.pace);
    const next = objectives.find(o => o.cur < o.target);
    const done = objectives.filter(o => o.cur >= o.target).length;
    return <button className="objective chapter venture" onClick={() => game.setPanel('company')}>
      <Target size={18} aria-hidden />
      <span className="obj-text"><span className="obj-kicker">{t(`lab.path.${active.path}`)} · {done}/{objectives.length}</span>
      <span className="obj-title">{next ? `${t(`lab.obj.${next.id}`)}: ${next.cur}/${next.target}` : t('lab.claim')}</span>
      <Bar value={objectives.reduce((n,o)=>n+Math.min(1,o.cur/o.target),0)} max={objectives.length} label={t('lab.active')}/></span>
    </button>;
  }
  // 3.24: kuruluş sürerken tek görev: depo → yol (rehber balonu ile aynı adım; çelişen bölüm görevi gösterilmez)
  if (foundingPhase(game.sim)) return <FoundingChip />;
  const task = currentTask(game.sim);
  if (task) return <ChapterChip />;
  if (freePlayOpen(game.sim)) return <FreePlayChip />;
  const g = currentGoal(game.sim);
  if (!g) return null;
  const pr = goalProgress(game.sim, g);
  return (
    <button className="objective" onClick={() => game.setPanel('company')}>
      <Target size={16} aria-hidden />
      <span className="obj-text">
        <span className="obj-title">{t('hud.goal')}: {tm({ k: `goal.${g.id}` })}</span>
        <Bar value={pr.cur} max={pr.target} label={tm({ k: `goal.${g.id}` })} />
      </span>
    </button>
  );
}

/** 3.24 kuruluş görevi: tek adım, gerçek maliyet; Göster aracı açar ve kamerayı önerilen yere götürür. */
function FoundingChip() {
  const game = useGame();
  const depot = foundingPhase(game.sim) === 'depot';
  const plan = game.ui.roadPlan;
  const title = t(depot ? 'found324.chipDepot' : 'found324.chipRoad');
  return (
    <div className="objective chapter ch1 founding" role="group" aria-label={title} data-test="founding-chip">
      <button className="obj-main" onClick={() => game.focusFounding()}>
        <Target size={16} aria-hidden />
        <span className="obj-text">
          <span className="obj-kicker">{t('found324.kicker', { n: depot ? 1 : 2 })} · {depot ? t('found324.free') : plan ? t('found324.roadCost', { cost: money(plan.cost) }) : t('ch1.road.title')}</span>
          <span className="obj-title">{title}</span>
        </span>
      </button>
      <button className="btn small primary obj-go" onClick={() => game.focusFounding()} data-test="chapter-go">{t('ch1.show')}</button>
    </div>
  );
}

/** Bölümün sıradaki görevi: koşul, ilerleme, önceden yazılı ödül ve "Göster". */
function ChapterChip() {
  const game = useGame();
  const task = currentTask(game.sim)!;
  const pr = taskProgress(game.sim, task.id);
  const idx = taskIndex(task) + 1;
  const total = task.chapter === 'ch1' ? CHAPTER1.length : CHAPTER2.length;
  const title = t(`${task.chapter}.${task.id}.title` as 'ch1.road.title');
  return (
    <div className={`objective chapter ${task.chapter}`} role="group" aria-label={t(`${task.chapter}.title` as 'ch1.title')}>
      <button className="obj-main" onClick={() => game.setPanel('company')}>
        <Target size={16} aria-hidden />
        <span className="obj-text">
          <span className="obj-kicker">{t(task.chapter === 'ch1' ? 'ch1.short' : 'ch2.short', { n: idx, total })} · {t('ch1.reward', { amount: task.reward.money.toLocaleString('tr') })}</span>
          <span className="obj-title">{title}</span>
          {pr.target > 1 && <span className="obj-prog"><Bar value={pr.cur} max={pr.target} label={title} /><span className="obj-num">{Math.floor(pr.cur)}/{pr.target}</span></span>}
        </span>
      </button>
      <button className="btn small primary obj-go" onClick={() => game.chapterFocus(task)} data-test="chapter-go">{t('ch1.show')}</button>
    </div>
  );
}

// ---------------------------------------------------------------- alt araç çubuğu

export function Dock() {
  const game = useGame();
  const { panel, mode } = game.ui;
  const open = game.sim.state.contracts.filter((c) => c.status === 'open').length;
  const active = game.sim.state.contracts.filter((c) => c.status === 'accepted').length;
  const orders = claimableOrders(game.sim); // 3.6: toplanmaya hazır günlük sipariş
  const idle = game.sim.state.vehicles.filter((v) => v.state === 'idle').length;
  const alerts = dockAlerts(game.sim); // 3.10: sorun panel kapalıyken de menü düğmesinde görünür
  const items = [
    // İnşa: rayın en üstünde, sinyal renginde (şehir kurma oyunun merkezinde)
    { id: 'build', label: t('dock.build'), icon: Hammer, active: mode === 'build', onClick: () => game.setMode(mode === 'build' ? 'select' : 'build'), badge: null, alert: null as DockAlert | null },
    { id: 'contracts', label: t('dock.contracts'), icon: FileText, active: panel === 'contracts', onClick: () => game.setPanel('contracts'), badge: orders ? `${orders}✓` : active ? `${active}!` : open || null, alert: alerts.contracts },
    { id: 'fleet', label: t('dock.fleet'), icon: Truck, active: panel === 'fleet', onClick: () => game.setPanel('fleet'), badge: idle || null, alert: alerts.fleet },
    { id: 'company', label: t('dock.company'), icon: Building2, active: panel === 'company', onClick: () => game.setPanel('company'), badge: null, alert: null },
  ];
  return (
    <nav className="dock" aria-label={t('dock.aria')}>
      {items.map((it) => {
        const al = it.alert && it.alert.level ? it.alert : null;
        const alText = al ? t(`dock.alert.${al.reason!}`, { n: al.count }) : undefined;
        return (
        <button key={it.id} className={`dock-btn ${it.id === 'build' ? 'dock-build' : ''} ${it.active ? 'active' : ''} ${al ? `alert-${al.level}` : ''}`} onClick={it.onClick} aria-pressed={it.active}
          data-test={`dock-${it.id}`} data-alert={al ? al.level! : undefined} title={alText} aria-description={alText}>
          <it.icon size={22} aria-hidden />
          <span className="dock-label">{it.label}</span>
          {it.badge !== null && <span className="dock-badge">{it.badge}</span>}
        </button>
        );
      })}
    </nav>
  );
}

export function CameraControls() {
  const game = useGame();
  if (game.ui.mode === 'build') return null;
  return (
    <div className="cam-ctrl" role="group" aria-label={t('cam.aria')}>
      <button className="round-btn" onClick={() => game.rotate(1)} aria-label={t('cam.rotateLeft')}><RotateCcw size={20} /></button>
      <button className="round-btn" onClick={() => game.rotate(-1)} aria-label={t('cam.rotateRight')}><RotateCw size={20} /></button>
      <button className="round-btn" onClick={() => game.recenter()} aria-label={t('cam.recenter')}><LocateFixed size={20} /></button>
      <CompassButton />
    </div>
  );
}

/** 2.9: kamera yönünü gösteren pusula; dokununca başlangıç yönüne döner. Ok her karede kameradan okunur (React güncellemesi yok). */
function CompassButton() {
  const game = useGame();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const h = game.renderer?.cameraHeading ?? 0;
      if (ref.current) ref.current.style.transform = `rotate(${(-h * 180) / Math.PI}deg)`;
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [game]);
  return (
    <button className="round-btn compass" data-test="cam-reset-view" onClick={() => game.resetView()} aria-label={t('cam.resetView')} title={t('cam.resetView')}>
      <span ref={ref} className="compass-needle" aria-hidden><Navigation2 size={20} /></span>
    </button>
  );
}

// ---------------------------------------------------------------- bildirimler

const ICON = { success: CircleCheck, info: Info, warning: CircleAlert, error: OctagonAlert };
const PREFIX: Record<string, 'toast.ok' | 'toast.info' | 'toast.warn' | 'toast.err'> = { success: 'toast.ok', info: 'toast.info', warning: 'toast.warn', error: 'toast.err' };

export function Toasts() {
  const game = useGame();
  if (cityInteractionBlocked(game.ui)) return null;
  if (game.ui.inbox.open) return <Inbox />;
  return (
    <div className="toasts" aria-live="polite">
      {game.ui.toasts.map((n) => {
        const Icon = ICON[n.kind];
        return (
          <div key={n.id} className={`toast ${n.kind}`}>
            <Icon size={18} aria-hidden />
            <span className="sr">{t(PREFIX[n.kind])}</span>
            <span className="toast-text">{tm(n.text)}</span>
            {n.action && (
              <button className="btn small ghost" onClick={() => { n.action!.run(); game.dismissToast(n.id); }}>
                {tm(n.action.label)}
              </button>
            )}
            <button className="toast-x" onClick={() => game.dismissToast(n.id)} aria-label={t('common.close')}><X size={16} /></button>
          </div>
        );
      })}
    </div>
  );
}

/** 3.34 · Bildirim kutusu: ekrandan kaybolan bildirimler burada kalır (oturum boyunca, en yeni üstte). */
function Inbox() {
  const game = useGame(), list = game.ui.inbox.list;
  // oyun saati (üst çubuktaki saatle aynı ölçek: 1 sim-sn = 2 oyun dakikası)
  const ago = (s: number) => { const tot = s * 2 + 360, d = Math.floor(tot / 1440) + 1, m = Math.floor(tot % 1440);
    return t('inbox.at', { day: d, time: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }); };
  return (
    <section className="inbox" role="dialog" aria-label={t('inbox.title')} data-test="inbox">
      <header><b>{t('inbox.title')}</b><button className="toast-x" onClick={() => game.toggleInbox(false)} aria-label={t('common.close')}><X size={18} /></button></header>
      {list.length === 0 ? <p className="inbox-empty">{t('inbox.empty')}</p> : <ul>
        {list.map((n) => { const Icon = ICON[n.kind]; return (
          <li key={n.id} className={`toast ${n.kind}`}>
            <Icon size={18} aria-hidden /><span className="sr">{t(PREFIX[n.kind])}</span>
            <span className="toast-text">{tm(n.text)}<small>{ago(n.time)}</small></span>
            {n.action && <button className="btn small ghost" onClick={() => { n.action!.run(); game.toggleInbox(false); }}>{tm(n.action.label)}</button>}
          </li>); })}
      </ul>}
    </section>
  );
}

// ---------------------------------------------------------------- olay kartları

export function EventCards() {
  const game = useGame();
  const card = game.ui.cards[0];
  const cardRef = useRef<HTMLElement>(null);
  const visible = eventCardVisible(game.ui);
  useEffect(() => {
    if (!visible) return;
    cardRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
  }, [visible, card?.id]);
  // olay kartı açık panelin üstüne binmesin: panel kapanınca gösterilir (kart sırada bekler)
  if (!card || !eventCardVisible(game.ui)) return null;
  if (card.kind === 'resident') return <ResidentCard card={card} />; // 3.10
  let title = '', body: React.ReactNode = null;
  if (card.kind === 'day') {
    const s = card.summary;
    title = t('card.dayTitle', { day: s.day });
    body = (
      <dl className="facts">
        <div><dt>{t('card.income')}</dt><dd className="pos">{money(s.income)}</dd></div>
        <div><dt>{t('card.expense')}</dt><dd className="neg">{money(s.expense)}</dd></div>
        <div><dt>{t('card.net')}</dt><dd className={s.net >= 0 ? 'pos' : 'neg'}>{signed(s.net)}</dd></div>
        <div><dt>{t('card.deliveries')}</dt><dd>{s.deliveries} <span className="muted small">({t('card.early', { n: s.early })})</span></dd></div>
        <div><dt>{t('card.utilization')}</dt><dd>{s.utilization === null ? '—' : pct(s.utilization)}</dd></div>
        <div><dt>{t('card.failed')}</dt><dd>{s.failed}</dd></div>
      </dl>
    );
    if (s.top?.length || s.tip) body = (
      <>
        {body}
        {!!s.top?.length && <ul className="day-top" data-test="day-top">
          {s.top.map((r) => <li key={r.cat}><span>{t(`ledger.${r.cat}` as 'ledger.contract')}</span><b className={r.amount >= 0 ? 'pos' : 'neg'}>{signed(r.amount)}</b></li>)}
        </ul>}
        {s.tip && <p className={`day-tip ${s.tip === 'good' || s.tip === 'invest' ? 'ok' : 'warn'}`} data-test="day-tip">{t(`card.tip.${s.tip}` as 'card.tip.good', { n: s.failed })}</p>}
      </>
    );
  } else if (card.kind === 'goal') {
    const g = GOALS.find((x) => x.id === card.goal)!;
    title = t('card.goalTitle');
    body = (
      <>
        <p className="strong">{tm({ k: `goal.${g.id}` })}</p>
        <p>{t('card.goalReward', { amount: money(g.reward), xp: g.xp })}</p>
        {(() => {
          const next = currentGoal(game.sim);
          return next ? <p className="muted">{t('card.nextGoal')}: {tm({ k: `goal.${next.id}` })}</p> : null;
        })()}
      </>
    );
  } else if (card.kind === 'growth') {
    const b = game.sim.building(card.buildingId);
    title = t('growth.cardTitle');
    body = (
      <>
        <p className="strong">{b ? tm(b.name) : ''}</p>
        <p>{t(`growth.${card.growth}.reward` as 'growth.market.reward')}</p>
        <button className="btn small" onClick={() => { if (b) game.selectAndFocus({ type: 'building', id: b.id }); game.dismissCard(card.id); }}>{t('growth.show')}</button>
      </>
    );
  } else {
    title = t('card.levelTitle', { level: card.level });
    body = <p>{t(`unlock.level${Math.min(card.level, 6)}` as 'unlock.level2')}</p>;
  }
  return (
    <div className="backdrop event-backdrop"><aside className={`event-card ${card.kind}`} ref={cardRef} role="dialog" aria-modal="true" aria-labelledby="event-card-title">
      <h3 id="event-card-title">{title}</h3>
      {body}
      <div className="card-actions end">
        <button className="btn primary small" onClick={() => game.dismissCard(card.id)}>
          <Check size={16} /> {t('common.ok')}
        </button>
      </div>
    </aside></div>
  );
}

// ---------------------------------------------------------------- öğretici

export function Tutorial() {
  const game = useGame();
  const tu = game.sim.state.tutorial;
  if (!tu.active || tu.completed || game.ui.modal || game.ui.overlay !== 'none' || game.ui.mode === 'build' || game.sim.state.buildTutorial.active || game.ui.cards.length) return null;
  const key = TUTORIAL_STEPS[tu.step];
  return (
    <aside className="coach" aria-label={t('tut.aria')}>
      <div className="coach-head">
        <span className="coach-count">{t('tut.step', { n: tu.step + 1, total: TUTORIAL_STEPS.length })}</span>
        <button className="link-btn" onClick={() => game.skipTutorial()}>{t('tut.skip')}</button>
      </div>
      <h3>{t(`tut.${key}.title` as 'tut.pan.title')}</h3>
      <p>{t(`tut.${key}.text` as 'tut.pan.text')}</p>
      <div className="coach-dots" aria-hidden>
        {TUTORIAL_STEPS.map((_, i) => <span key={i} className={i < tu.step ? 'done' : i === tu.step ? 'cur' : ''} />)}
      </div>
    </aside>
  );
}

export function FollowBadge() {
  const game = useGame();
  if (!game.ui.following) return null;
  return (
    <button className="follow-badge" onClick={() => game.follow(null)}>
      <Crosshair size={16} /> {t('veh.following')} · {t('veh.stopFollow')}
    </button>
  );
}

/** v1.9 küçük hava göstergesi (görsel hava; oyunu etkilemez). Simge + ekran okuyucu metni. */
function WeatherIcon({ hour }: { hour: number }) {
  const game = useGame();
  if (!game.settings.weather && !game.settings.dayNight) return null;
  const k = game.renderer?.weatherKind ?? 'clear';
  const night = game.settings.dayNight && (hour >= 21 || hour < 5);
  const Icon = k === 'rain' ? CloudRain : k === 'cloudy' ? Cloud : night ? Moon : Sun;
  const label = k === 'clear' && night ? t('weather.night') : t(`weather.${k}` as 'weather.clear');
  return <span className="wx" role="img" aria-label={t('weather.aria', { w: label })} title={t('weather.aria', { w: label })} data-test="weather-icon" data-weather={k}><Icon size={13} aria-hidden /></span>;
}
