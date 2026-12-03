import { warehouseForkPose } from '../src/render/warehouseMotion';
import { warehouseRackSlots } from '../src/render/warehouseStock';
import { describe, expect, it } from 'vitest';
import { blankContract, Sim } from '../src/sim/sim';
import { activeDepotHandling, depotCargoAction, depotJobs, dispatchFromDepot, prioritizeDepotVehicle } from '../src/sim/depotControl';
import { createVehicle, tickVehicles } from '../src/sim/fleet';
import { deserialize, serialize } from '../src/sim/save';

function fixture() {
  const sim = Sim.newGame(), depot = sim.ownedDepots()[0], vehicle = sim.state.vehicles[0];
  const market = sim.state.buildings.find(b => b.kind === 'market' && sim.isUnlocked(b))!;
  depot.stock.processed_food = 30;
  const job = blankContract({ id: 'depot-test', sourceId: depot.id, destId: market.id,
    product: 'processed_food', quantity: 8, payment: 200, penalty: 20,
    durationHours: 20, createdAt: 0, expiresAt: 1000, routeTiles: sim.routeTiles(depot.access, market.access) });
  sim.state.contracts.push(job);
  return { sim, depot, vehicle, job };
}

describe('depot control', () => {
  it('dispatches the selected job once and survives a reload', () => {
    const { sim, depot, vehicle, job } = fixture();
    expect(depotJobs(sim, depot)).toContain(job);
    expect(dispatchFromDepot(sim, depot.id, job.id, vehicle.id).ok).toBe(true);
    expect(dispatchFromDepot(sim, depot.id, job.id, vehicle.id).ok).toBe(false);
    expect(depot.reserved.processed_food).toBe(8);
    const loaded = deserialize(serialize(sim));
    if (!loaded.ok) throw Error(loaded.error);
    expect(loaded.sim.vehicle(vehicle.id)?.contractId).toBe(job.id);
    for (let i = 0; i < 3000 && !loaded.sim.contract(job.id)?.paid; i++) loaded.sim.step();
    expect(loaded.sim.contract(job.id)?.status).toBe('completed');
    expect(loaded.sim.building(depot.id)?.stock.processed_food).toBe(22);
  });

  it('rejects an unavailable vehicle without accepting the job or reserving stock', () => {
    const { sim, depot, vehicle, job } = fixture();
    vehicle.readyAt = 50;
    expect(dispatchFromDepot(sim, depot.id, job.id, vehicle.id).ok).toBe(false);
    expect(job.status).toBe('open');
    expect(depot.reserved.processed_food ?? 0).toBe(0);
  });

  it('promotes a waiting vehicle without interrupting loading and uses the new order at the next free bay', () => {
    const { sim, depot, vehicle } = fixture();
    const a = createVehicle(sim, 'van', depot), b = createVehicle(sim, 'van', depot);
    sim.state.vehicles.push(a, b);
    // Fixture: occupied bay and two trucks waiting on already-started loading actions.
    for (const v of [vehicle, a, b]) {
      v.targetBuildingId = depot.id; v.state = 'loading'; v.actionTimer = 4;
      v.waitingForDock = v !== vehicle;
    }
    depot.dockUsers = [vehicle.id]; depot.dockQueue = [a.id, b.id];
    expect(prioritizeDepotVehicle(sim, depot.id, vehicle.id).ok).toBe(false);
    expect(prioritizeDepotVehicle(sim, depot.id, b.id).ok).toBe(true);
    expect(activeDepotHandling(sim, depot).map(v => v.id)).toEqual([vehicle.id]);
    expect(depot.dockQueue).toEqual([b.id, a.id]);
    vehicle.state = 'idle'; depot.dockUsers = [];
    tickVehicles(sim, .1);
    expect(activeDepotHandling(sim, depot).map(v => v.id)).toEqual([b.id]);
    expect(depot.dockQueue).toEqual([a.id]);
    expect(a.waitingForDock).toBe(true);
  });
});

it('incoming cargo stays off the shelves until the real unload finishes', () => {
  const { sim, depot, vehicle } = fixture();
  const processor = sim.state.buildings.find(b => b.kind === 'processor')!;
  processor.stock.processed_food = 50;
  depot.stock.processed_food = 0;
  depot.stock.materials = 0;
  const job = blankContract({ id: 'inbound-test', sourceId: processor.id, destId: depot.id,
    product: 'processed_food', quantity: 12, payment: 200, penalty: 20,
    durationHours: 20, createdAt: 0, expiresAt: 1000, routeTiles: sim.routeTiles(processor.access, depot.access) });
  sim.state.contracts.push(job);
  expect(dispatchFromDepot(sim, depot.id, job.id, vehicle.id).ok).toBe(true);
  expect(depot.incoming).toBe(12);
  expect(warehouseRackSlots(depot.stock, sim.depotStorage(depot), 36)).toEqual([]);
  for (let i = 0; i < 3000 && vehicle.state !== 'unloading'; i++) sim.step();
  expect(activeDepotHandling(sim, depot)).toContain(vehicle);
  const cargo = depotCargoAction(sim, vehicle);
  expect(cargo).toMatchObject({ product: 'processed_food', units: 10, phase: 'unloading' });
  expect(warehouseRackSlots(depot.stock, sim.depotStorage(depot), 36)).toEqual([]);
  for (let i = 0; i < 3000 && vehicle.state === 'unloading'; i++) sim.step();
  expect(depot.stock.processed_food).toBe(10);
  expect(depot.incoming).toBe(2);
  for (let i = 0; i < 3000 && !job.paid; i++) sim.step();
  expect(depot.stock.processed_food).toBe(12);
  expect(depot.incoming).toBe(0);
  const slots = warehouseRackSlots(depot.stock, sim.depotStorage(depot), 36);
  expect(slots.length).toBeGreaterThan(0);
  expect(new Set(slots)).toEqual(new Set(['processed_food']));
});

it('mixed stock stays within the display capacity and representative forklift trips conserve displayed units', () => {
  const slots = warehouseRackSlots({ raw_food: 20, goods: 55, materials: 25 }, 100, 36);
  expect(slots).toHaveLength(36);
  expect(new Set(slots)).toEqual(new Set(['raw_food', 'goods', 'materials']));
  const loads = [.12, .45, .79].map(p => warehouseForkPose(p, 'loading', 0, 19, 20));
  expect(loads.every(p => p.loaded)).toBe(true);
  expect(loads.reduce((sum, p) => sum + p.units, 0)).toBe(19);
});
