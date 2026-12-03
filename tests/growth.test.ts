import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { acceptContract, assignVehicle, canAccept, canAssign, claimSponsorBonus, recommendVehicleType } from '../src/sim/contracts';
import { ensureGrowth, growthProgress, maxStockOf, recordUnload } from '../src/sim/growth';
import { deserialize, serialize } from '../src/sim/save';
import { BUSINESS_DEFS, DEPOT, GROWTH, SIM_DT } from '../src/config/balance';

function run(sim: Sim, seconds: number, until?: () => boolean) {
  const steps = Math.round(seconds / SIM_DT);
  for (let i = 0; i < steps; i++) {
    sim.step();
    if (until?.()) return true;
  }
  return false;
}

/** Basit açgözlü oyuncu: açık sözleşmeleri kabul eder, boştaki araçları atar. */
function greedyTick(sim: Sim) {
  for (const c of sim.state.contracts.filter((x) => x.status === 'open')) {
    const idle = sim.state.vehicles.filter((v) => v.state === 'idle' && !v.contractId);
    if (!idle.length) break;
    if (!canAccept(sim, c).ok) continue;
    if (sim.state.contracts.filter((x) => x.status === 'accepted' && !x.vehicleId).length >= idle.length) break;
    acceptContract(sim, c.id);
  }
  for (const c of sim.state.contracts.filter((x) => x.status === 'accepted' && !x.vehicleId)) {
    const rec = recommendVehicleType(sim, c);
    const vs = sim.state.vehicles.filter((v) => (v.state === 'idle' || v.state === 'returning') && !v.contractId).sort((a, b) => (a.type === rec ? -1 : 0) - (b.type === rec ? -1 : 0));
    for (const v of vs) if (canAssign(sim, c, v).ok && assignVehicle(sim, c.id, v.id).ok) break;
  }
}

const byGrowth = (sim: Sim, id: string) => sim.state.buildings.find((b) => b.growth?.id === id)!;

describe('teslimatla gelişen işletmeler', () => {
  it('yeni oyunda tam üç işletme gelişebilir: market, atölye, ana depo', () => {
    const sim = Sim.newGame();
    const ids = sim.state.buildings.filter((b) => b.growth).map((b) => b.growth!.id).sort();
    expect(ids).toEqual(['hub', 'market', 'workshop']);
  });

  it('ilerleme yalnızca gerçekten boşaltılan üründen gelir; depo aynı teslimatı bir kez sayar', () => {
    const sim = Sim.newGame();
    const c = sim.state.contracts.find((x) => x.status === 'open' && x.product === 'raw_food')!;
    const w = byGrowth(sim, 'workshop');
    const hub = byGrowth(sim, 'hub');
    expect(c.destId).toBe(w.id);
    const v = sim.state.vehicles[0];
    acceptContract(sim, c.id);
    assignVehicle(sim, c.id, v.id);
    // yolda ve yüklemede ilerleme yok
    run(sim, 6);
    expect(w.growth!.delivered).toBe(0);
    run(sim, 400, () => c.status === 'completed');
    expect(c.status).toBe('completed');
    expect(w.growth!.delivered).toBe(c.quantity);
    expect(hub.growth!.delivered).toBe(c.quantity);
    // yanlış ürün sayılmaz
    const m = byGrowth(sim, 'market');
    recordUnload(sim, m, undefined, 'goods', 50);
    expect(m.growth!.delivered).toBe(0);
  });

  it('hedefe ulaşınca bir kez gelişir: olay tek, ad değişir, etkiler uygulanır', () => {
    const sim = Sim.newGame();
    const w = byGrowth(sim, 'workshop');
    const before = maxStockOf(w);
    recordUnload(sim, w, undefined, 'raw_food', GROWTH.workshop.target - 1);
    expect(w.growth!.stage).toBe(0);
    recordUnload(sim, w, undefined, 'raw_food', 1);
    recordUnload(sim, w, undefined, 'raw_food', 40);
    const ev = sim.drainEvents().game.filter((e) => e.type === 'business_grew');
    expect(ev).toHaveLength(1);
    expect(w.growth!.stage).toBe(1);
    expect(w.name.k).toBe('growth.workshop.stage1');
    expect(maxStockOf(w)).toBeGreaterThan(before);
    const hub = byGrowth(sim, 'hub');
    const storage = sim.depotStorage(hub), slots = sim.depotFleetSlots(hub);
    recordUnload(sim, hub, hub, 'goods', GROWTH.hub.target);
    expect(sim.depotStorage(hub)).toBe(storage + GROWTH.hub.depotStorage!);
    expect(sim.depotFleetSlots(hub)).toBe(slots + GROWTH.hub.fleetSlots!);
    expect(sim.depotStorage(hub)).toBe(DEPOT.capacityLevels[hub.capacityLevel].storage + 80);
  });

  it('kayıt/yükleme ilerlemeyi korur, gelişimi yeniden tetiklemez, etkileri iki kez uygulamaz', () => {
    const sim = Sim.newGame();
    const m = byGrowth(sim, 'market');
    recordUnload(sim, m, undefined, 'processed_food', GROWTH.market.target + 5);
    sim.drainEvents();
    const stock = maxStockOf(m);
    const r = deserialize(serialize(sim));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const m2 = r.sim.state.buildings.find((b) => b.id === m.id)!;
    expect(m2.growth).toEqual(m.growth);
    expect(maxStockOf(m2)).toBe(stock);
    expect(r.sim.drainEvents().game.filter((e) => e.type === 'business_grew')).toHaveLength(0);
    // iki kez yükle: hâlâ aynı
    const r2 = deserialize(serialize(r.sim));
    expect(r2.ok && maxStockOf(r2.sim.state.buildings.find((b) => b.id === m.id)!)).toBe(stock);
    expect(BUSINESS_DEFS.market.maxStock).toBeLessThan(stock);
  });

  it('reklam bonusu gelişimi ilerletmez', () => {
    const sim = Sim.newGame();
    const c = sim.state.contracts.find((x) => x.status === 'open' && x.product === 'raw_food')!;
    acceptContract(sim, c.id);
    assignVehicle(sim, c.id, sim.state.vehicles[0].id);
    run(sim, 400, () => c.status === 'completed');
    const w = byGrowth(sim, 'workshop');
    const d = w.growth!.delivered;
    claimSponsorBonus(sim, c.id, 'test-reward-1');
    claimSponsorBonus(sim, c.id, 'test-reward-1');
    expect(w.growth!.delivered).toBe(d);
  });

  it('eski kayıtlara (gelişim alanı yok) sıfır ilerlemeyle eklenir', () => {
    const sim = Sim.newGame();
    for (const b of sim.state.buildings) delete b.growth;
    const r = deserialize(serialize(sim));
    expect(r.ok && r.sim.state.buildings.filter((b) => b.growth).length).toBe(3);
    ensureGrowth(sim.state.buildings);
    expect(sim.state.buildings.filter((b) => b.growth).every((b) => b.growth!.delivered === 0)).toBe(true);
  });

  it('denge ölçümü: basit açgözlü oyuncuyla ilk gelişim süresi (1× hızda oyun içi saniye)', () => {
    const sim = Sim.newGame();
    let t = 0;
    let first: { id: string; t: number } | null = null;
    while (t < 30 * 60 && !first) {
      greedyTick(sim);
      run(sim, 1);
      t += 1;
      for (const e of sim.drainEvents().game) if (e.type === 'business_grew' && !first) first = { id: e.growth, t };
    }
    const progress = sim.state.buildings.filter((b) => b.growth).map((b) => `${b.growth!.id}:${growthProgress(b)!.delivered}`);
    console.log(`[denge] ilk gelişim: ${first ? `${first.id} @ ${(first.t / 60).toFixed(1)} dk` : 'yok (30 dk)'} · ${progress.join(' ')}`);
    expect(first).not.toBeNull();
    expect(first!.t).toBeLessThan(15 * 60);
  });
});
