import { useState } from 'react';
import { Check, Clock, Flame, Play, RotateCcw, Route, Star, Upload } from './icons';
import { money, num, t } from '../i18n';
import { DAILY, dailyHoursLeft } from '../game/dailyRoute';
import { useGame } from './context';
import { Bar, Dialog } from './components';

/** 3.12 Günün Rotası — ana menü düğmesi (bugünkü en iyi ve gün serisi alt satırda). */
export function DailyMenuButton() {
  const game = useGame();
  const info = game.dailyInfo();
  return (
    <button className="mm-btn daily" onClick={() => void game.startDaily()} data-test="menu-daily">
      <Route size={22} aria-hidden />
      <span className="btn-stack">
        {t('daily.title')}
        <small>{info.best != null ? t('daily.menuBest', { score: num(info.best) }) : t('daily.menuNew')}{info.streak > 0 ? ` · ${t('daily.streak', { n: info.streak })}` : ''}</small>
      </span>
    </button>
  );
}

/** Oyun içi üst çip: kalan süre, canlı puan. Dokununca teklifler açılır (asıl iş). */
export function DailyChip() {
  const game = useGame();
  const d = game.ui.daily;
  const live = game.dailyLive();
  if (!d || !live) return null;
  const h = dailyHoursLeft(game.sim, d);
  return (
    <button className="objective chapter daily" onClick={() => game.setPanel('contracts')} data-test="daily-chip">
      <Route size={18} aria-hidden />
      <span className="obj-text">
        <span className="obj-kicker"><Clock size={12} aria-hidden /> {t('daily.left', { h: Math.ceil(h) })}</span>
        <span className="obj-title" data-test="daily-score">{t('daily.score', { score: num(live.score) })} · {t('daily.deliveries', { n: live.deliveries })}</span>
        <Bar value={24 - h} max={24} label={t('daily.title')} />
      </span>
    </button>
  );
}

export function DailyIntro() {
  const game = useGame();
  const info = game.dailyInfo();
  return (
    <Dialog title={<><Route size={20} aria-hidden /> {t('daily.title')}</>} actions={<>
      <button className="btn" onClick={() => void game.toMainMenu()}>{t('daily.back')}</button>
      <button className="btn primary" onClick={() => game.beginDaily()} data-test="daily-begin"><Play size={16} aria-hidden /> {t('daily.begin')}</button>
    </>}>
      <p>{t('daily.introBody')}</p>
      <ul className="daily-rules">
        <li>{t('daily.ruleProfit')}</li>
        <li>{t('daily.ruleDelivery', { bonus: money(DAILY.deliveryBonus) })}</li>
        <li>{t('daily.ruleFail', { pen: money(DAILY.failPenalty) })}</li>
      </ul>
      <p className="small muted">{t('daily.sameCity', { key: info.key })}{info.best != null ? ` · ${t('daily.menuBest', { score: num(info.best) })}` : ''}</p>
      <p className="small muted">{t('daily.noSave')}</p>
      <RestLine />
    </Dialog>
  );
}

export function DailyResult({ result, best, record, streak }: { result: { profit: number; deliveries: number; failed: number; score: number }; best: number; record: boolean; streak: number }) {
  const game = useGame();
  return (
    <Dialog title={<><Route size={20} aria-hidden /> {t('daily.doneTitle')}</>} actions={<>
      <button className="btn" onClick={() => void game.toMainMenu()} data-test="daily-menu">{t('daily.back')}</button>
      <button className="btn primary" onClick={() => void game.startDaily()} data-test="daily-retry"><RotateCcw size={16} aria-hidden /> {t('daily.retry')}</button>
    </>}>
      <p className="reward-line" data-test="daily-final">{num(result.score)}</p>
      {record && <p className="daily-record"><Star size={16} aria-hidden /> {t('daily.record')}</p>}
      <table className="daily-table">
        <tbody>
          <tr><td>{t('daily.rowProfit')}</td><td>{money(result.profit)}</td></tr>
          <tr><td>{t('daily.rowDeliveries', { n: result.deliveries })}</td><td>+{num(result.deliveries * DAILY.deliveryBonus)}</td></tr>
          <tr><td>{t('daily.rowFailed', { n: result.failed })}</td><td>−{num(result.failed * DAILY.failPenalty)}</td></tr>
        </tbody>
      </table>
      <p>{t('daily.best', { score: num(best) })}{streak > 0 && <> · <Flame size={14} aria-hidden /> {t('daily.streak', { n: streak })}</>}</p>
      <RestLine />
      <ShareResult />
      <p className="small muted">{t('daily.tomorrow')}</p>
    </Dialog>
  );
}

/** SOS-1 (3.36.0): sonucu açık etmeyen emoji özeti paylaş. Paylaşım yoksa panoya kopyalar; o da olmazsa metni seçilebilir gösterir. */
function ShareResult() {
  const game = useGame();
  const [st, setSt] = useState<{ how: 'shared' | 'copied' | 'cancel' | 'failed'; text: string } | null>(null);
  return (
    <div className="daily-share">
      <button className="btn" onClick={() => void game.shareDaily().then(setSt)} data-test="daily-share">
        {st?.how === 'copied' || st?.how === 'shared' ? <Check size={16} aria-hidden /> : <Upload size={16} aria-hidden />} {t('share.button')}
      </button>
      {st && st.how !== 'cancel' && <p className="small" role="status" data-test="daily-share-note">{t(st.how === 'shared' ? 'share.shared' : st.how === 'copied' ? 'share.copied' : 'share.failed')}</p>}
      {st?.how === 'failed' && <textarea className="share-text" readOnly value={st.text} rows={5} onFocus={(e) => e.currentTarget.select()} data-test="daily-share-text" />}
    </div>
  );
}

/** CANLI-1 (3.37.0): haftalık mola hakkı durumu. */
function RestLine() {
  const game = useGame();
  const info = game.dailyInfo();
  return (
    <p className="small daily-rest" data-test="daily-rest">
      <Flame size={14} aria-hidden /> {t('daily.rest', { state: t(info.restUsedThisWeek ? 'daily.restUsed' : 'daily.restFree') })} · {t('daily.restRule')}
    </p>
  );
}
