import type { Contract, Vehicle } from './types';
import type { Sim } from './sim';
import { VEHICLE_TYPES } from '../config/balance';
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

/** 3.25 · Tek sevkiyat kimliğinin adım adım izi. Okuma amaçlı; kayda yeni alan yazmaz. */
export type TraceStep = 'stock' | 'reserve' | 'vehicle' | 'load' | 'travel' | 'unload';
export const TRACE_STEPS: TraceStep[] = ['stock', 'reserve', 'vehicle', 'load', 'travel', 'unload'];
export type TraceState = 'done' | 'active' | 'todo' | 'blocked';

export function shipmentTrace(sim: Sim, c: Contract) {
  const j = shipmentJourney(c, c.vehicleId ? sim.vehicle(c.vehicleId) : undefined);
  const v = j.vehicle;
  const type = v?.type ?? c.estimate?.vehicleType ?? 'van';
  const cap = VEHICLE_TYPES[type].capacity;
  const trips = Math.max(1, Math.ceil(c.quantity / cap));
  // Sefer numarası teslim edilen birimden türetilir: 16/10 → 0..9 teslimde 1, 10..15 teslimde 2.
  const trip = j.stage === 'complete' ? trips : Math.min(trips, Math.floor(j.delivered / cap) + 1);
  const thisTrip = j.onboard > 0 ? j.onboard : Math.min(cap, c.reservedRemaining || j.remaining);
  const src = sim.building(c.sourceId);
  const srcStock = Math.floor((src?.stock[c.product] ?? 0) + 1e-9);
  const needNow = Math.min(cap, c.reservedRemaining);
  const stockShort = needNow > 0 && srcStock < needNow && (j.stage === 'assign' || j.stage === 'pickup' || j.stage === 'queue');
  const at: Record<string, number> = { assign: c.status === 'open' ? 1 : 2, pickup: 2, queue: 3, blocked: 2, loading: 3, travel: 4, unloading: 5, complete: 6, closed: 6 };
  const cur = at[j.stage] ?? 0;
  const steps = TRACE_STEPS.map((step, i): { step: TraceStep; state: TraceState } => ({ step,
    state: step === 'stock' && stockShort ? 'blocked'
      : j.stage === 'blocked' && i === 2 ? 'blocked'
      : i < cur ? 'done' : i === cur ? 'active' : 'todo' }));
  return { ...j, id: c.id, cap, trips, trip, thisTrip, srcStock, stockShort, steps,
    /** "Malzeme yolda" yalnız araçta gerçekten yük varken söylenir. */
    cargoMoving: j.onboard > 0 && j.stage === 'travel' };
}
