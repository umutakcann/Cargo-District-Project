import { LivingDistrict } from './LivingDistrict';
import { CityLab } from './CityLab';
import { useState } from 'react';
import { Check, Lock, ShoppingBag, Target } from './icons';
import { GOALS, LEVEL_UNLOCKS, MAX_LEVEL } from '../config/balance';
import { FACADES, LIVERIES, LOGOS, type Appearance } from '../config/cosmetics';
import { money, num, pct, signed, t, tm } from '../i18n';
import { goalProgress } from '../sim/goals';
import { growthProgress } from '../sim/growth';
import { CITY } from '../config/city';
import { CHAPTER1, CHAPTER2, CHAPTER2_REWARD, chapter2Open, currentTask, taskProgress, type ChapterId } from '../sim/chapter';
import { useGame } from './context';
import { FreePlaySection } from './FreePlay';
import { DistrictCard } from './DistrictCard';
import { Bar, Sheet, Tabs, Toggle } from './components';
import { LogoIcon } from './LogoIcon';
import { BankSection, OfflineInfo } from './Economy36';

type Tab = 'district' | 'projects' | 'goals' | 'finance' | 'look';

export function CompanyPanel() {
  const game = useGame();
  const [tab, setTab] = useState<Tab>((game.ui.companyTab as Tab | undefined) ?? 'district');
  return (
    <Sheet
      className="company-sheet"
      title={t('company.title')}
      onClose={() => game.setPanel('company')}
      tabs={<Tabs value={tab} onChange={setTab} items={[
        { id: 'district', label: t('living.title') },
        { id: 'projects', label: t('lab.title') },
        { id: 'goals', label: t('company.tab.goals') },
        { id: 'finance', label: t('company.tab.finance') },
        { id: 'look', label: t('company.tab.look') },
      ]} />}
    >
      {tab === 'district' && <LivingDistrict />}
      {tab === 'projects' && <CityLab />}
      {tab === 'goals' && <Goals />}
      {tab === 'finance' && <Finance />}
      {tab === 'look' && <Look />}
    </Sheet>
  );
}

function Goals() {
  const game = useGame();
  const s = game.sim.state;
  const lp = game.sim.levelProgress();
  const nextUnlocks = Object.entries(LEVEL_UNLOCKS).filter(([lvl]) => Number(lvl) > s.progress.level).slice(0, 2);
  return (
    <>
      <div className="level-card">
        <div className="level-num">{s.progress.level}</div>
        <div className="level-info">
          <div className="strong">{t('company.level', { level: s.progress.level, max: MAX_LEVEL })}</div>
          <Bar value={lp.frac * 100} max={100} label={t('hud.xp')} />
          <div className="small muted">{lp.next ? t('company.xp', { cur: num(lp.cur), next: num(lp.next) }) : t('company.maxLevel')}</div>
        </div>
      </div>
      {nextUnlocks.length > 0 && (
        <ul className="unlocks">
          {nextUnlocks.map(([lvl, items]) => (
            <li key={lvl}><Lock size={14} aria-hidden /> {t('company.unlockAt', { level: lvl })}: {items.map((k) => t(`unlockItem.${k}` as 'unlockItem.vehicle.medium')).join(', ')}</li>
          ))}
        </ul>
      )}
      <ChapterSection ch="ch1" />
      <ChapterSection ch="ch2" />
      <FreePlaySection />
      {(() => {
        const houses = s.buildings.filter((b) => b.kind === 'house');
        const sites = s.buildings.filter((b) => b.kind === 'site');
        if (!houses.length && !sites.length) return null;
        return (
          <>
            <h3 className="section-title">{t('city.title')}</h3>
            <dl className="facts">
              <div><dt>{t('city.population')}</dt><dd>{game.sim.population()}</dd></div>
              <div><dt>{t('city.houses')}</dt><dd>{houses.length}</dd></div>
              <div><dt>{t('city.served')}</dt><dd>{houses.filter((b) => b.served).length}/{houses.length}</dd></div>
              <div><dt>{t('bkind.site')}</dt><dd>{sites.length}</dd></div>
            </dl>
            <p className="small muted">{t('city.taxNote', { t: CITY.taxPerResidentPerDay })}</p>
            <h3 className="section-title">{t('district.title')}</h3>
            <p className="muted small">{t('district.intro')}</p>
            <DistrictCard id="west" />
            {s.bridge === 'done' && <DistrictCard id="east" />}
          </>
        );
      })()}
      <h3 className="section-title">{t('growth.title')}</h3>
      <p className="muted small">{t('growth.intro')}</p>
      <ul className="goals growth-list">
        {s.buildings.filter((b) => b.growth).map((b) => {
          const g = growthProgress(b)!;
          return (
            <li key={b.id} className={g.done ? 'done' : ''}>
              {g.done ? <Check size={16} aria-label={t('growth.done')} /> : <Target size={16} aria-hidden />}
              <span className="goal-main">
                <button className="link-btn" onClick={() => game.selectAndFocus({ type: 'building', id: b.id })}>{tm(b.name)}</button>
                <span className="small muted">{g.done ? t(`growth.${g.id}.reward` as 'growth.market.reward') : t(`growth.${g.id}.goal` as 'growth.market.goal', { target: g.target })}</span>
                {!g.done && <Bar value={g.delivered} max={g.target} label={tm(b.name)} />}
              </span>
              <span className="goal-state">{g.done ? t('growth.done') : t('growth.progress', { cur: g.delivered, target: g.target })}</span>
            </li>
          );
        })}
      </ul>
      <h3 className="section-title">{t('company.goals')}</h3>
      <ul className="goals">
        {GOALS.map((g) => {
          const done = s.goals[g.id];
          const pr = goalProgress(game.sim, g);
          return (
            <li key={g.id} className={done ? 'done' : ''}>
              {done ? <Check size={16} aria-label={t('company.done')} /> : <Target size={16} aria-hidden />}
              <span className="goal-main">
                <span>{tm({ k: `goal.${g.id}` })}</span>
                <span className="small muted">{tm({ k: `goal.${g.id}.hint` })}</span>
                {!done && pr.target > 1 && <Bar value={pr.cur} max={pr.target} label={tm({ k: `goal.${g.id}` })} />}
              </span>
              <span className="goal-state">{done ? t('company.done') : `${money(g.reward)} · ${g.xp} XP`}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Finance() {
  const game = useGame();
  const s = game.sim.state;
  const cats = Array.from(new Set([...Object.keys(s.today.byCategory), ...Object.keys(s.yesterday.byCategory)]));
  const util = s.today.totalVehicleTime > 0 ? s.today.busyVehicleTime / s.today.totalVehicleTime : null;
  return (
    <>
      <div className="kpis">
        <div><span>{t('finance.value')}</span><b>{money(game.sim.companyValue())}</b></div>
        <div><span>{t('finance.completed')}</span><b>{s.completedContracts}</b></div>
        <div><span>{t('finance.utilization')}</span><b>{util === null ? '—' : pct(util)}</b></div>
        <div><span>{t('finance.streak')}</span><b>{s.progress.profitStreak}</b></div>
      </div>
      <BankSection />
      <OfflineInfo />
      <h3 className="section-title">{t('finance.ledger')}</h3>
      <table className="ledger">
        <thead><tr><th>{t('finance.item')}</th><th>{t('finance.today')}</th><th>{t('finance.yesterday')}</th></tr></thead>
        <tbody>
          {cats.length === 0 && <tr><td colSpan={3} className="muted">{t('finance.none')}</td></tr>}
          {cats.map((k) => {
            const a = s.today.byCategory[k as keyof typeof s.today.byCategory] ?? 0;
            const b = s.yesterday.byCategory[k as keyof typeof s.yesterday.byCategory] ?? 0;
            return (
              <tr key={k}>
                <td>{tm({ k: `ledger.${k}` })}</td>
                <td className={a >= 0 ? 'pos' : 'neg'}>{a ? signed(a) : '—'}</td>
                <td className={b >= 0 ? 'pos' : 'neg'}>{b ? signed(b) : '—'}</td>
              </tr>
            );
          })}
          <tr className="total"><td>{t('finance.net')}</td><td>{signed(s.today.income - s.today.expense)}</td><td>{signed(s.yesterday.income - s.yesterday.expense)}</td></tr>
        </tbody>
      </table>
      <p className="muted small">{t('finance.note')}</p>
      <h3 className="section-title">{t('finance.vehicles')}</h3>
      <table className="ledger">
        <thead><tr><th>{t('contracts.vehicle')}</th><th>{t('contracts.revenue')}</th><th>{t('contracts.cost')}</th></tr></thead>
        <tbody>
          {s.vehicles.map((v) => (
            <tr key={v.id}><td>{tm({ k: `vehicle.${v.type}.n`, p: { n: v.num } })}</td><td className="pos">{money(v.income)}</td><td className="neg">{money(v.expense)}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function hex(n: number) {
  return `#${n.toString(16).padStart(6, '0')}`;
}

function Look() {
  const game = useGame();
  const a = game.settings.appearance;
  const eff = game.appearance();
  const has = (e: string | null) => e === null || game.services.entitlements.has(e as never);
  const set = (patch: Partial<Appearance>) => void game.updateSettings({ appearance: { ...a, ...patch } });
  const lockedNote = (req: string | null) => (has(req) ? null : <span className="lock-note"><Lock size={12} aria-hidden /> {t(`pack.${req}` as 'pack.founder')}</span>);
  return (
    <>
      <p className="muted small">{t('look.intro')}</p>
      <h3 className="section-title">{t('look.livery')}</h3>
      <div className="swatch-grid">
        {LIVERIES.map((l) => {
          const ok = has(l.requires);
          const sel = eff.livery === l.id;
          return (
            <button key={l.id} className={`swatch ${sel ? 'selected' : ''} ${ok ? '' : 'locked'}`} disabled={!ok} onClick={() => set({ livery: l.id })} aria-pressed={sel}>
              <span className="sw-truck" aria-hidden>
                <span style={{ background: hex(l.body) }} />
                <span style={{ background: hex(l.accent) }} />
                <span style={{ background: hex(l.cab) }} />
              </span>
              <span className="sw-name">{t(`livery.${l.id}` as 'livery.standard')}</span>
              {lockedNote(l.requires)}
            </button>
          );
        })}
      </div>
      <h3 className="section-title">{t('look.facade')}</h3>
      <div className="swatch-grid">
        {FACADES.map((f) => {
          const ok = has(f.requires);
          const sel = eff.facade === f.id;
          return (
            <button key={f.id} className={`swatch ${sel ? 'selected' : ''} ${ok ? '' : 'locked'}`} disabled={!ok} onClick={() => set({ facade: f.id })} aria-pressed={sel}>
              <span className="sw-truck" aria-hidden>
                <span style={{ background: hex(f.wall) }} />
                <span style={{ background: hex(f.sign) }} />
                <span style={{ background: hex(f.roof) }} />
              </span>
              <span className="sw-name">{t(`facade.${f.id}` as 'facade.standard')}</span>
              {lockedNote(f.requires)}
            </button>
          );
        })}
      </div>
      <h3 className="section-title">{t('look.logo')}</h3>
      <div className="swatch-grid logos">
        {LOGOS.map((l) => {
          const ok = has(l.requires);
          const sel = eff.logo === l.id;
          return (
            <button key={l.id} className={`swatch ${sel ? 'selected' : ''} ${ok ? '' : 'locked'}`} disabled={!ok} onClick={() => set({ logo: l.id })} aria-pressed={sel} aria-label={t(`logo.${l.id}` as 'logo.box')}>
              <LogoIcon shape={l.shape} size={40} />
              <span className="sw-name">{t(`logo.${l.id}` as 'logo.box')}</span>
              {lockedNote(l.requires)}
            </button>
          );
        })}
      </div>
      {game.services.entitlements.has('founder') && (
        <Toggle label={t('look.badge')} checked={a.showFounderBadge} onChange={(v) => set({ showFounderBadge: v })} />
      )}
      {game.commerceEnabled && <button className="btn ghost full" onClick={() => game.setOverlay('store')}><ShoppingBag size={16} /> {t('look.toStore')}</button>}
    </>
  );
}

/** Bölüm görev listesi: tamamlananlar, sıradaki, ödüller ve "Göster". Bölüm 2 köprü açılana kadar kilitli görünür. */
function ChapterSection({ ch }: { ch: ChapterId }) {
  const game = useGame();
  const s = game.sim.state;
  const list = ch === 'ch1' ? CHAPTER1 : CHAPTER2;
  const st = ch === 'ch1' ? s.chapter : s.chapter2;
  if (ch === 'ch2' && !chapter2Open(game.sim)) {
    return (
      <>
        <h3 className="section-title">{t('ch2.title')}</h3>
        <p className="small muted"><Lock size={14} aria-hidden /> {t('ch2.locked')}</p>
      </>
    );
  }
  return (
    <>
      <h3 className="section-title">{t(`${ch}.title` as 'ch1.title')}{st.completed && <span className="badge ok"> {t('growth.done')}</span>}</h3>
      {ch === 'ch2' && <p className="small muted">{t('ch2.rewardNote', { amount: CHAPTER2_REWARD.money.toLocaleString('tr') })}</p>}
      <ol className="ch-list">
        {list.map((task, i) => {
          const done = st.claimed.includes(task.id);
          const cur = currentTask(game.sim)?.id === task.id;
          const pr = taskProgress(game.sim, task.id);
          return (
            <li key={task.id} className={`ch-item ${done ? 'done' : ''} ${cur ? 'cur' : ''}`}>
              <span className="ch-num">{done ? <Check size={14} aria-label={t('growth.done')} /> : i + 1}</span>
              <span style={{ minWidth: 0 }}>
                <span className="strong small">{t(`${ch}.${task.id}.title` as 'ch1.road.title')}</span>
                <span className={`ch-state ${done ? 'done' : cur ? 'cur' : 'next'}`}>{done ? <><Check size={12} aria-hidden /> {t('task.done')}</> : cur ? t('task.current') : t('task.next')}</span>
                <span className="ch-desc" style={{ display: 'block' }}>{t('ch1.reward', { amount: task.reward.money.toLocaleString('tr') })}</span>
                {!done && <span className="ch-desc" style={{ display: 'block' }}>{t(`${ch}.${task.id}.desc` as 'ch1.road.desc')}</span>}
                {!done && cur && pr.target > 1 && (
                  <span className="obj-prog"><Bar value={pr.cur} max={pr.target} label={t(`${ch}.${task.id}.title` as 'ch1.road.title')} /><span className="obj-num">{Math.floor(pr.cur)}/{pr.target}</span></span>
                )}
              </span>
              {!done && <button className="btn small" onClick={() => game.chapterFocus(task)}>{t('ch1.show')}</button>}
            </li>
          );
        })}
      </ol>
    </>
  );
}
