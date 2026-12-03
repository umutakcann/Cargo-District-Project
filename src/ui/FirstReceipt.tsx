import { BUILDS } from '../config/city';
import { money, signed, t, tm, type TKey } from '../i18n';
import { parcelInfo } from '../sim/city';
import { contractReceipt } from '../sim/receipt';
import { useGame } from './context';
import { Dialog } from './components';

/**
 * 3.24 ilk teslimat makbuzu (UI-26). Tutarlar sözleşmenin KAYITLI sonuçlarından gelir (contractReceipt): brüt ödeme,
 * erken teslim primi, yol masrafı ve net katkı ayrı. Günlük sabit gider burada düşülmez (gün sonu özetinde bir kez).
 * Ardından sıradaki yatırım: üç gerçek seçenek, gerçek fiyat ve yetip yetmediği. Seçim yalnızca aracı açar, para harcamaz.
 */
export function FirstReceipt({ contractId }: { contractId: string }) {
  const game = useGame();
  const sim = game.sim;
  const c = sim.contract(contractId);
  if (!c) return null;
  const r = contractReceipt(c);
  const src = sim.building(c.sourceId), dst = sim.building(c.destId);
  const cash = sim.state.cash;
  const house = BUILDS.house.cost;
  const land = sim.map.parcels.map((p) => parcelInfo(sim, p.id)).filter((i) => !i.owned && (i.can.ok || i.can.reason?.k === 'r.noMoney'))
    .sort((a, b) => a.price - b.price)[0];
  const opt = (kind: 'house' | 'land' | 'contracts', title: TKey, body: string, price: number | null) => {
    const short = price !== null && price > cash;
    return (
      <li className={`invest ${short ? 'short' : ''}`}>
        <div>
          <strong>{t(title)}</strong>
          <span className="small muted">{body}</span>
          {price !== null && <span className={`small ${short ? 'neg' : 'pos'}`}>{short ? t('receipt324.short', { amount: money(price - cash) }) : t('receipt324.afford')}</span>}
        </div>
        <button className="btn small primary" data-test={`invest-${kind}`} onClick={() => game.investChoice(kind)}>{t('receipt324.go')}</button>
      </li>
    );
  };
  return (
    <Dialog title={t('receipt324.title')} onClose={() => game.closeModal()} className="first-receipt">
      <p className="small" data-test="receipt-route">
        {c.quantity} × {t(`product.${c.product}` as TKey)} · {src ? tm(src.name) : '—'} → {dst ? tm(dst.name) : '—'}
      </p>
      <dl className="facts compact" data-test="first-receipt">
        <div><dt>{t('intro318.payment')}</dt><dd className="pos">{money(r.payment)}</dd></div>
        {r.bonus > 0 && <div><dt>{t('intro318.bonus')}</dt><dd className="pos">{money(r.bonus)}</dd></div>}
        <div><dt>{t('receipt324.cost')}</dt><dd className="neg">−{money(r.cost)}</dd></div>
        <div className="total"><dt>{t('receipt324.net')}</dt><dd className={r.net >= 0 ? 'pos' : 'neg'} data-test="receipt-net">{signed(r.net)}</dd></div>
      </dl>
      <p className="small muted">{t('receipt324.daily')}</p>
      <h3 className="invest-title">{t('receipt324.next', { cash: money(cash) })}</h3>
      <ul className="invest-list">
        {opt('house', 'receipt324.house', t('receipt324.houseBody', { n: BUILDS.house.materials }), house)}
        {land && opt('land', 'receipt324.land', t('receipt324.landBody'), land.price)}
        {opt('contracts', 'receipt324.more', t('receipt324.moreBody'), null)}
      </ul>
    </Dialog>
  );
}
