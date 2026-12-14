import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { acceptContract, canAssign, generateContract } from '../src/sim/contracts';
import { buyVehicle } from '../src/sim/fleet';
import { contractNet, filterContracts, filterVehicles, jobLength, NEAR_TILES, NO_FILTER, planBatchAssign, productsIn, SHORT_JOB_HOURS, vehicleGroup } from '../src/game/cardView';

function city(n = 12) {
  const sim = Sim.newGame(11);
  sim.state.cash = 200000;
  sim.state.progress.level = 6;
  const out = [];
  for (let i = 0; i < n * 3 && out.length < n; i++) { const c = generateContract(sim); if (c) out.push(c); }
  return { sim, list: out };
}

describe('UI-3 · sözleşme kartları', () => {
  it('tek net satırı: açık işte önerilen araçla tahmin, biten işte gerçekleşen, iç sevkiyatta yok', () => {
    const { sim, list } = city(4);
    const c = list[0];
    expect(contractNet(sim, c)).not.toBeNull();
    const done = { ...c, status: 'completed' as const, actualRevenue: 900, actualCost: 300 };
    expect(contractNet(sim, done)).toBe(600);
    const failed = { ...c, status: 'failed' as const, actualRevenue: 0, actualCost: 100, penalty: 250 };
    expect(contractNet(sim, failed)).toBe(-350);
    expect(contractNet(sim, { ...c, internal: true })).toBeNull();
    expect(jobLength({ ...c, durationHours: SHORT_JOB_HOURS })).toBe('short');
    expect(jobLength({ ...c, durationHours: SHORT_JOB_HOURS + 1 })).toBe('long');
  });

  it('süzgeçler: ürün, yakın/uzak, kârlı; hepsi kapalıyken liste aynı', () => {
    const { sim, list } = city(12);
    expect(filterContracts(sim, list, NO_FILTER)).toEqual(list);
    for (const p of productsIn(list)) expect(filterContracts(sim, list, { ...NO_FILTER, product: p }).every((c) => c.product === p)).toBe(true);
    const near = filterContracts(sim, list, { ...NO_FILTER, dist: 'near' });
    const far = filterContracts(sim, list, { ...NO_FILTER, dist: 'far' });
    expect(near.every((c) => c.routeTiles <= NEAR_TILES)).toBe(true);
    expect(near.length + far.length).toBe(list.length);
    expect(filterContracts(sim, list, { ...NO_FILTER, profit: 'gain' }).every((c) => (contractNet(sim, c) ?? 0) > 0)).toBe(true);
  });

  it('kabul ölçütü: 50 sözleşmede süzgeç 100 ms altında', () => {
    const { sim, list } = city(50);
    const big = list.length >= 50 ? list : Array.from({ length: 50 }, (_, i) => list[i % list.length]);
    filterContracts(sim, big, { product: 'all', dist: 'near', profit: 'gain' }); // ısınma (yol önbelleği)
    const t0 = performance.now();
    filterContracts(sim, big, { product: big[0].product, dist: 'all', profit: 'gain' });
    expect(performance.now() - t0).toBeLessThan(100);
  });
});

describe('UI-3 · filo: süzgeç ve toplu atama', () => {
  function withJobs() {
    const { sim, list } = city(6);
    const depot = sim.ownedDepots()[0];
    for (let i = 0; i < 3; i++) expect(buyVehicle(sim, 'van', depot.id).ok).toBe(true);
    for (const v of sim.state.vehicles) v.readyAt = undefined;
    const accepted = list.filter((c) => acceptContract(sim, c.id).ok).slice(0, 2);
    return { sim, accepted };
  }

  it('gruplar: boşta / işte / hatta', () => {
    const { sim } = withJobs();
    const [a, b] = sim.state.vehicles;
    b.lineId = 'L1';
    expect(vehicleGroup(a)).toBe('idle');
    expect(vehicleGroup(b)).toBe('line');
    expect(filterVehicles(sim.state.vehicles, 'line')).toEqual([b]);
    expect(filterVehicles(sim.state.vehicles, 'all').length).toBe(sim.state.vehicles.length);
  });

  it('plan: her araç tek işe, her atama canAssign ile geçerli, en acil iş önce', () => {
    const { sim, accepted } = withJobs();
    expect(accepted.length).toBeGreaterThan(0);
    const ids = sim.state.vehicles.map((v) => v.id);
    const plan = planBatchAssign(sim, ids);
    expect(plan.length).toBe(Math.min(accepted.length, ids.length));
    expect(new Set(plan.map((p) => p.vehicleId)).size).toBe(plan.length);
    for (const p of plan) expect(canAssign(sim, sim.contract(p.contractId)!, sim.vehicle(p.vehicleId)!).ok).toBe(true);
    const dl = plan.map((p) => sim.contract(p.contractId)!.deadline ?? Infinity);
    expect([...dl].sort((x, y) => x - y)).toEqual(dl);
    // plan simülasyonu değiştirmez
    expect(sim.state.contracts.filter((c) => c.vehicleId).length).toBe(0);
  });

  it('seçilmeyen veya hatta olan araç plana girmez', () => {
    const { sim } = withJobs();
    const [a, b] = sim.state.vehicles;
    b.lineId = 'L1';
    const plan = planBatchAssign(sim, [a.id, b.id]);
    expect(plan.every((p) => p.vehicleId === a.id)).toBe(true);
    expect(plan.length).toBeLessThanOrEqual(1);
  });
});
