// 3.10 "Her paketin bir sahibi var" — ilk adım: isimli sakinler, "Mahalleye hoş geldin" etkinliği ve sakin istek kartı.
// Sims 4 dersleri: taşınınca komşular kapıya gelir (etkinlik + ödül); istekler "başlık · neden · ödül · espri · nasıl"
// kalıbında; her bildirim bir yüze bağlı.
//
// Bu modül simülasyonun adım döngüsüne (sim.step) GİRMEZ: oyun katmanı (game.ts) çağırır. Böylece web↔Unity
// simülasyon eşitlik testleri (aynı tohum, aynı RNG dizisi) etkilenmez. Durum `state.residents` alanında, isteğe bağlı.
import { BUSINESS_DEFS, CONTRACTS, SIM_SECONDS_PER_GAME_HOUR, type ProductId } from '../config/balance';
import { blankContract, type Sim } from './sim';
import { priceFor } from './contracts';
import type { Building, Contract } from './types';

export type ResidentId = 'ayse' | 'kemal' | 'zeynep';

export interface ResidentDef {
  id: ResidentId;
  /** Evi/işyeri: bu türden şehir binalarının (oyuncu yapımı olmayan) id sırasına göre `index`'incisi */
  home: { kind: Building['kind']; index: number };
  /** Portre renkleri (SVG yüz) */
  look: { skin: string; hair: string; shirt: string; accessory: 'bun' | 'cap' | 'glasses' };
  /** İstek: bu ürün, bu miktar */
  wants: { product: ProductId; qty: number };
}

/** Bölge 1'in ilk üç sakini. Metinler i18n: resident.<id>.* */
export const RESIDENTS: ResidentDef[] = [
  { id: 'ayse', home: { kind: 'market', index: 0 }, look: { skin: '#e8bf98', hair: '#8a8a8a', shirt: '#b0614f', accessory: 'bun' }, wants: { product: 'processed_food', qty: 10 } },
  { id: 'kemal', home: { kind: 'processor', index: 0 }, look: { skin: '#c99670', hair: '#3b2a20', shirt: '#5e8c80', accessory: 'cap' }, wants: { product: 'raw_food', qty: 15 } },
  { id: 'zeynep', home: { kind: 'mall', index: 0 }, look: { skin: '#f0cfae', hair: '#2f2620', shirt: '#4f8fd6', accessory: 'glasses' }, wants: { product: 'goods', qty: 10 } },
];

export const RESIDENT_RULES = {
  /** ilk teslimattan sonra ilk ziyaretin gecikmesi ve ziyaretler arası süre (oyun saati) */
  firstVisitAfterHours: 0.5,
  visitGapHours: 1,
  /** sakin isteği normal fiyatın bu katı öder (yüzü olan iş biraz daha değerli) */
  payMul: 1.25,
  /** istek süresi: normal asgari süreye eklenen saat (acele ettirmez) */
  extraHours: 4,
  /** istek teklifi açık kalma süresi (oyun saati) */
  openHours: 24,
  /** hoş geldin etkinliği tamamlanınca ödül */
  welcomeReward: 400,
};

export interface ResidentsState {
  welcome: 'idle' | 'running' | 'done';
  met: ResidentId[];
  nextVisitAt: number | null;
  rewarded: boolean;
  /** dostluk: tanışma 1, her teslim edilen istek +1 */
  friendship: Partial<Record<ResidentId, number>>;
}

export const emptyResidents = (): ResidentsState => ({ welcome: 'idle', met: [], nextVisitAt: null, rewarded: false, friendship: {} });

/** Durumu (yoksa) oluşturur ve döndürür. Eski kayıtlarda alan yoktur. */
export function residents(sim: Sim): ResidentsState {
  const s = sim.state as typeof sim.state & { residents?: ResidentsState };
  if (!s.residents) s.residents = emptyResidents();
  return s.residents;
}

export function sanitizeResidents(x: unknown): ResidentsState | undefined {
  if (!x || typeof x !== 'object') return undefined;
  const r = x as Partial<ResidentsState>;
  const ids = new Set(RESIDENTS.map((d) => d.id));
  const out = emptyResidents();
  if (r.welcome === 'running' || r.welcome === 'done') out.welcome = r.welcome;
  out.met = Array.isArray(r.met) ? [...new Set(r.met.filter((m): m is ResidentId => ids.has(m as ResidentId)))] : [];
  out.nextVisitAt = typeof r.nextVisitAt === 'number' && Number.isFinite(r.nextVisitAt) ? r.nextVisitAt : null;
  out.rewarded = r.rewarded === true;
  for (const d of RESIDENTS) { const f = r.friendship?.[d.id]; if (typeof f === 'number' && f >= 0 && f < 1000) out.friendship[d.id] = Math.floor(f); }
  return out;
}

export function residentDef(id: string): ResidentDef | undefined { return RESIDENTS.find((d) => d.id === id); }

export function homeOf(sim: Sim, def: ResidentDef): Building | undefined {
  const list = sim.state.buildings.filter((b) => b.kind === def.home.kind && !b.builtBy).sort((a, b) => (a.id < b.id ? -1 : 1));
  return list[def.home.index];
}

/** İsteğin kaynağı: ürünü üreten en yakın şehir işletmesi (yoksa oyuncunun deposu). */
function supplierFor(sim: Sim, product: ProductId, dst: Building): Building | undefined {
  const producers = sim.state.buildings.filter((b) => sim.isUnlocked(b) && BUSINESS_DEFS[b.kind].produces === product && b.id !== dst.id);
  const cands = producers.length ? producers : sim.ownedDepots();
  let best: Building | undefined, bestT = Infinity;
  for (const b of cands) {
    const t = sim.routeTiles(b.access, dst.access);
    if (Number.isFinite(t) && t < bestT) { bestT = t; best = b; }
  }
  return best;
}

/** Sakin isteği sözleşmesi (açık teklif). Bina/rota yoksa null. RNG kullanmaz. */
export function makeRequest(sim: Sim, def: ResidentDef): Contract | null {
  const s = sim.state;
  const dst = homeOf(sim, def);
  if (!dst || !sim.isUnlocked(dst)) return null;
  const src = supplierFor(sim, def.wants.product, dst);
  if (!src) return null;
  const tiles = sim.routeTiles(src.access, dst.access);
  if (!Number.isFinite(tiles)) return null;
  const qty = def.wants.qty;
  const payment = Math.round(priceFor(tiles, qty) * RESIDENT_RULES.payMul);
  const c = blankContract({
    id: sim.newId('c'), sourceId: src.id, destId: dst.id, product: def.wants.product, quantity: qty, payment,
    penalty: Math.round(payment * CONTRACTS.penaltyRatio), durationHours: CONTRACTS.minHours + RESIDENT_RULES.extraHours, createdAt: s.time,
    expiresAt: s.time + RESIDENT_RULES.openHours * SIM_SECONDS_PER_GAME_HOUR, routeTiles: tiles, residentId: def.id,
  });
  s.contracts.push(c);
  return c;
}

export type WelcomeStep = { kind: 'visit'; resident: ResidentId; contractId: string | null } | { kind: 'done'; reward: number } | null;

/**
 * Hoş geldin etkinliğini ilerletir (oyun katmanı her karede çağırır; ucuzdur).
 * - İlk teslimattan sonra başlar (rehberin ilk dakikalarıyla çakışmaz).
 * - Sırayla her sakin "uğrar": tanışılır, isteği açık teklif olarak eklenir → { kind: 'visit' }.
 * - Üçü de tanışınca bir kez ödül verilir → { kind: 'done' }.
 */
export function tickWelcome(sim: Sim): WelcomeStep {
  const r = residents(sim), s = sim.state, H = SIM_SECONDS_PER_GAME_HOUR;
  if (r.welcome === 'done') return null;
  if (r.welcome === 'idle') {
    if (s.progress.firstDeliveryAt === null) return null;
    r.welcome = 'running';
    r.nextVisitAt = s.time + RESIDENT_RULES.firstVisitAfterHours * H;
    return null;
  }
  if (r.nextVisitAt !== null && s.time < r.nextVisitAt) return null;
  const next = RESIDENTS.find((d) => !r.met.includes(d.id) && homeOf(sim, d));
  if (next) {
    r.met.push(next.id);
    r.friendship[next.id] = Math.max(1, r.friendship[next.id] ?? 0);
    r.nextVisitAt = s.time + RESIDENT_RULES.visitGapHours * H;
    const c = makeRequest(sim, next);
    return { kind: 'visit', resident: next.id, contractId: c ? c.id : null };
  }
  r.welcome = 'done';
  r.nextVisitAt = null;
  if (!r.rewarded) {
    r.rewarded = true;
    sim.income(RESIDENT_RULES.welcomeReward, 'goal');
    return { kind: 'done', reward: RESIDENT_RULES.welcomeReward };
  }
  return null;
}

/** Sakin isteği teslim edildi (contracts.completeContract çağırır). */
export function onResidentDelivered(sim: Sim, c: Contract) {
  const def = c.residentId ? residentDef(c.residentId) : undefined;
  if (!def) return;
  const r = residents(sim);
  r.friendship[def.id] = (r.friendship[def.id] ?? 0) + 1;
  sim.emit({ type: 'resident_thanks', resident: def.id, contractId: c.id });
}
