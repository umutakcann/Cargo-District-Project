import { acceptContract, assignVehicle, canAccept, canAssign, fail, type Check } from './contracts';
import { SIM_SECONDS_PER_GAME_HOUR } from '../config/balance';
import type { Sim } from './sim';
import type { Building, Contract, Vehicle } from './types';

export function depotJobs(sim: Sim, depot: Building) {
  return sim.state.contracts.filter(c => !c.lineId && (c.sourceId === depot.id || c.destId === depot.id)
    && (c.status === 'open' || (c.status === 'accepted' && !c.vehicleId)));
}

export function depotDispatchCheck(sim: Sim, depot: Building, c: Contract, v: Vehicle): Check {
  if (depot.kind !== 'depot' || !depot.owned || (c.sourceId !== depot.id && c.destId !== depot.id)
    || v.homeDepotId !== depot.id || c.lineId) return fail('r.notFound');
  if (c.status === 'open') {
    const check = canAccept(sim, c);
    if (!check.ok) return check;
    return canAssign(sim, { ...c, status: 'accepted', reservedRemaining: c.quantity,
      deadline: sim.state.time + c.durationHours * SIM_SECONDS_PER_GAME_HOUR }, v);
  }
  return canAssign(sim, c, v);
}

export function dispatchFromDepot(sim: Sim, depotId: string, contractId: string, vehicleId: string): Check {
  const depot = sim.building(depotId), job = sim.contract(contractId), vehicle = sim.vehicle(vehicleId);
  if (!depot || !job || !vehicle) return fail('r.notFound');
  const check = depotDispatchCheck(sim, depot, job, vehicle);
  if (!check.ok) return check;
  if (job.status === 'open') {
    const accepted = acceptContract(sim, job.id);
    if (!accepted.ok) return accepted;
  }
  return assignVehicle(sim, job.id, vehicle.id);
}

export function prioritizeDepotVehicle(sim: Sim, depotId: string, vehicleId: string): Check {
  const depot = sim.building(depotId), v = sim.vehicle(vehicleId);
  const slot = depot?.dockQueue.indexOf(vehicleId) ?? -1;
  if (!depot?.owned || depot.kind !== 'depot' || !v?.waitingForDock || v.targetBuildingId !== depot.id || slot < 0)
    return fail('r.notFound');
  if (slot > 0) depot.dockQueue.unshift(...depot.dockQueue.splice(slot, 1));
  return { ok: true };
}

export function activeDepotHandling(sim: Sim, depot: Building) {
  return depot.dockUsers.flatMap(id => {
    const v = sim.vehicle(id);
    return v && v.targetBuildingId === depot.id && !v.waitingForDock
      && (v.state === 'loading' || v.state === 'unloading') ? [v] : [];
  });
}

/** Read the live dock action; do not subtract stock until the simulation finishes it. */
export function depotCargoAction(sim: Sim, v: Vehicle) {
  const c = sim.contract(v.contractId);
  if (!c || v.waitingForDock || (v.state !== 'loading' && v.state !== 'unloading')) return null;
  const phase = v.state;
  const source = sim.building(c.sourceId);
  const limit = phase === 'loading'
    ? Math.min(c.reservedRemaining, Math.floor((source?.stock[c.product] ?? 0) + 1e-9))
    : Math.min(v.cargo, c.quantity - c.delivered);
  const units = Math.max(0, Math.min(v.actionAmount, limit));
  const progress = Math.max(0, Math.min(1, 1 - v.actionTimer / Math.max(.01, v.actionTotal)));
  return { phase, product: c.product, units, progress };
}
