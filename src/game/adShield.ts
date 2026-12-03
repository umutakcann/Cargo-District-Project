import { foundingPhase } from '../sim/founding';
import { deliveryIntroOn } from '../sim/deliveryIntro';
import type { Sim } from '../sim/sim';

/**
 * 3.29 · İlk oturum kalkanı: brief gereği ilk yol çizimi, ilk sevkiyat ve makbuz anında geçiş reklamı gösterilmez.
 * Öğretici atlanmış olsa da geçerlidir (öğretici bayrağına bağlı değil, oyun durumuna bağlı).
 */
export function firstSessionShield(sim: Sim, receiptPending: boolean): 'founding' | 'first_delivery' | 'receipt' | null {
  if (foundingPhase(sim)) return 'founding';
  if (deliveryIntroOn(sim.state) && sim.state.progress.totalDeliveries === 0) return 'first_delivery';
  if (receiptPending) return 'receipt';
  return null;
}
