// 3.10 isimli sakinler: yüz (SVG portre), tanışma/istek kartı, sözleşme kartındaki "kimin isteği" etiketi, hoş geldin çipi.
// Sims 4 dersleri: istek = başlık · (neden) · ödül · esprili tek cümle · nasıl; her bilgi bir yüze bağlı; kart açıkken zaman durur.
import { useEffect, useRef } from 'react';
import { money, t, tm } from '../i18n';
import { PRODUCTS } from '../config/balance';
import { RESIDENTS, homeOf, residentDef, residents, type ResidentDef } from '../sim/residents';
import { msg } from '../sim/types';
import { useGame } from './context';
import type { EventCard } from '../game/game';
import { Check } from './icons';

/** Basit, sıcak portre: baş, saç, omuzlar, gözler, gülümseme + tek ayırt edici aksesuar (topuz saç / kasket / gözlük). */
export function ResidentFace({ def, size = 64 }: { def: ResidentDef; size?: number }) {
  const { skin, hair, shirt, accessory } = def.look;
  return (
    <svg className="resident-face" width={size} height={size} viewBox="0 0 64 64" aria-hidden data-resident={def.id}>
      <circle cx="32" cy="32" r="31" fill="#f3ece3" />
      <path d="M10 62 C12 46 22 42 32 42 C42 42 52 46 54 62 Z" fill={shirt} />
      <circle cx="32" cy="27" r="13" fill={skin} />
      <path d="M19 26 C19 16 26 13 32 13 C38 13 45 16 45 26 C42 20 38 19 32 19 C26 19 22 20 19 26 Z" fill={hair} />
      {accessory === 'bun' && <circle cx="32" cy="11" r="5.5" fill={hair} />}
      {accessory === 'cap' && <path d="M18 22 C19 12 45 12 46 22 Z M40 21 L54 22 L52 25 L40 24 Z" fill="#7d6a5c" />}
      <circle cx="27" cy="28" r="1.8" fill="#2f2620" /><circle cx="37" cy="28" r="1.8" fill="#2f2620" />
      {accessory === 'glasses' && <g fill="none" stroke="#2f2620" strokeWidth="1.5"><circle cx="27" cy="28" r="4" /><circle cx="37" cy="28" r="4" /><path d="M31 28 L33 28" /></g>}
      <path d="M27 33 C29 36 35 36 37 33" fill="none" stroke="#2f2620" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="23" cy="32" r="2" fill="#e6957f" opacity="0.45" /><circle cx="41" cy="32" r="2" fill="#e6957f" opacity="0.45" />
    </svg>
  );
}

/** Tanışma kartı: sakin uğrar, kendini tanıtır, isteğini söyler. Kabul et / Sonra. */
export function ResidentCard({ card }: { card: Extract<EventCard, { kind: 'resident' }> }) {
  const game = useGame();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.querySelector<HTMLButtonElement>('button.primary')?.focus({ preventScroll: true }); }, [card.id]);
  const def = residentDef(card.resident)!;
  const c = card.contractId ? game.sim.state.contracts.find((x) => x.id === card.contractId) : undefined;
  const home = homeOf(game.sim, def);
  const src = c ? game.sim.building(c.sourceId) : undefined;
  const r = residents(game.sim);
  const k = (s: string) => `resident.${def.id}.${s}`;
  const open = c && c.status === 'open';
  return (
    <div className="backdrop event-backdrop"><aside className="event-card resident-card" ref={ref} role="dialog" aria-modal="true" aria-labelledby="resident-card-title" data-test="resident-card">
      <div className="rc-kicker">{t('welcome.title')} · {t('welcome.progress', { n: r.met.length, total: RESIDENTS.length })}</div>
      <div className="rc-head">
        <ResidentFace def={def} size={72} />
        <div>
          <h3 id="resident-card-title">{tm(msg(k('name')))}</h3>
          <div className="rc-role">{tm(msg(k('role')))}{home ? ` · ${tm(home.name)}` : ''}</div>
        </div>
      </div>
      <p className="rc-hello">“{tm(msg(k('hello')))}”</p>
      {c && (
        <section className="rc-want" data-test="resident-want">
          <div className="rc-want-title">{tm(msg(k('want')))}</div>
          <div className="rc-why">({tm(msg(k('why')))})</div>
          <div className="rc-reward"><span className="dot" style={{ background: PRODUCTS[c.product].color }} /> {t('resident.reward', { amount: money(c.payment) })}</div>
          <div className="rc-quip">{tm(msg(k('quip')))}</div>
          <div className="rc-how">{t('resident.how', { qty: c.quantity, product: tm(msg(`product.${c.product}`)), src: src ? tm(src.name) : '—', dst: home ? tm(home.name) : '—' })}</div>
        </section>
      )}
      <div className="card-actions end">
        <button className="btn small" onClick={() => game.dismissCard(card.id)} data-test="resident-later">{t('resident.later')}</button>
        {open
          ? <button className="btn primary small" onClick={() => game.acceptResidentRequest(card.id, c!.id)} data-test="resident-accept"><Check size={16} /> {t('resident.accept')}</button>
          : <button className="btn primary small" onClick={() => game.dismissCard(card.id)}><Check size={16} /> {t('common.ok')}</button>}
      </div>
    </aside></div>
  );
}

/** Sözleşme kartında küçük "Ayşe Teyze'nin isteği" etiketi. */
export function ResidentTag({ residentId }: { residentId?: string }) {
  const def = residentId ? residentDef(residentId) : undefined;
  if (!def) return null;
  return (
    <span className="resident-tag" data-test="resident-tag">
      <ResidentFace def={def} size={22} />
      {t('resident.requestOf', { name: tm(msg(`resident.${def.id}.name`)) })}
    </span>
  );
}

/** Etkinlik sürerken sol üstte küçük çip: "Mahalleye hoş geldin 1/3" + dolan halka. */
export function WelcomeChip() {
  const game = useGame();
  const r = game.sim.state.residents;
  if (!r || r.welcome !== 'running') return null;
  const n = r.met.length, total = RESIDENTS.length, a = (n / total) * 2 * Math.PI, R = 9;
  const end = { x: 11 + R * Math.sin(a), y: 11 - R * Math.cos(a) };
  return (
    <div className="welcome-chip" data-test="welcome-chip" role="status">
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
        <circle cx="11" cy="11" r={R} fill="none" stroke="rgba(95,80,68,0.25)" strokeWidth="3" />
        {n > 0 && (n >= total
          ? <circle cx="11" cy="11" r={R} fill="none" stroke="#b0614f" strokeWidth="3" />
          : <path d={`M11 ${11 - R} A ${R} ${R} 0 ${a > Math.PI ? 1 : 0} 1 ${end.x} ${end.y}`} fill="none" stroke="#b0614f" strokeWidth="3" strokeLinecap="round" />)}
      </svg>
      <span>{t('welcome.title')}</span>
      <b>{n}/{total}</b>
    </div>
  );
}
