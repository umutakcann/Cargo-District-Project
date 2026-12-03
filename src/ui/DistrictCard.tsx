import { Compass, FerrisWheel as Ferris, Recycle, Sprout, UtensilsCrossed } from './icons';
import { FRESH, IDENTITY, PACKAGING } from '../config/city';
import { money, t } from '../i18n';
import { districtActive, districtHouses, identityInputs } from '../sim/identity';
import type { Building, DistrictId, IdentityId } from '../sim/types';
import { useGame } from './context';
import { Bar } from './components';
import { PlaytestMarker } from './PlaytestMarker';

const ICON: Record<IdentityId, typeof UtensilsCrossed> = { gastro: UtensilsCrossed, tour: Ferris };
const COLOR: Record<IdentityId, string> = { gastro: '#e8a33c', tour: '#3cb8c8' };

/**
 * v1.8 Mahalle kimliği kartı: iki uzmanlık puanı, dayandığı teslimat verisi, oluşma süreci ve etkiler.
 * Yönlendirme önerileri gerçek eksiklerden türetilir (hangi teslimat artarsa hangi puan yükselir).
 */
export function DistrictCard({ id, compact = false }: { id: DistrictId; compact?: boolean }) {
  const game = useGame();
  const sim = game.sim;
  const houses = districtHouses(sim, id).length;
  const x = identityInputs(sim, id);
  const st = x.st;
  const name = t(`district.${id}` as 'district.west');
  if (!districtActive(sim, id)) {
    return (
      <div className="district-card muted" data-test={`district-${id}`}>
        <div className="dc-head"><Compass size={15} aria-hidden /> <b>{name}</b></div>
        <p className="small">{t('district.needHouses', { n: IDENTITY.minHouses, have: houses })}</p>
      </div>
    );
  }
  const cur = st.identity;
  const pending = st.pending;
  const row = (k: IdentityId, score: number, detail: string) => {
    const Icon = ICON[k];
    return (
      <div className={`dc-row ${cur === k ? 'on' : ''}`} key={k}>
        <span className="dc-name"><Icon size={14} aria-hidden /> {t(`identity.${k}` as 'identity.gastro')}</span>
        <Bar value={score} max={100} color={COLOR[k]} label={t(`identity.${k}` as 'identity.gastro')} />
        <span className="stock-num">{score}</span>
        {!compact && <span className="dc-detail small muted">{detail}</span>}
      </div>
    );
  };
  return (
    <div className={`district-card ${cur ?? ''}`} data-test={`district-${id}`}>
      <div className="dc-head">
        <Compass size={15} aria-hidden /> <b>{name}</b>
        <span className={`dc-badge ${cur ?? 'none'}`} data-test="district-identity"><PlaytestMarker event="districtViewed">{cur ? t(`identity.${cur}` as 'identity.gastro') : t('identity.none')}</PlaytestMarker></span>
      </div>
      {row('gastro', st.gastro, t('district.gastroData', { n: Math.round(st.fresh), need: Math.round(x.freshNeed), m: x.markets }))}
      {row('tour', st.tour, t('district.tourData', { p: x.parks, n: Math.round(st.fun), need: Math.round(x.funNeed), f: x.funs }))}
      {pending !== null && pending !== cur && (
        <div className="dc-pending small">
          <Sprout size={13} aria-hidden /> {pending ? t('district.forming', { id: t(`identity.${pending}` as 'identity.gastro') }) : t('district.fading', { id: cur ? t(`identity.${cur}` as 'identity.gastro') : '' })}
          <Bar value={st.hold} max={IDENTITY.holdSec} label={t('district.formingLabel')} />
        </div>
      )}
      {!compact && (
        <>
          <p className="small">{cur ? t(`identity.${cur}.effect` as 'identity.gastro.effect') : t('identity.none.effect', { at: IDENTITY.formAt, lead: IDENTITY.lead })}</p>
          <ul className="dc-hints small">
            {x.markets === 0 && <li>{t('district.hintMarket')}</li>}
            {x.markets > 0 && st.gastro < IDENTITY.formAt && <li>{t('district.hintFresh', { product: t(`product.${FRESH.product}` as 'product.raw_food') })}</li>}
            {!cur && st.gastro >= IDENTITY.formAt && st.tour >= IDENTITY.formAt && Math.abs(st.gastro - st.tour) < IDENTITY.lead && <li>{t('district.hintBoth', { lead: IDENTITY.lead })}</li>}
            {x.parks === 0 && <li>{t('district.hintPark')}</li>}
            {x.funs === 0 ? <li>{t('district.hintFun')}</li> : st.tour < IDENTITY.formAt && <li>{t('district.hintFunSupply')}</li>}
          </ul>
          {!st.rewarded.length && <p className="small muted">{t('district.firstReward', { amount: money(IDENTITY.firstReward) })}</p>}
        </>
      )}
    </div>
  );
}

/** Ambalaj birikimi satırı (market / eğlence merkezi kartı) */
export function PackagingRow({ b }: { b: Building }) {
  const game = useGame();
  const n = Math.floor(b.packaging ?? 0);
  const line = game.sim.state.lines.find((l) => l.destId === b.id);
  const over = n >= PACKAGING.nuisanceAt;
  return (
    <>
      <div className="stock-row" data-test="packaging-row">
        <span className="stock-name"><Recycle size={14} aria-hidden /> {t('pack.name')}</span>
        <Bar value={n} max={PACKAGING.max} color={over ? '#ff8a78' : '#9aa3a8'} label={t('pack.name')} />
        <span className="stock-num">{n}/{PACKAGING.max}</span>
      </div>
      {over && (
        <div className="issue" role="status">
          <span className="issue-text"><b>{t('pack.over')}</b>{t('pack.overText', { sat: -PACKAGING.nuisanceSat, price: money(PACKAGING.price) })}</span>
          {line && !line.backhaul && <button className="btn small" onClick={() => game.setLineBackhaul(line.id, true)} data-test="pack-enable">{t('pack.enable', { n: line.num })}</button>}
          {!line && <button className="btn small" onClick={() => game.startLineTool({ destId: b.id })}>{t('issue.makeLine')}</button>}
        </div>
      )}
    </>
  );
}
