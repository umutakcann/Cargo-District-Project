import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { acceptContract, canAssign } from '../src/sim/contracts';
import { buyVehicle } from '../src/sim/fleet';
import { serialize, deserialize } from '../src/sim/save';
import { VEHICLE_DELIVERY_SEC } from '../src/config/balance';

// 3.15: satın alınan araç teslim süresi dolana kadar görev alamaz; eski kayıttaki (readyAt yok) araç hazırdır.
describe('3.15 araç teslim süresi', () => {
  it('yeni araç teslim süresinde görev alamaz, süre dolunca alır; süre kayıttan geçer', () => {
    const sim = Sim.newGame(7);
    sim.state.cash = 100000; // İŞARETLİ test kısayolu: para ekleme
    const depot = sim.state.buildings.find((b) => b.kind === 'depot' && b.owned)!;
    expect(buyVehicle(sim, 'van', depot.id).ok).toBe(true);
    const v = sim.state.vehicles[sim.state.vehicles.length - 1];
    expect(v.readyAt).toBeCloseTo(sim.state.time + VEHICLE_DELIVERY_SEC.van);
    const c = sim.state.contracts.find((k) => k.status === 'open')!;
    expect(acceptContract(sim, c.id).ok).toBe(true);
    const early = canAssign(sim, c, v);
    expect(early.ok).toBe(false);
    const loaded = deserialize(serialize(sim));
    expect(loaded.ok).toBe(true);
    if (loaded.ok) expect(loaded.sim.state.vehicles.find((x) => x.id === v.id)!.readyAt).toBeCloseTo(v.readyAt!);
    sim.state.time = v.readyAt! + 1; // İŞARETLİ test kısayolu: zaman ilerletme
    expect(canAssign(sim, c, v).ok).toBe(true);
    delete v.readyAt; // eski kayıt
    expect(canAssign(sim, c, v).ok).toBe(true);
  });
});
