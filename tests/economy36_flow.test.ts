import { describe, expect, it } from 'vitest';
import { accrueOffline, markSeen, offlineRatePerHour } from '../src/sim/offline';
import { refreshOrders, orderProgress } from '../src/sim/orders';
import { OFFLINE } from '../src/config/balance';
import { Sim } from '../src/sim/sim';
import { SIM_DT, SIM_SECONDS_PER_DAY } from '../src/config/balance';
import { BUILDS, type BuildDefId } from '../src/config/city';
import { applyRoad, placeBuilding, type Rot } from '../src/sim/city';
import { createLine } from '../src/sim/lines';
import type { Point } from '../src/sim/types';

function run(sim: Sim, seconds: number, until?: () => boolean) {
  for (let i = 0; i < Math.round(seconds / SIM_DT); i++) {
    sim.step();
    if (until?.()) return true;
  }
  return false;
}

/** Başlangıç parselinde dikey yol; doğusunda (giriş batıda) ve batısında (giriş doğuda) yerler. */
function setup() {
  const sim = Sim.newGame();
  sim.state.cash = 200_000;
  sim.state.chapter.completed = true;
  const p = sim.map.parcels.find((x) => x.starter)!;
  const n = sim.map.size;
  let Y = -1;
  for (let y = p.y0; y <= p.y1; y++) if (sim.map.tiles[y * n + 6] === 'road') Y = y;
  const dir = Y + 9 <= p.y1 ? 1 : -1;
  expect(applyRoad(sim, { x: 6, y: Y }, { x: 6, y: Y + dir * 9 }, 'local').ok).toBe(true);
  sim.undo = null;
  const row = (k: number, h = 2) => (dir === 1 ? Y + k : Y - k - h + 1);
  const E = (k: number, h = 2): Point => ({ x: 7, y: row(k, h) });
  const W = (k: number, h = 2): Point => ({ x: 4, y: row(k, h) });
  return { sim, E, W, Y, dir };
}

function build(sim: Sim, def: BuildDefId, at: Point, rot: Rot) {
  const r = placeBuilding(sim, def, at.x, at.y, rot);
  expect(r.ok, JSON.stringify(r)).toBe(true);
  const b = sim.building(r.id!)!;
  const con = b.construction!;
  con.delivered = con.required;
  con.phase = 'frame';
  con.phaseTime = BUILDS[con.def].frameSec;
  // malzeme sevkiyatlarını iptal et (testte inşaat anında biter)
  for (const c of sim.state.contracts) if (c.destId === b.id && (c.status === 'accepted' || c.status === 'in_transit')) { c.status = 'expired'; c.reservedRemaining = 0; }
  for (const d of sim.state.buildings) d.reserved = {};
  sim.step();
  expect(b.construction).toBeUndefined();
  return b;
}

/** İki konut + market (batıda) + market için bir araç */
function neighborhood() {
  const s = setup();
  const h1 = build(s.sim, 'house', s.E(1), 3);
  const h2 = build(s.sim, 'house', s.E(4), 3);
  const m = build(s.sim, 'market', s.W(1), 1);
  return { ...s, h1, h2, m };
}


/**
 * 3.6 akış testi: gerçek hat + gerçek simülasyon (inşaat anında biter — KISAYOL, paket1.test.ts ile aynı kurulum).
 * Çevrimdışı ortalama gerçek gün sonlarından oluşur; hat seferleri günlük siparişi gerçekten ilerletir.
 */
describe('3.6 akış: gerçek hat', () => {
  it('3 oyun günü: pasif ortalama oluşur, 8 saatlik teklif 2 günlük pasif neti aşmaz, hat siparişi ilerler', () => {
    const { sim, m } = neighborhood();
    const depot = sim.ownedDepots()[0];
    depot.stock.processed_food = 120; // KISAYOL: depo stoğu doğrudan verildi
    const v = sim.state.vehicles[0];
    const r = createLine(sim, { sourceId: depot.id, destId: m.id, product: 'processed_food', vehicleId: v.id, maxLoad: 10, targetStock: 40, minLoad: 5 });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    refreshOrders(sim, '2026-11-01');
    const lineOrder = sim.state.orders.list.find((o) => o.kind === 'line_trips');
    const days: number[] = [];
    for (let d = 0; d < 3; d++) {
      run(sim, SIM_SECONDS_PER_DAY);
      if (depot.stock.processed_food! < 60) depot.stock.processed_food = 120; // KISAYOL: stok tazeleme
      days.push(Math.round(sim.state.offline.avgPassive ?? -1));
    }
    const avg = sim.state.offline.avgPassive!;
    // eslint-disable-next-line no-console
    console.log('[3.6 ölçüm] pasif ortalama gün sonları:', days, 'saatlik:', Math.round(offlineRatePerHour(sim)), 'hat seferi:', sim.state.lines[0].trips, 'market satış sayacı:', Math.round(sim.state.orders.totals.sales));
    expect(avg).toBeGreaterThan(0);
    expect(sim.state.lines[0].trips).toBeGreaterThan(3);
    if (lineOrder) expect(orderProgress(sim, lineOrder).cur).toBeGreaterThan(0);
    markSeen(sim, 0);
    const offer = accrueOffline(sim, 24 * 3_600_000);
    expect(offer).toBeGreaterThan(0);
    expect(offer).toBeLessThanOrEqual(Math.ceil(avg * OFFLINE.dayShare * OFFLINE.capHours));
    expect(offer).toBeLessThanOrEqual(Math.ceil(avg * 2));
  });
});
