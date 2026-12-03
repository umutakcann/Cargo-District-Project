import { Banknote, Check, Clock, Flame, Gift, Landmark, ListChecks, Moon } from './icons';
import { LOAN, OFFLINE } from '../config/balance';
import { money, num, t, tm } from '../i18n';
import { loanDebt, loanLimit, loanOptions } from '../sim/loan';
import { offlineRatePerHour, workingLines } from '../sim/offline';
import { currentStreak, orderProgress, streakBonus } from '../sim/orders';
import { useGame } from './context';
import { Bar, Dialog } from './components';

/** 3.6 · Günlük sipariş panosu (Sözleşmeler › Açık sekmesinin üstünde) */
export function DailyOrders() {
  const game = useGame();
  const sim = game.sim;
  const o = sim.state.orders;
  if (!o.list.length) return null;
  const streak = currentStreak(sim);
  const allDone = o.list.every((x) => x.claimed);
  const nextStreak = o.lastFullDate && o.date && o.lastFullDate !== o.date && streak > 0 ? streak + 1 : Math.max(1, streak);
  return (
    <section className="daily-orders" data-test="daily-orders" aria-labelledby="daily-orders-title">
      <div className="do-head">
        <h3 id="daily-orders-title" className="section-title"><ListChecks size={16} aria-hidden /> {t('orders.title')}</h3>
        <span className="do-streak" data-test="orders-streak"><Flame size={14} aria-hidden /> {t('orders.streak', { n: streak })}</span>
      </div>
      <ul className="do-list">
        {o.list.map((x) => {
          const p = orderProgress(sim, x);
          const unit = x.kind === 'sales' ? money(p.cur) + ' / ' + money(p.target) : `${num(p.cur)} / ${num(p.target)}`;
          return (
            <li key={x.id} className={`do-item ${x.claimed ? 'claimed' : p.done ? 'ready' : ''}`} data-test={`order-${x.kind}`}>
              <div className="do-text">
                <span className="strong">{t(`orders.kind.${x.kind}` as 'orders.kind.deliver', { n: x.kind === 'sales' ? money(x.target) : x.target })}</span>
                <Bar value={p.cur} max={p.target} label={t('orders.progress')} />
                <span className="small muted">{unit} · {t('orders.reward', { amount: money(x.money), xp: x.xp })}</span>
              </div>
              {x.claimed ? (
                <span className="badge ok"><Check size={12} aria-hidden /> {t('orders.claimed')}</span>
              ) : (
                <button className={`btn small ${p.done ? 'primary' : ''}`} disabled={!p.done} onClick={() => game.claimOrder(x.id)} data-test={`order-claim-${x.kind}`}
                  aria-label={p.done ? t('orders.claimAria', { amount: money(x.money) }) : t('orders.notDoneAria')}>
                  {p.done ? <><Gift size={14} aria-hidden /> {t('orders.claim')}</> : <><Clock size={14} aria-hidden /> {t('orders.inProgress')}</>}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="small muted">
        {allDone ? t('orders.allDone') : t('orders.bonusHint', { amount: money(streakBonus(nextStreak)), n: nextStreak })} {t('orders.resetHint')}
      </p>
    </section>
  );
}

/** 3.6 · Banka (Şirket › Finans sekmesinin başında) */
export function BankSection() {
  const game = useGame();
  const sim = game.sim;
  const l = sim.state.loan;
  const debt = loanDebt(sim);
  const opts = loanOptions(sim);
  return (
    <section className="bank" data-test="bank" aria-labelledby="bank-title">
      <h3 id="bank-title" className="section-title"><Landmark size={16} aria-hidden /> {t('loan.title')}</h3>
      {debt > 0 ? (
        <>
          <div className="kpis">
            <div><span>{t('loan.debt')}</span><b data-test="loan-debt">{money(debt)}</b></div>
            <div><span>{t('loan.installment')}</span><b>{money(Math.min(l.installment, debt))}</b></div>
          </div>
          <p className="small muted">{t('loan.debtNote', { p: money(l.principal), i: money(l.interest), d: Math.ceil(debt / Math.max(1, l.installment)) })}</p>
          <div className="btn-row">
            <button className="btn small" disabled={sim.state.cash < Math.min(l.installment, debt)} onClick={() => game.repayLoan(false)} data-test="loan-pay">{t('loan.payOne', { amount: money(Math.min(l.installment, debt)) })}</button>
            <button className="btn small primary" disabled={sim.state.cash < Math.ceil(l.principal)} onClick={() => game.repayLoan(true)} data-test="loan-payoff">{t('loan.payoff', { amount: money(Math.ceil(l.principal)) })}</button>
          </div>
          {sim.state.cash < Math.ceil(l.principal) && <p className="small muted">{t('loan.payoffNeed', { amount: money(Math.ceil(l.principal)) })}</p>}
        </>
      ) : (
        <>
          <p className="small">{t('loan.offer', { limit: money(loanLimit(sim)), fee: Math.round(LOAN.feeRatio * 100), d: LOAN.installmentDays })}</p>
          <div className="btn-row wrap">
            {opts.map((a) => (
              <button key={a} className="btn small" onClick={() => game.takeLoan(a)} data-test={`loan-take-${a}`}>
                <Banknote size={14} aria-hidden /> {t('loan.take', { amount: money(a), total: money(Math.round(a * (1 + LOAN.feeRatio))) })}
              </button>
            ))}
          </div>
        </>
      )}
      <p className="small muted">{t('loan.rescueNote', { fee: Math.round(LOAN.rescueFee * 100) })}</p>
    </section>
  );
}

/** 3.6 · Çevrimdışı gelir (Şirket › Finans): oran ve koşul açıkça */
export function OfflineInfo() {
  const game = useGame();
  const sim = game.sim;
  const rate = offlineRatePerHour(sim);
  const lines = workingLines(sim).length;
  return (
    <section className="offline-info" data-test="offline-info">
      <h3 className="section-title"><Moon size={16} aria-hidden /> {t('offline.title')}</h3>
      <p className="small">
        {rate > 0
          ? t('offline.rate', { amount: money(rate), max: money(rate * OFFLINE.capHours), h: OFFLINE.capHours, n: lines })
          : lines === 0 ? t('offline.needLine') : t('offline.needDay')}
      </p>
    </section>
  );
}

/** 3.6 · Dönüş penceresi: sen yokken hatların ne kazandırdı */
export function OfflineDialog() {
  const game = useGame();
  const o = game.sim.state.offline;
  const status = game.rewardedStatus('offline_double');
  const h = Math.floor(o.pendingHours), m = Math.round((o.pendingHours - h) * 60);
  return (
    <Dialog title={<><Moon size={20} aria-hidden /> {t('offline.dialogTitle')}</>} onClose={() => game.collectOffline()} actions={<>
      <button className="btn primary" onClick={() => game.collectOffline()} data-test="offline-collect">{t('offline.collect', { amount: money(o.pending) })}</button>
      {game.commerceEnabled && (
        <button className="btn" disabled={!status.ok} onClick={() => { game.closeModal(); void game.watchRewarded('offline_double'); }} data-test="offline-double">
          <Gift size={16} aria-hidden /> {t('offline.double', { amount: money(o.pending * OFFLINE.adMul) })}
        </button>
      )}
    </>}>
      <p className="reward-line" data-test="offline-amount">{money(o.pending)}</p>
      <p>{t('offline.body', { h, m, cap: OFFLINE.capHours })}</p>
      <p className="small muted">{t('offline.honest')}</p>
      {game.commerceEnabled && !status.ok && <p className="reason">{tm(status.reason)}</p>}
      {game.commerceEnabled && game.services.ads.kind === 'mock' && <p className="hint">{t('ad.mockNote')}</p>}
    </Dialog>
  );
}
