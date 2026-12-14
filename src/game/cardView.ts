import type { ProductId } from '../config/balance';
import { canAssign, estimate, recommendVehicleType } from '../sim/contracts';
import type { Sim } from '../sim/sim';
import type { Contract, Vehicle } from '../sim/types';

/**
 * UI-3 (3.38.0) sözleşme ve filo kartları: tek kâr satırı, filtre çipleri, toplu atama planı.
 * Saf işlevler: simülasyonu değiştirmez (atama oyun katmanında game.assign ile yapılır).
 */

/** Kısa/uzun iş sınırı (oyun saati) */
export const SHORT_JOB_HOURS = 4;
/** Yakın iş sınırı (hücre; 1 hücre = km() ile gösterilir) */
export const NEAR_TILES = 24;

export type DistFilter = 'all' | 'near' | 'far';
export type ProfitFilter = 'all' | 'gain';
export interface ContractFilter { product: ProductId | 'all'; dist: DistFilter; profit: ProfitFilter }
export const NO_FILTER: ContractFilter = { product: 'all', dist: 'all', profit: 'all' };

export const jobLength = (c: Contract): 'short' | 'long' => (c.durationHours <= SHORT_JOB_HOURS ? 'short' : 'long');

/**
 * Kartın tek sayı satırı: net kâr.
 * - Biten iş: gerçekleşen (gelir − gider − başarısızsa ceza).
 * - Atanmış iş: atamadaki tahmin. Açık/atanmamış iş: önerilen araçla tahmin (araç türü yoksa null).
 * - İç sevkiyat (malzeme, hat): null (ödeme yok).
 */
export function contractNet(sim: Sim, c: Contract): number | null {
  if (c.internal) return null;
  if (c.status === 'completed' || c.status === 'failed') return c.actualRevenue - c.actualCost - (c.status === 'failed' ? c.penalty : 0);
  if (c.estimate) return c.estimate.profit;
  const rec = recommendVehicleType(sim, c);
  return rec ? estimate(sim, c, rec).profit : null;
}

export function filterContracts(sim: Sim, list: Contract[], f: ContractFilter): Contract[] {
  return list.filter((c) => {
    if (f.product !== 'all' && c.product !== f.product) return false;
    if (f.dist === 'near' && c.routeTiles > NEAR_TILES) return false;
    if (f.dist === 'far' && c.routeTiles <= NEAR_TILES) return false;
    if (f.profit === 'gain') { const n = contractNet(sim, c); if (n === null || n <= 0) return false; }
    return true;
  });
}

/** Listede geçen ürünler (çip yalnız varsa gösterilir), sabit sırada. */
export function productsIn(list: Contract[]): ProductId[] {
  const order: ProductId[] = ['raw_food', 'processed_food', 'goods', 'materials'];
  const have = new Set(list.map((c) => c.product));
  return order.filter((p) => have.has(p));
}

// ---------------------------------------------------------------- filo

export type FleetFilter = 'all' | 'idle' | 'busy' | 'line';

export function vehicleGroup(v: Vehicle): Exclude<FleetFilter, 'all'> {
  if (v.lineId) return 'line';
  if (v.contractId) return 'busy';
  return 'idle';
}

export function filterVehicles(vs: Vehicle[], f: FleetFilter): Vehicle[] {
  return f === 'all' ? vs : vs.filter((v) => vehicleGroup(v) === f);
}

/** Toplu atamaya seçilebilir mi: hatta değil, işi yok. (Asıl kontrol canAssign ile atamada.) */
export const selectable = (v: Vehicle) => !v.lineId && !v.contractId;

/**
 * Toplu atama planı: kabul edilmiş, araçsız işler son teslim saatine göre (en acil önce) sıralanır;
 * her işe seçili araçlardan atanabilen (canAssign) ve tahmini kârı en yüksek olan verilir. Bir araç tek işe gider.
 * Simülasyonu değiştirmez; oyun katmanı planı sırayla game.assign ile uygular.
 */
export function planBatchAssign(sim: Sim, vehicleIds: string[]): { contractId: string; vehicleId: string }[] {
  const free = new Set(vehicleIds);
  const jobs = sim.state.contracts
    .filter((c) => c.status === 'accepted' && !c.vehicleId && !c.internal)
    .sort((a, b) => (a.deadline ?? Infinity) - (b.deadline ?? Infinity) || a.id.localeCompare(b.id));
  const plan: { contractId: string; vehicleId: string }[] = [];
  for (const c of jobs) {
    let best: { id: string; profit: number } | null = null;
    for (const id of free) {
      const v = sim.vehicle(id);
      if (!v || !canAssign(sim, c, v).ok) continue;
      const p = estimate(sim, c, v.type, v).profit;
      if (!best || p > best.profit || (p === best.profit && id < best.id)) best = { id, profit: p };
    }
    if (best) { plan.push({ contractId: c.id, vehicleId: best.id }); free.delete(best.id); }
  }
  return plan;
}
