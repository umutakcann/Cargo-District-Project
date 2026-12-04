/**
 * 3.30 · Liman zinciri: kamyon (depo → rıhtım) → rıhtım deposu → gemi → teslim.
 * Yalnız kıyı şehirlerinde (coast324 bayrağı). Tüm tutarlar oyunun kendi para birimidir (gerçek fiyat değil).
 * Kayıtta isteğe bağlı `state.port`; eski kayıtlarda yoktur ve hiçbir şey değişmez.
 */
import { PRODUCTS, type ProductId } from '../config/balance';
import type { Sim } from './sim';
import type { Building, GameState, StockMap } from './types';
import { msg } from './types';

export const PORT_OPEN_COST = 2400;
export const PORT_LEVEL = 2;
export const SHIP_CAP = 60;
export const SHIP_MIN = 20;
export const SHIP_FEE = 90;
export const SHIP_DURATION = 300;
export const SHIP_PRICE_MUL = 1.6;
export const STAGE_QTY = 10;
export const STAGE_BASE = 18;
export const QUAY_CAP = 120;

export interface QuayTransfer { id: string; product: ProductId; amount: number; startedAt: number; duration: number; }
export interface ShipVoyage { id: string; product: ProductId; amount: number; departAt: number; paid: boolean; }
export interface PortState {
  depotId: string;
  quay: StockMap;
  transfers: QuayTransfer[];
  voyage: ShipVoyage | null;
  autoSail: boolean;
  voyages: number;
  revenue: number;
}

export function portDepot(sim: Sim): Building | undefined {
  const id = sim.state.port?.depotId; return id ? sim.building(id) : undefined;
}
export function quayTotal(p: PortState) { return Object.values(p.quay).reduce((a, b) => a + (b ?? 0), 0); }
export function inTransfer(p: PortState) { return p.transfers.reduce((a, t) => a + t.amount, 0); }
/** Rıhtım batı kıyısındadır (x=0). Depo kıyıdan uzaklaştıkça kamyon yolu uzar. */
export function transferDuration(b: Building) { return Math.round(STAGE_BASE + Math.max(0, b.access.x) * 0.8); }

export function portOpenReason(sim: Sim, b: Building | undefined): string | null {
  if (!sim.state.chapter.flags.includes('coast324')) return 'port.noCoast';
  if (sim.state.port) return 'ops.already';
  if (!b || !b.owned || b.kind !== 'depot') return 'ops.notDepot';
  if (sim.level < PORT_LEVEL) return 'ops.needLevel';
  if (!sim.connected(b.access)) return 'ops.noRoad';
  if (!sim.canAfford(PORT_OPEN_COST)) return 'ops.noCash';
  return null;
}
export function openPort(sim: Sim, depotId: string) {
  const b = sim.building(depotId); if (portOpenReason(sim, b)) return false;
  sim.expense(PORT_OPEN_COST, 'depot_upgrade');
  sim.state.port = { depotId, quay: {}, transfers: [], voyage: null, autoSail: true, voyages: 0, revenue: 0 };
  return true;
}

export function stageReason(sim: Sim, p: ProductId): string | null {
  const port = sim.state.port; const b = portDepot(sim);
  if (!port || !b) return 'port.closed';
  if (!sim.connected(b.access)) return 'ops.noRoad';
  if (port.transfers.length >= 2) return 'port.busy';
  if (quayTotal(port) + inTransfer(port) + STAGE_QTY > QUAY_CAP) return 'port.quayFull';
  if (sim.available(b, p) < STAGE_QTY) return 'ops.noStock';
  return null;
}
/** Depodaki serbest stoktan (rezerve edilmemiş) bir kamyon yükü rıhtıma yola çıkar. */
export function stageToQuay(sim: Sim, p: ProductId) {
  if (!(p in PRODUCTS) || stageReason(sim, p)) return false;
  const port = sim.state.port!; const b = portDepot(sim)!;
  b.stock[p] = (b.stock[p] ?? 0) - STAGE_QTY;
  port.transfers.push({ id: sim.newId('qt'), product: p, amount: STAGE_QTY, startedAt: sim.state.time, duration: transferDuration(b) });
  return true;
}

/** Gemi en çok bulunan ürünle sefere çıkar. */
export function bestCargo(port: PortState): { product: ProductId; amount: number } | null {
  let best: { product: ProductId; amount: number } | null = null;
  for (const [k, v] of Object.entries(port.quay) as [ProductId, number][]) if (v > 0 && (!best || v > best.amount)) best = { product: k, amount: v };
  return best && { product: best.product, amount: Math.min(SHIP_CAP, best.amount) };
}
export function sailReason(sim: Sim): string | null {
  const port = sim.state.port; if (!port) return 'port.closed';
  if (port.voyage) return 'port.atSea';
  const c = bestCargo(port);
  if (!c || c.amount < SHIP_MIN) return 'port.lowCargo';
  if (!sim.canAfford(SHIP_FEE)) return 'ops.noCash';
  return null;
}
export function sail(sim: Sim) {
  if (sailReason(sim)) return false;
  const port = sim.state.port!; const c = bestCargo(port)!;
  sim.expense(SHIP_FEE, 'distance');
  port.quay[c.product] = (port.quay[c.product] ?? 0) - c.amount;
  if (!port.quay[c.product]) delete port.quay[c.product];
  port.voyage = { id: sim.newId('sv'), product: c.product, amount: c.amount, departAt: sim.state.time, paid: false };
  return true;
}
export function shipRevenue(p: ProductId, amount: number) { return Math.round(PRODUCTS[p].unitValue * amount * SHIP_PRICE_MUL); }
export type ShipPhase = 'docked' | 'casting' | 'sailing' | 'returning' | 'mooring';
export function shipPhase(sim: Sim): { phase: ShipPhase; t: number } {
  const v = sim.state.port?.voyage; if (!v) return { phase: 'docked', t: 0 };
  const t = Math.max(0, sim.state.time - v.departAt) / SHIP_DURATION;
  return { phase: t < 0.08 ? 'casting' : t < 0.5 ? 'sailing' : t < 0.92 ? 'returning' : 'mooring', t: Math.min(1, t) };
}

export function tickPort(sim: Sim) {
  const port = sim.state.port; if (!port) return;
  const now = sim.state.time;
  for (const t of port.transfers) if (now - t.startedAt >= t.duration) port.quay[t.product] = (port.quay[t.product] ?? 0) + t.amount;
  port.transfers = port.transfers.filter(t => now - t.startedAt < t.duration);
  const v = port.voyage;
  if (v && !v.paid && now - v.departAt >= SHIP_DURATION) {
    v.paid = true;
    const rev = shipRevenue(v.product, v.amount);
    sim.income(rev, 'contract'); sim.addXp(25); port.voyages++; port.revenue += rev;
    sim.notify('success', msg('port.voyageDone', { amount: rev, units: v.amount }), v.id, 0);
    port.voyage = null;
  }
  if (port.autoSail && !port.voyage && (bestCargo(port)?.amount ?? 0) >= SHIP_CAP) sail(sim);
}

/** Kayıt onarımı: bozuk alanlar atılır; ödenmiş sefer tekrar ödeme üretmez. */
export function sanitizePort(s: GameState) {
  const p = s.port as PortState | undefined;
  if (!p) return;
  const dep = s.buildings.find(b => b.id === p.depotId && b.kind === 'depot' && b.owned);
  if (!dep || typeof p !== 'object') { delete s.port; return; }
  const n = (x: unknown) => Number.isFinite(x) ? Math.max(0, Math.floor(x as number)) : 0;
  const quay: StockMap = {};
  for (const [k, v] of Object.entries(p.quay ?? {})) if (k in PRODUCTS && n(v) > 0) quay[k as ProductId] = Math.min(QUAY_CAP, n(v));
  p.quay = quay;
  const seen = new Set<string>();
  p.transfers = (Array.isArray(p.transfers) ? p.transfers : []).filter(t => t && typeof t.id === 'string' && !seen.has(t.id) && seen.add(t.id)
    && t.product in PRODUCTS && t.amount === STAGE_QTY && Number.isFinite(t.startedAt) && t.startedAt >= 0 && t.startedAt <= s.time
    && Number.isFinite(t.duration) && t.duration > 0 && t.duration < 600).slice(0, 2);
  const v = p.voyage;
  p.voyage = v && typeof v.id === 'string' && v.product in PRODUCTS && Number.isInteger(v.amount) && v.amount > 0 && v.amount <= SHIP_CAP
    && Number.isFinite(v.departAt) && v.departAt >= 0 && v.departAt <= s.time && v.paid === false ? v : null;
  p.autoSail = p.autoSail !== false;
  p.voyages = n(p.voyages); p.revenue = Number.isFinite(p.revenue) ? Math.max(0, p.revenue) : 0;
}
