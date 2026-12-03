import { ORDERS, type OrderKind } from '../config/balance';
import { Rng } from './rng';
import type { Sim } from './sim';
import { msg } from './types';
import type { Check } from './contracts';

/**
 * 3.6 Günlük sipariş panosu (değerler: config/balance.ts ORDERS, tasarım: docs/V36_EKONOMI.md).
 * - Gün anahtarı (YYYY-MM-DD, cihazın yerel takvimi) oyun katmanından gelir; simülasyon gerçek saate bakmaz.
 * - Her sipariş bir sayacın açıldığı andaki değerini (`base`) saklar; ilerleme = sayaç − base. Böylece kayıt
 *   yüklemek, sipariş öncesi işler veya sayaçların geçici durumu ilerlemeyi şişirmez.
 * - Ödül her sipariş için bir kez verilir (`claimed`). Seri bonusu gün başına bir kez (`bonusClaimed`).
 */
export interface DailyOrder {
  id: string;
  kind: OrderKind;
  target: number;
  base: number;
  money: number;
  xp: number;
  claimed: boolean;
}

export interface OrdersState {
  date: string | null;
  list: DailyOrder[];
  bonusClaimed: boolean;
  /** ardışık "üçü de tamam" günleri ve son tam gün */
  streak: number;
  lastFullDate: string | null;
  /** siparişlere özel sayaçlar (yalnız artar) */
  totals: { lineTrips: number; sales: number; express: number };
}

export const emptyOrders = (): OrdersState => ({
  date: null, list: [], bonusClaimed: false, streak: 0, lastFullDate: null, totals: { lineTrips: 0, sales: 0, express: 0 },
});

/** Sayaç artırımı (contracts / lines / economy çağırır). */
export function countOrder(sim: Sim, k: keyof OrdersState['totals'], n = 1) {
  const t = sim.state.orders?.totals;
  if (t && n > 0) t[k] += n;
}

export function counter(sim: Sim, kind: OrderKind): number {
  const s = sim.state;
  switch (kind) {
    case 'deliver': return s.progress.totalDeliveries;
    case 'early': return s.progress.earlyDeliveries;
    case 'line_trips': return s.orders.totals.lineTrips;
    case 'sales': return Math.floor(s.orders.totals.sales);
    case 'express': return s.orders.totals.express;
  }
}

/** Oyuncunun şu an yapabildiği sipariş türleri */
export function availableKinds(sim: Sim): OrderKind[] {
  const s = sim.state;
  const out: OrderKind[] = ['deliver', 'early'];
  if (s.lines.length > 0) out.push('line_trips');
  if (s.buildings.some((b) => b.builtBy === 'player' && (b.kind === 'market' || b.kind === 'fun') && !b.construction)) out.push('sales');
  if (s.progress.level >= ORDERS.kinds.express.unlockLevel) out.push('express');
  return out;
}

function hashKey(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export function prevDateKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export const validDateKey = (k: unknown): k is string => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);

function makeOrders(sim: Sim, date: string): DailyOrder[] {
  const rng = new Rng((hashKey(date) ^ sim.state.seed) >>> 0);
  const kinds = availableKinds(sim);
  const pick: OrderKind[] = [];
  while (pick.length < ORDERS.perDay && kinds.length) pick.push(kinds.splice(Math.floor(rng.next() * kinds.length), 1)[0]);
  const lvlMul = 1 + ORDERS.levelMul * (sim.state.progress.level - 1);
  return pick.map((kind, i) => {
    const def = ORDERS.kinds[kind];
    let target: number;
    if (kind === 'sales') {
      const avg = sim.state.offline?.avgPassive ?? 0;
      target = Math.max(def.target[0], Math.round((avg * 0.6) / 100) * 100);
    } else {
      const lvlStep = Math.min(1, (sim.state.progress.level - 1) / 6); // seviye arttıkça hedef aralığın üst ucuna yaklaşır
      const lo = def.target[0], hi = def.target[1];
      target = Math.round(lo + (hi - lo) * Math.min(1, lvlStep * 0.7 + rng.next() * 0.3));
    }
    return { id: `${date}:${i}`, kind, target, base: counter(sim, kind), money: Math.round((def.money * lvlMul) / 50) * 50, xp: Math.round(def.xp * lvlMul), claimed: false };
  });
}

export function orderProgress(sim: Sim, o: DailyOrder) {
  const cur = Math.max(0, Math.min(o.target, counter(sim, o.kind) - o.base));
  return { cur, target: o.target, done: cur >= o.target };
}

/** Bugün seri bonusu ne kadar (üçü de toplanınca) */
export function streakBonus(streak: number) {
  return ORDERS.allBonus + ORDERS.streakStep * Math.min(ORDERS.streakMax, Math.max(0, streak));
}

/** Gösterilecek seri: son tam gün dün ya da bugünse geçerlidir, yoksa 0. */
export function currentStreak(sim: Sim) {
  const o = sim.state.orders;
  if (!o.lastFullDate || !o.date) return 0;
  return o.lastFullDate === o.date || o.lastFullDate === prevDateKey(o.date) ? o.streak : 0;
}

/**
 * Gün değişimi: oyun katmanı düzenli çağırır. Yeni günde, önceki günün tamamlanmış ama toplanmamış ödülleri
 * kendiliğinden verilir, sonra yeni siparişler açılır. Aynı gün için ikinci çağrı bir şey yapmaz.
 * Takvim geriye giderse (cihaz saati) mevcut siparişler korunur.
 */
export function refreshOrders(sim: Sim, date: string): boolean {
  if (!validDateKey(date)) return false;
  const o = sim.state.orders;
  if (o.date === date) return false;
  if (o.date && date < o.date) return false;
  if (o.date) {
    let auto = 0;
    for (const x of o.list) if (!x.claimed && orderProgress(sim, x).done) auto += grant(sim, x);
    if (o.list.length && o.list.every((x) => x.claimed) && !o.bonusClaimed) auto += grantBonus(sim);
    if (auto > 0) sim.notify('success', msg('n.ordersAuto', { amount: auto }), 'orders-auto', 0);
  }
  o.date = date;
  o.list = makeOrders(sim, date);
  o.bonusClaimed = false;
  return true;
}

function grant(sim: Sim, x: DailyOrder) {
  x.claimed = true;
  sim.income(x.money, 'orders');
  sim.addXp(x.xp);
  sim.emit({ type: 'order_done', id: x.id });
  return x.money;
}

function grantBonus(sim: Sim) {
  const o = sim.state.orders;
  const date = o.date!;
  o.streak = o.lastFullDate === prevDateKey(date) ? o.streak + 1 : o.lastFullDate === date ? o.streak : 1;
  o.lastFullDate = date;
  o.bonusClaimed = true;
  const amount = streakBonus(o.streak);
  sim.income(amount, 'orders');
  return amount;
}

export function canClaimOrder(sim: Sim, id: string): Check {
  const x = sim.state.orders.list.find((o) => o.id === id);
  if (!x) return { ok: false, reason: msg('r.notFound') };
  if (x.claimed) return { ok: false, reason: msg('r.orderClaimed') };
  if (!orderProgress(sim, x).done) return { ok: false, reason: msg('r.orderNotDone') };
  return { ok: true };
}

/** Siparişi toplar; üçü de toplandıysa seri bonusu da verilir. */
export function claimOrder(sim: Sim, id: string): Check & { bonus?: number } {
  const chk = canClaimOrder(sim, id);
  if (!chk.ok) return chk;
  const o = sim.state.orders;
  const x = o.list.find((y) => y.id === id)!;
  const amount = grant(sim, x);
  let bonus = 0;
  if (o.list.every((y) => y.claimed) && !o.bonusClaimed) bonus = grantBonus(sim);
  sim.notify('success', msg(bonus ? 'n.ordersAll' : 'n.orderClaimed', { amount, bonus, n: o.streak }), `order-${id}`, 0);
  return { ok: true, bonus };
}

/** Toplanmaya hazır sipariş sayısı (HUD rozeti) */
export function claimableOrders(sim: Sim) {
  return sim.state.orders.list.filter((x) => !x.claimed && orderProgress(sim, x).done).length;
}

export function sanitizeOrders(x: unknown): OrdersState {
  const e = emptyOrders();
  const o = (x ?? {}) as Partial<OrdersState>;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
  const kinds = Object.keys(ORDERS.kinds);
  return {
    date: validDateKey(o.date) ? o.date : null,
    list: Array.isArray(o.list) ? o.list.filter((d) => d && typeof d.id === 'string' && kinds.includes(d.kind) && n(d.target) > 0).map((d) => ({
      id: d.id, kind: d.kind, target: Math.round(d.target), base: n(d.base), money: n(d.money), xp: n(d.xp), claimed: !!d.claimed,
    })).slice(0, ORDERS.perDay) : [],
    bonusClaimed: !!o.bonusClaimed,
    streak: Math.floor(n(o.streak)),
    lastFullDate: validDateKey(o.lastFullDate) ? o.lastFullDate : null,
    totals: { lineTrips: n(o.totals?.lineTrips) || e.totals.lineTrips, sales: n(o.totals?.sales), express: n(o.totals?.express) },
  };
}
