import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { acceptContract, assignVehicle, failContract } from '../src/sim/contracts';
import { buyVehicle } from '../src/sim/fleet';
import { checkDepotPlacement, placeDepot } from '../src/sim/build';
import { serialize, deserialize } from '../src/sim/save';
import { generateWorld } from '../src/sim/world';
import { DEPOT, SIM_DT, SIM_SECONDS_PER_DAY, VEHICLE_TYPES, type ProductId } from '../src/config/balance';
import type { Contract } from '../src/sim/types';

function run(sim: Sim, seconds: number, until?: () => boolean) {
  const steps = Math.round(seconds / SIM_DT);
  for (let i = 0; i < steps; i++) {
    sim.step();
    if (until?.()) return true;
  }
  return false;
}

/** Ürün toplamı: binalardaki stok + araçlardaki yük + tasfiye edilen (sistemden çıkan). */
function productTotal(sim: Sim, p: ProductId) {
  const s = sim.state;
  const inBuildings = s.buildings.reduce((a, b) => a + (b.stock[p] ?? 0), 0);
  const inVehicles = s.vehicles.reduce((a, v) => a + (v.cargoProduct === p ? v.cargo : 0), 0);
  return inBuildings + inVehicles;
}

function starter(sim: Sim, product: ProductId = 'raw_food'): Contract {
  return sim.state.contracts.find((c) => c.product === product && c.status === 'open')!;
}

describe('harita üretimi', () => {
  it('aynı seed aynı haritayı üretir', () => {
    const a = generateWorld(42);
    const b = generateWorld(42);
    expect(a.map.tiles).toEqual(b.map.tiles);
    expect(a.buildings.map((x) => [x.kind, x.x, x.y])).toEqual(b.buildings.map((x) => [x.kind, x.x, x.y]));
  });
  it('her binanın yol bağlantısı vardır ve tümü birbirine ulaşabilir', () => {
    const sim = Sim.newGameClassic(7);
    const depot = sim.ownedDepots()[0];
    // doğu mahallesi ve köprü projesi köprü tamamlanana kadar bilerek bağlantısızdır (bkz. chapter.test)
    for (const b of sim.state.buildings.filter((x) => !x.district && x.kind !== 'bridge')) {
      expect(sim.map.tiles[b.access.y * sim.map.size + b.access.x]).toBe('road');
      expect(Number.isFinite(sim.routeTiles(depot.access, b.access))).toBe(true);
    }
  });
});

describe('uçtan uca lojistik döngüsü', () => {
  it('kabul → atama → yükleme → teslim → ödeme → araç yeniden kullanılabilir', () => {
    const sim = Sim.newGame();
    const c = starter(sim);
    const v = sim.state.vehicles[0];
    expect(acceptContract(sim, c.id).ok).toBe(true);
    expect(assignVehicle(sim, c.id, v.id).ok).toBe(true);
    const states = new Set<string>();
    const cashBefore = sim.state.cash;
    const done = run(sim, 300, () => {
      states.add(v.state);
      return c.status === 'completed';
    });
    expect(done).toBe(true);
    for (const st of ['to_pickup', 'loading', 'to_delivery', 'unloading']) expect(states.has(st)).toBe(true);
    expect(c.delivered).toBe(c.quantity);
    expect(c.paid).toBe(true);
    expect(sim.state.cash).toBeGreaterThan(cashBefore);
    // ilk teslimat 1× hızda 2 dakikadan kısa sürmeli (sim-saniye = gerçek saniye)
    expect(sim.state.time).toBeLessThan(120);
    run(sim, 200, () => v.state === 'idle');
    expect(v.state).toBe('idle');
    expect(v.contractId).toBeNull();
    const next = sim.state.contracts.find((x) => x.status === 'open' && sim.available(sim.building(x.sourceId)!, x.product) >= x.quantity)!;
    expect(acceptContract(sim, next.id).ok).toBe(true);
    expect(assignVehicle(sim, next.id, v.id).ok).toBe(true);
  });

  it('çok seferli sözleşmede teslimat miktarı sözleşmeyi aşmaz ve ödeme tek seferdir', () => {
    const sim = Sim.newGame();
    const c = starter(sim, 'processed_food'); // 20 birim, panelvan 10 → 2 sefer
    const v = sim.state.vehicles[0];
    acceptContract(sim, c.id);
    assignVehicle(sim, c.id, v.id);
    let paidCount = 0;
    let wasPaid = false;
    run(sim, 600, () => {
      if (c.paid && !wasPaid) { paidCount++; wasPaid = true; }
      expect(c.delivered).toBeLessThanOrEqual(c.quantity);
      return false;
    });
    expect(c.status).toBe('completed');
    expect(paidCount).toBe(1);
    expect(sim.state.today.byCategory.contract).toBe(c.payment);
  });
});

describe('stok korunumu', () => {
  it('taşıma sırasında ürün yoktan var olmaz, stok/yük negatif olmaz', () => {
    const sim = Sim.newGame();
    const c = starter(sim);
    // üretim/tüketim etkisini dışlamak için ham gıda yalnızca çiftlikte üretilir, işleme tesisinde tüketilir.
    // Bu yüzden korunumu taşınan miktar üzerinden doğrularız: kaynaktan çıkan = araçta + hedefe giren.
    const src = sim.building(c.sourceId)!;
    const dst = sim.building(c.destId)!;
    acceptContract(sim, c.id);
    assignVehicle(sim, c.id, sim.state.vehicles[0].id);
    const v = sim.state.vehicles[0];
    run(sim, 300, () => {
      for (const b of sim.state.buildings) for (const val of Object.values(b.stock)) expect(val!).toBeGreaterThanOrEqual(-1e-9);
      for (const b of sim.state.buildings) for (const val of Object.values(b.reserved)) expect(val!).toBeGreaterThanOrEqual(0);
      expect(v.cargo).toBeGreaterThanOrEqual(0);
      expect(v.cargo).toBeLessThanOrEqual(VEHICLE_TYPES[v.type].capacity);
      expect(c.loaded).toBe(c.delivered + v.cargo);
      return c.status === 'completed';
    });
    expect(c.loaded).toBe(c.quantity);
    expect(src).toBeDefined();
    expect(dst).toBeDefined();
  });

  it('depo hedefli taşımada toplam ürün korunur (üretimsiz depo)', () => {
    const sim = Sim.newGameClassic();
    const depot = sim.ownedDepots()[0];
    const factory = sim.state.buildings.find((b) => b.kind === 'factory')!;
    factory.stock.goods = 140;
    const c = sim.state.contracts.find((x) => x.product === 'goods')!;
    // sözleşmeyi depoya yönlendir
    c.destId = depot.id;
    c.quantity = 20;
    c.routeTiles = sim.routeTiles(factory.access, depot.access);
    acceptContract(sim, c.id);
    expect(depot.incoming).toBe(20);
    assignVehicle(sim, c.id, sim.state.vehicles[0].id);
    run(sim, 400, () => c.status === 'completed');
    expect(c.status).toBe('completed');
    expect(depot.stock.goods).toBe(20);
    expect(depot.incoming).toBe(0);
    expect(c.loaded).toBe(20);
    expect(factory.reserved.goods ?? 0).toBe(0);
  });

  it('aynı stok iki sözleşmeye ayrılamaz', () => {
    const sim = Sim.newGame();
    const farm = sim.state.buildings.find((b) => b.kind === 'farm')!;
    farm.stock.raw_food = 25;
    const c = starter(sim);
    c.quantity = 20;
    const dup: Contract = { ...c, id: 'dup', quantity: 20 };
    sim.state.contracts.push(dup);
    expect(acceptContract(sim, c.id).ok).toBe(true);
    const r = acceptContract(sim, 'dup');
    expect(r.ok).toBe(false);
    expect(farm.reserved.raw_food).toBe(20);
  });
});

describe('başarısızlık', () => {
  it('başarısız sözleşme rezervasyonu temizler, ceza keser, aracı serbest bırakır', () => {
    const sim = Sim.newGame();
    const c = starter(sim, 'processed_food');
    const v = sim.state.vehicles[0];
    const src = sim.building(c.sourceId)!;
    acceptContract(sim, c.id);
    assignVehicle(sim, c.id, v.id);
    // ilk yükü alana kadar çalıştır
    run(sim, 200, () => v.state === 'to_delivery');
    expect(v.cargo).toBeGreaterThan(0);
    const cash = sim.state.cash;
    const rep = sim.state.reputation;
    failContract(sim, c);
    expect(c.status).toBe('failed');
    expect(src.reserved.processed_food ?? 0).toBe(0);
    expect(c.reservedRemaining).toBe(0);
    expect(v.cargo).toBe(0);
    expect(c.liquidated).toBeGreaterThan(0);
    expect(v.contractId).toBeNull();
    expect(sim.state.cash).toBe(cash - c.penalty);
    expect(sim.state.reputation).toBeLessThan(rep);
    run(sim, 200, () => v.state === 'idle');
    expect(v.state).toBe('idle');
    failContract(sim, c); // ikinci kez çağrı etkisiz
    expect(sim.state.cash).toBeLessThanOrEqual(cash - c.penalty);
  });

  it('süre dolunca sözleşme otomatik başarısız olur', () => {
    const sim = Sim.newGame();
    const c = starter(sim);
    acceptContract(sim, c.id);
    run(sim, c.durationHours * 30 + 1);
    expect(c.status).toBe('failed');
  });
});

describe('ekonomi', () => {
  it('yetersiz parayla satın alma ve inşa engellenir', () => {
    const sim = Sim.newGame();
    sim.state.cash = 100;
    const depot = sim.ownedDepots()[0];
    const n = sim.state.vehicles.length;
    expect(buyVehicle(sim, 'van', depot.id).ok).toBe(false);
    expect(sim.state.vehicles.length).toBe(n);
    expect(sim.state.cash).toBe(100);
  });

  it('yol bağlantısı olmayan veya parsel dışı depo engellenir', () => {
    const sim = Sim.newGameClassic();
    sim.state.cash = 1e6;
    expect(checkDepotPlacement(sim, 0, 0).reason?.k).toBe('r.levelRequired');
    sim.state.progress.level = 3;
    const n = sim.map.size;
    // parsel içinde yola bitişik olmayan bir konum ara
    let blocked = false;
    let placedOk = false;
    for (let y = 0; y < n - 1; y++)
      for (let x = 0; x < n - 1; x++) {
        const r = checkDepotPlacement(sim, x, y);
        if (!r.ok && r.reason?.k === 'r.noRoadAccess') blocked = true;
        if (r.ok && !placedOk) {
          expect(placeDepot(sim, x, y).ok).toBe(true);
          placedOk = true;
        }
      }
    expect(blocked).toBe(true);
    expect(placedOk).toBe(true);
    expect(checkDepotPlacement(sim, 0, 0).ok).toBe(false);
    expect(sim.state.cash).toBe(1e6 - DEPOT.buildCost);
  });

  it('gün sonu sabit giderleri bir kez keser', () => {
    const sim = Sim.newGame();
    const cash = sim.state.cash;
    run(sim, SIM_SECONDS_PER_DAY + 0.05);
    const expected = sim.state.vehicles.length * VEHICLE_TYPES.van.dailyCost + DEPOT.dailyCost;
    expect(sim.state.yesterday.byCategory.daily_vehicle).toBeCloseTo(-sim.state.vehicles.length * VEHICLE_TYPES.van.dailyCost);
    expect(cash - sim.state.cash).toBeCloseTo(expected, 5);
    expect(sim.state.day).toBe(2);
  });

  it('nakit iki gün ekside kalırsa iflas olur ve simülasyon durur', () => {
    const sim = Sim.newGame();
    sim.state.cash = -5000;
    run(sim, SIM_SECONDS_PER_DAY * 2 + 1);
    expect(sim.state.bankrupt).toBe(true);
    const t = sim.state.time;
    sim.step();
    expect(sim.state.time).toBe(t);
  });

  it('hızlandırma: aynı sim süresi aynı sonucu verir (FPS/hızdan bağımsız sabit adım)', () => {
    const a = Sim.newGame();
    const b = Sim.newGame();
    for (const s of [a, b]) {
      const c = starter(s);
      acceptContract(s, c.id);
      assignVehicle(s, c.id, s.state.vehicles[0].id);
    }
    // a: 1× → kare başına 1 adım; b: 4× → kare başına 4 adım. Toplam adım sayısı eşit.
    for (let i = 0; i < 1200; i++) a.step();
    for (let i = 0; i < 300; i++) for (let k = 0; k < 4; k++) b.step();
    expect(a.state.cash).toBeCloseTo(b.state.cash, 6);
    expect(a.state.vehicles[0].pos).toEqual(b.state.vehicles[0].pos);
  });
});

describe('kayıt sistemi', () => {
  it('hareket halindeki araçla kaydet/yükle görevi tutarlı sürdürür ve çoğaltma yapmaz', () => {
    const sim = Sim.newGame();
    const c = starter(sim, 'processed_food');
    const v = sim.state.vehicles[0];
    acceptContract(sim, c.id);
    assignVehicle(sim, c.id, v.id);
    run(sim, 200, () => v.state === 'to_delivery' && v.segProgress > 0.3);
    const json = serialize(sim);
    const loaded = deserialize(json);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const sim2 = loaded.sim;
    // iki kopya aynı şekilde ilerlemeli
    run(sim, 600, () => sim.contract(c.id)!.status === 'completed');
    run(sim2, 600, () => sim2.contract(c.id)!.status === 'completed');
    const c1 = sim.contract(c.id)!;
    const c2 = sim2.contract(c.id)!;
    expect(c2.status).toBe('completed');
    expect(c2.delivered).toBe(c.quantity);
    expect(c1.finishedAt).toBeCloseTo(c2.finishedAt!, 6);
    expect(sim2.state.cash).toBeCloseTo(sim.state.cash, 6);
    // yüklemek ödemeyi tekrarlamaz
    expect(c2.paid).toBe(true);
    expect(productTotal(sim2, 'processed_food')).toBeCloseTo(productTotal(sim, 'processed_food'), 6);
  });

  it('bozuk veya uyumsuz kayıt anlaşılır hata verir', () => {
    expect(deserialize('{bozuk').ok).toBe(false);
    const r = deserialize(JSON.stringify({ version: 99, state: {} }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe('version');
  });
});
