import { ArrowBigUpDash, Check, CircleX, Clock, Coins, Package, Users, X } from './icons';
import { HOUSING } from '../config/city';
import { duration, money, t, tm } from '../i18n';
import { cancelInfo, demolishPreview } from '../sim/city';
import { LEVEL_NEEDS, hasService } from '../sim/services';
import { upgradeStatus } from '../sim/upgrade';
import { housePreview } from '../render/preview';
import { familyAt } from '../render/families';
import { hashStr } from '../render/cityModels';
import { useGame } from './context';
import { Dialog } from './components';
import { Bulldozer } from './ActionMenu';

/**
 * v2.0 yıkım/iptal önizlemesi: kaybolacak içerik (sakin, raf stoğu), kaldırılacak hatlar, hizmet kaybedecek konutlar,
 * iade. Engel varsa (aktif teslimat, araç, depo stoğu, süren yükseltme) nedeni yazılır ve onay düğmesi pasiftir.
 * Onay anında koşullar simülasyonda yeniden denetlenir.
 */
export function DemolishDialog({ id }: { id: string }) {
  const game = useGame();
  const sim = game.sim;
  const b = sim.building(id);
  if (!b) return null;
  const site = b.kind === 'site';
  const close = () => game.closeModal();
  if (site) {
    const c = cancelInfo(sim, b);
    return (
      <Dialog title={t('demolish.siteTitle', { name: tm(b.name) })} onClose={close} actions={<>
        <button className="btn" onClick={close}>{t('common.cancel')}</button>
        <button className="btn danger" disabled={!c.ok} onClick={() => game.confirmDemolish(id)} data-test="confirm-demolish"><Bulldozer size={18} /> {t('demolish.confirmSite')}</button>
      </>}>
        <ul className="dlg-list">
          <li><Coins size={16} aria-hidden /> {t('demolish.refund', { amount: c.refund.toLocaleString('tr') })}</li>
          {c.returned > 0 && <li><Package size={16} aria-hidden /> {t('demolish.siteMaterials', { n: c.returned })}</li>}
        </ul>
        {!c.ok && c.reason && <p className="reason"><CircleX size={14} aria-hidden /> {t('demolish.blocked')}: {tm(c.reason)}</p>}
      </Dialog>
    );
  }
  const p = demolishPreview(sim, b);
  const lost = p.residents > 0 || p.stock.length > 0 || p.lines.length > 0 || p.coverage > 0;
  return (
    <Dialog title={t('demolish.title', { name: tm(b.name) })} onClose={close} actions={<>
      <button className="btn" onClick={close}>{t('common.cancel')}</button>
      <button className="btn danger" disabled={!p.ok} onClick={() => game.confirmDemolish(id)} data-test="confirm-demolish"><Bulldozer size={18} /> {t('demolish.confirm')}</button>
    </>}>
      <ul className="dlg-list" data-test="demolish-preview">
        <li><Coins size={16} aria-hidden /> {t('demolish.refund', { amount: p.refund.toLocaleString('tr') })}</li>
        {p.residents > 0 && <li className="neg"><Users size={16} aria-hidden /> {t('demolish.residents', { n: p.residents })}</li>}
        {p.stock.map((s) => <li key={s.product} className="neg"><Package size={16} aria-hidden /> {t('demolish.stock', { n: s.qty, p: t(`product.${s.product}` as 'product.goods') })}</li>)}
        {p.lines.length > 0 && <li className="neg"><X size={16} aria-hidden /> {t('demolish.lines', { list: p.lines.map((n) => `#${n}`).join(', ') })}</li>}
        {p.coverage > 0 && <li className="neg"><X size={16} aria-hidden /> {t('demolish.coverage', { n: p.coverage })}</li>}
        {!lost && <li><Check size={16} aria-hidden /> {t('demolish.nothing')}</li>}
      </ul>
      {!p.ok && p.reason && <p className="reason" data-test="demolish-blocked"><CircleX size={14} aria-hidden /> {t('demolish.blocked')}: {tm(p.reason)}</p>}
    </Dialog>
  );
}

/**
 * v2.0 konut yükseltme önizlemesi: şimdiki ve sonraki görünüm (oyun modeliyle çizilir), kazanımlar, giderler,
 * malzeme ihtiyacı, inşaat sırasında nüfus/hizmet etkisi. Para yalnızca onayda bir kez kesilir.
 */
export function UpgradeDialog({ id }: { id: string }) {
  const game = useGame();
  const sim = game.sim;
  const h = sim.building(id);
  if (!h || h.kind !== 'house') return null;
  const st = upgradeStatus(sim, h);
  const close = () => game.closeModal();
  const lv = h.level ?? 1;
  const to = st.to ?? lv;
  const look = game.renderer?.lookOf(h) === 'med' ? 'med' : familyAt(sim.map, h.x, h.y);
  const seed = hashStr(h.id);
  const now = housePreview(look, lv, seed);
  const next = housePreview(look, to, seed);
  const needs = st.to ? LEVEL_NEEDS[st.to] : [];
  return (
    <Dialog wide title={t('upgradeDlg.title', { name: tm(h.name), from: t(`house.level${lv}` as 'house.level1'), to: t(`house.level${to}` as 'house.level1') })} onClose={close} actions={<>
      <button className="btn" onClick={close}>{t('common.cancel')}</button>
      <button className="btn primary" disabled={!st.ok} onClick={() => game.confirmUpgrade(id)} data-test="confirm-upgrade"><ArrowBigUpDash size={18} aria-hidden /> {t('upgradeDlg.confirm')} · {money(st.cost)}</button>
    </>} className="upgrade-dlg">
      <div className="up-compare">
        <figure>{now && <img src={now} alt="" />}<figcaption>{t('upgradeDlg.now')} · {t(`house.level${lv}` as 'house.level1')}</figcaption></figure>
        <span className="up-arrow" aria-hidden>→</span>
        <figure className="next">{next && <img src={next} alt="" />}<figcaption>{t('upgradeDlg.next')} · {t(`house.level${to}` as 'house.level1')}</figcaption></figure>
      </div>
      <div className="up-cols">
        <section>
          <h3>{t('upgradeDlg.gains')}</h3>
          <ul className="dlg-list">
            <li className="pos"><Users size={16} aria-hidden /> {t('upgradeDlg.cap', { a: HOUSING.capacity[lv], b: HOUSING.capacity[to] })}</li>
            <li className="pos"><Coins size={16} aria-hidden /> {t('upgradeDlg.tax')}</li>
          </ul>
          <h3>{t('upgradeDlg.needs')}</h3>
          <ul className="dlg-list needs">
            {needs.map((k) => {
              const ok = hasService(h, k);
              return <li key={k} className={ok ? 'pos' : 'neg'}>{ok ? <Check size={16} aria-label={t('common.ok')} /> : <X size={16} aria-label="—" />} {t(`svc.${k}` as 'svc.park')}</li>;
            })}
          </ul>
        </section>
        <section>
          <h3>{t('upgradeDlg.costs')}</h3>
          <ul className="dlg-list">
            <li><Coins size={16} aria-hidden /> {t('upgradeDlg.money', { amount: st.cost.toLocaleString('tr') })}</li>
            <li><Package size={16} aria-hidden /> {t('upgradeDlg.materials', { n: st.materials })}</li>
            <li><Clock size={16} aria-hidden /> {t('upgradeDlg.time', { t: duration(st.workSec) })}</li>
          </ul>
          <h3>{t('upgradeDlg.during')}</h3>
          <ul className="dlg-list small">
            <li>{t('upgradeDlg.during1')}</li>
            <li>{t('upgradeDlg.during2', { n: HOUSING.upgradeSatPenalty })}</li>
            <li>{t('upgradeDlg.during3')}</li>
            {look === 'med' && <li>{t('upgradeDlg.lookKept')}</li>}
          </ul>
        </section>
      </div>
      {!st.ok && st.reason && <p className="reason" data-test="upgrade-blocked"><CircleX size={14} aria-hidden /> {tm(st.reason)}</p>}
    </Dialog>
  );
}
