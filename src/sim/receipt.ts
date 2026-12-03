import type { Contract } from './types';

/** Recorded amounts, not a fresh estimate. Return travel can still add to actualCost. */
export function contractReceipt(c: Contract) {
  const payment = c.status === 'completed' && !c.internal ? Math.min(c.payment, c.actualRevenue) : 0;
  const bonus = c.status === 'completed' && !c.internal ? Math.max(0, c.actualRevenue - payment) : 0;
  const penalty = c.status === 'failed' ? c.penalty : 0;
  return { payment, bonus, cost: c.actualCost, penalty, net: c.actualRevenue - c.actualCost - penalty };
}
