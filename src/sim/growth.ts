import { BUSINESS_DEFS, GROWTH, type GrowthDef, type ProductId } from '../config/balance';
import type { Sim } from './sim';
import { msg, type Building } from './types';

/**
 * Teslimatla büyüyen işletmeler.
 * - İlerleme YALNIZCA normal teslimatta gerçekten boşaltılan üründen gelir (finishAction → recordUnload).
 * - Reklam bonusu, kayıt yükleme veya yinelenen olaylar ilerlemeyi değiştirmez: kayıtta yalnızca
 *   toplam sayı ve aşama tutulur; etkiler her seferinde aşamadan hesaplanır (yeniden uygulanmaz).
 * - Aşama atlama tek seferliktir: stage yalnızca artar, olay o anda bir kez yayınlanır.
 */

/** Yeni oyunda ve eski kayıtlarda büyüyebilir işletmeleri işaretler (idempotent). */
export function ensureGrowth(buildings: Building[]) {
  for (const b of buildings) {
    if (b.growth) continue;
    const id = b.kind === 'market' && b.name.k === 'place.market2' ? 'market'
      : b.kind === 'processor' ? 'workshop'
      : b.kind === 'depot' && b.owned && b.name.k === 'place.depotMain' ? 'hub'
      : null;
    if (id) b.growth = { id, delivered: 0, stage: 0 };
  }
}

export function growthDef(b: Building | undefined | null): GrowthDef | null {
  return b?.growth ? GROWTH[b.growth.id] : null;
}

/** Aşama 1'e ulaşmış işletmenin etki çarpanları; değilse nötr. */
export function grown(b: Building | undefined | null): GrowthDef | null {
  const d = growthDef(b);
  return d && (b!.growth!.stage ?? 0) >= 1 ? d : null;
}

export function maxStockOf(b: Building) {
  return Math.round(BUSINESS_DEFS[b.kind].maxStock * (grown(b)?.stockMul ?? 1));
}

export function rateMulOf(b: Building) {
  return grown(b)?.rateMul ?? 1;
}

export function growthProgress(b: Building) {
  const d = growthDef(b);
  if (!d || !b.growth) return null;
  const done = b.growth.stage >= 1;
  return { id: d.id, delivered: b.growth.delivered, target: d.target, stage: b.growth.stage, done, frac: done ? 1 : Math.min(1, b.growth.delivered / d.target) };
}

/**
 * Bir boşaltma sonrasında çağrılır (tek kaynak: fleet.finishAction).
 * dst: ürünün boşaltıldığı bina, home: aracın bağlı olduğu depo.
 */
export function recordUnload(sim: Sim, dst: Building, home: Building | undefined, product: ProductId, amount: number) {
  if (!(amount > 0)) return;
  const touched = new Set<Building>();
  const dd = growthDef(dst);
  if (dd && (dd.product === 'any' || dd.product === product)) touched.add(dst);
  const hd = growthDef(home);
  if (home && hd && hd.product === 'any') touched.add(home); // aynı depo iki kez sayılmaz (Set)
  for (const b of touched) {
    const g = b.growth!;
    if (g.stage >= 1) {
      g.delivered += amount; // bilgi amaçlı sayım sürer; aşama sabit
      continue;
    }
    g.delivered += amount;
    if (g.delivered >= GROWTH[g.id].target) {
      g.stage = 1;
      const before = b.name;
      b.name = msg(`growth.${g.id}.stage1`); // yeni ad her yerde (etiket, sözleşmeler) görünür
      sim.emit({ type: 'business_grew', id: b.id, growth: g.id });
      sim.notify('success', msg('n.grew', { name: before, to: b.name }), `grew-${b.id}`, 0);
    }
  }
}
