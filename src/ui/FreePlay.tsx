import { Check, Target } from './icons';
import { useGame } from './context';
import { t } from '../i18n';
import { Bar } from './components';
import { FREEPLAY, claimedTiers, freePlayOpen, nextTier, trackValue, type FreeTrack } from '../sim/freeplay';
import type { Game } from '../game/game';

/** Serbest oyun hedefinin ilgili aracı (yalnızca gezinme; ödül vermez). */
export function goFreeTrack(game: Game, id: FreeTrack) {
  if (id === 'population') { game.setMode('build'); game.setBuildTab('homes'); }
  else if (id === 'coverage') { game.setMode('build'); game.setBuildTab('services'); }
  else if (id === 'deliveries') game.setPanel('contracts');
  else if (id === 'efficiency') game.setPanel('fleet');
  else game.setPanel('company');
}

const fmt = (v: number, unit: 'n' | '%') => (unit === '%' ? `%${v}` : v.toLocaleString('tr'));

/** Şirket panelinde: beş hedef, kademe, ilerleme ve önceden yazılı ödül. Bölüm 2 bitmeden kilitli. */
export function FreePlaySection() {
  const game = useGame();
  const open = freePlayOpen(game.sim);
  return (
    <>
      <h3 className="section-title">{t('free.title')}</h3>
      {!open ? <p className="small muted">{t('free.locked')}</p> : <p className="small muted">{t('free.intro')}</p>}
      {open && (
        <ol className="ch-list" data-test="freeplay-list">
          {FREEPLAY.map((def) => {
            const nx = nextTier(game.sim, def.id);
            const v = trackValue(game.sim, def.id);
            const done = claimedTiers(game.sim, def.id);
            const title = t(`free.${def.id}.title` as 'free.population.title');
            return (
              <li key={def.id} className={`ch-item ${nx ? '' : 'done'}`} data-test={`free-${def.id}`}>
                <span className="ch-num">{nx ? `${done}/${def.tiers.length}` : <Check size={14} aria-label={t('growth.done')} />}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="strong small">{title}</span>
                  {nx && <span className="ch-desc"> · {t('free.tier', { n: nx.index + 1, total: def.tiers.length })} · {t('ch1.reward', { amount: nx.tier.reward.money.toLocaleString('tr') })}</span>}
                  <span className="ch-desc" style={{ display: 'block' }}>{t(`free.${def.id}.desc` as 'free.population.desc')}</span>
                  {nx && (
                    <span className="obj-prog">
                      <Bar value={Math.min(v.cur, nx.tier.target)} max={nx.tier.target} label={title} />
                      <span className="obj-num">{fmt(v.cur, def.unit)} / {fmt(nx.tier.target, def.unit)}</span>
                    </span>
                  )}
                  {nx && !v.eligible && <span className="ch-desc warn-text" style={{ display: 'block' }}>{t(`free.${def.id}.min` as 'free.coverage.min', { n: def.min ?? 0, cur: v.base })}</span>}
                </span>
                {nx && <button className="btn small" onClick={() => goFreeTrack(game, def.id)}>{t('free.go')}</button>}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

/** Üst hedef çipi (bölümler bittikten sonra): tamamlanmaya en yakın hedef. */
export function FreePlayChip() {
  const game = useGame();
  let best: { id: FreeTrack; ratio: number } | null = null;
  for (const def of FREEPLAY) {
    const nx = nextTier(game.sim, def.id);
    if (!nx) continue;
    const v = trackValue(game.sim, def.id);
    const ratio = v.eligible ? v.cur / nx.tier.target : 0;
    if (!best || ratio > best.ratio) best = { id: def.id, ratio };
  }
  if (!best) return null;
  const def = FREEPLAY.find((d) => d.id === best!.id)!;
  const nx = nextTier(game.sim, def.id)!;
  const v = trackValue(game.sim, def.id);
  const title = t(`free.${def.id}.title` as 'free.population.title');
  return (
    <div className="objective chapter free" role="group" aria-label={t('free.title')}>
      <button className="obj-main" onClick={() => game.setPanel('company')} data-test="freeplay-chip">
        <Target size={16} aria-hidden />
        <span className="obj-text">
          <span className="obj-kicker">{t('free.short')} · {t('ch1.reward', { amount: nx.tier.reward.money.toLocaleString('tr') })}</span>
          <span className="obj-title">{title} · {t('free.tier', { n: nx.index + 1, total: def.tiers.length })}</span>
          <span className="obj-prog"><Bar value={Math.min(v.cur, nx.tier.target)} max={nx.tier.target} label={title} /><span className="obj-num">{fmt(v.cur, def.unit)}/{fmt(nx.tier.target, def.unit)}</span></span>
        </span>
      </button>
      <button className="btn small primary obj-go" onClick={() => goFreeTrack(game, def.id)}>{t('free.go')}</button>
    </div>
  );
}
