import type { Contract, Vehicle } from './types';
/** Read-only projection. A vehicle can have moved to another job since this contract finished. */
export function shipmentJourney(c: Contract, vehicle?: Vehicle) {
  const active = c.status === 'accepted' || c.status === 'in_transit';
  const v = active && vehicle?.contractId === c.id ? vehicle : undefined;
  const stage = c.status === 'completed' ? 'complete'
    : c.status === 'failed' || c.status === 'expired' ? 'closed'
    : v?.state === 'no_route' ? 'blocked'
    : v?.waitingForDock ? 'queue'
    : v?.state === 'loading' ? 'loading'
    : v?.state === 'unloading' ? 'unloading'
    : v?.state === 'to_delivery' ? 'travel'
    : v?.state === 'to_pickup' || v?.state === 'returning' ? 'pickup'
    : 'assign';
  return { stage, vehicle: v, delivered: Math.max(0, c.delivered), quantity: c.quantity,
    remaining: Math.max(0, c.quantity - c.delivered),
    onboard: v?.cargoProduct === c.product ? v.cargo : 0 } as const;
}
