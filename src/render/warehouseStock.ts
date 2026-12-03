import { PRODUCTS, type ProductId } from '../config/balance';
import type { Building } from '../sim/types';

export const warehouseProducts = Object.keys(PRODUCTS) as ProductId[];
export const productTint = (product: ProductId) => Number.parseInt(PRODUCTS[product].color.slice(1), 16);

/** Each slot represents a capacity band, not one actual unit of stock. */
export function warehouseRackSlots(stock: Building['stock'], capacity: number, slots: number): ProductId[] {
  const counts = warehouseProducts.map(product => ({ product, remaining: Math.max(0, stock[product] ?? 0), count: 0 }));
  const total = counts.reduce((sum, p) => sum + p.remaining, 0);
  const limit = Math.min(slots, Math.ceil(total / Math.max(1, capacity) * slots));
  // Show each stocked product if it fits, then distribute the remaining slots proportionally.
  const present = counts.filter(p => p.remaining > 0).sort((a, b) => b.remaining - a.remaining);
  for (const p of present.slice(0, limit)) p.count++;
  for (let i = present.length; i < limit; i++) {
    present.reduce((a, b) => b.remaining / (b.count + 1) > a.remaining / (a.count + 1) ? b : a).count++;
  }
  return counts.flatMap(({ product, count }) => Array<ProductId>(count).fill(product));
}
