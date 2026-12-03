import { OFFLINE, VEHICLE_TYPES } from '../config/balance';
import type { Sim } from './sim';
import { msg, type DayStats, type LedgerCategory, type LineStatus } from './types';
import type { Check } from './contracts';

/**
 * 3.6 Çevrimdışı hat geliri. Simülasyon oyun kapalıyken ilerlemez; dönüşte, son günlerin pasif net gelirinden
 * sınırlı bir tutar teklif edilir (değerler: config/balance.ts OFFLINE, tasarım: docs/V36_EKONOMI.md).
 * - Saat kaynağı oyun katmanıdır (`nowMs`); simülasyon kendi başına gerçek saate bakmaz (testler deterministik).
 * - Teklif `pending` alanında kayda yazılır: kaydı yeniden yüklemek tutarı ikinci kez üretmez,
 *   toplanınca sıfırlanır. Saat geri alınırsa (negatif süre) hiçbir şey verilmez.
 */
export interface OfflineState {
  /** son görülme (gerçek saat, ms). null: henüz yok */
  lastSeen: number | null;
  /** pasif net gelirin gün ortalaması (yumuşatılmış). null: henüz tam gün yok */
  avgPassive: number | null;
  /** bekleyen teklif ve dayandığı süre (saat) */
  pending: number;
  pendingHours: number;
}

export const emptyOffline = (): OfflineState => ({ lastSeen: null, avgPassive: null, pending: 0, pendingHours: 0 });

/** Pasif gelir kalemleri: oyuncunun hat/tesis düzeninin, oyuncu sözleşme kabul etmeden ürettiği net. */
export const PASSIVE_CATEGORIES: LedgerCategory[] = ['market_sales', 'fun_tickets', 'recycling', 'city_tax', 'wholesale'];

/** Çevrimdışı gelire sayılan hat durumları (çalışan veya yalnız stok bekleyen hat) */
const WORKING: LineStatus[] = ['running', 'waitingStock', 'destFull', 'backhaul'];

export function workingLines(sim: Sim) {
  return sim.state.lines.filter((l) => l.active && WORKING.includes(l.status));
}

/** Bir günün pasif neti: pasif kalemler + hat araçlarının günlük sabit gideri (eksi). */
export function passiveNet(sim: Sim, day: DayStats) {
  let sum = 0;
  for (const k of PASSIVE_CATEGORIES) sum += day.byCategory[k] ?? 0;
  for (const l of sim.state.lines) {
    const v = sim.vehicle(l.vehicleId);
    if (v && l.active) sum -= VEHICLE_TYPES[v.type].dailyCost;
  }
  return sum;
}

/** Gün sonu (economy.dailyRollover, `today` sıfırlanmadan önce): ortalama güncellenir. */
export function offlineDaily(sim: Sim, day: DayStats) {
  const o = sim.state.offline;
  const x = Math.max(0, passiveNet(sim, day));
  o.avgPassive = o.avgPassive === null ? x : o.avgPassive * (1 - OFFLINE.emaWeight) + x * OFFLINE.emaWeight;
}

/** Saat başına çevrimdışı kazanç (çalışan hat yoksa 0). */
export function offlineRatePerHour(sim: Sim) {
  const o = sim.state.offline;
  if (!o.avgPassive || o.avgPassive <= 0 || !workingLines(sim).length) return 0;
  return o.avgPassive * OFFLINE.dayShare;
}

/** Oyuncu oyundayken (kayıt, arka plana geçiş) çağrılır: bu ana kadar geçen süre çevrimdışı sayılmaz. */
export function markSeen(sim: Sim, nowMs: number) {
  sim.state.offline.lastSeen = nowMs;
}

/**
 * Dönüşte çağrılır (kayıt açıldı / uygulama ön plana geldi). Geçen süreye göre teklif `pending`'e eklenir.
 * Toplam bekleyen teklif tavanı aşmaz (iki kez yüklemek, ard arda dönüşler sınırı büyütmez).
 * Döner: bekleyen tutar (0 = teklif yok).
 */
export function accrueOffline(sim: Sim, nowMs: number): number {
  const o = sim.state.offline;
  if (sim.state.bankrupt) { o.lastSeen = nowMs; return 0; }
  if (o.lastSeen === null || !Number.isFinite(o.lastSeen)) { o.lastSeen = nowMs; return o.pending; }
  const elapsedMs = nowMs - o.lastSeen;
  o.lastSeen = nowMs;
  if (!(elapsedMs >= OFFLINE.minMinutes * 60_000)) return o.pending; // negatif (saat geri alındı) veya kısa
  const rate = offlineRatePerHour(sim);
  if (rate <= 0) return o.pending;
  const hours = Math.min(OFFLINE.capHours, elapsedMs / 3_600_000) ;
  const room = Math.max(0, OFFLINE.capHours - o.pendingHours);
  const add = Math.min(hours, room);
  if (add <= 0) return o.pending;
  o.pendingHours += add;
  o.pending = Math.round(rate * o.pendingHours);
  return o.pending;
}

export function canClaimOffline(sim: Sim): Check {
  if (sim.state.offline.pending <= 0) return { ok: false, reason: msg('r.offlineNone') };
  return { ok: true };
}

/**
 * Teklifi toplar. rewardId verilirse (ödüllü reklam, tek seferlik kimlik) tutar OFFLINE.adMul ile çarpılır.
 * Aynı rewardId ikinci kez kabul edilmez.
 */
export function claimOffline(sim: Sim, rewardId?: string): Check & { amount?: number } {
  const chk = canClaimOffline(sim);
  if (!chk.ok) return chk;
  const p = sim.state.progress;
  if (rewardId) {
    if (p.claimedRewards.includes(rewardId)) return { ok: false, reason: msg('r.rewardDuplicate') };
    p.claimedRewards.push(rewardId);
    if (p.claimedRewards.length > 200) p.claimedRewards.splice(0, p.claimedRewards.length - 200);
  }
  const o = sim.state.offline;
  const amount = Math.round(o.pending * (rewardId ? OFFLINE.adMul : 1));
  o.pending = 0;
  o.pendingHours = 0;
  sim.income(amount, 'offline');
  sim.notify('success', msg('n.offlineClaimed', { amount }), 'offline-claim', 0);
  return { ok: true, amount };
}

export function sanitizeOffline(x: unknown): OfflineState {
  const o = (x ?? {}) as Partial<OfflineState>;
  const fin = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const pending = fin(o.pending) && (o.pending as number) > 0 ? Math.round(o.pending as number) : 0;
  return {
    lastSeen: fin(o.lastSeen) ? (o.lastSeen as number) : null,
    avgPassive: fin(o.avgPassive) && (o.avgPassive as number) >= 0 ? (o.avgPassive as number) : null,
    pending,
    pendingHours: pending > 0 && fin(o.pendingHours) ? Math.max(0, Math.min(OFFLINE.capHours, o.pendingHours as number)) : 0,
  };
}
