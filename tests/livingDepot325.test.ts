import { expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { deserialize, serialize } from '../src/sim/save';
import { applyRoad, placeBuilding, suggestPlacement, tileBlockReason, siteInbound } from '../src/sim/city';
import { foundingRoadExit } from '../src/sim/founding';
import { acceptContract, assignVehicle } from '../src/sim/contracts';
import { shipmentTrace } from '../src/sim/journey';
import type { Point } from '../src/sim/types';

function reload(s: Sim) { const r = deserialize(serialize(s)); if (!r.ok) throw Error(r.error); return r.sim; }
function founded(seed: number) {
  const s = Sim.newGameFounding(seed), p = suggestPlacement(s, 'depot')!;
  expect(placeBuilding(s, 'depot', p.x, p.y, p.rot).ok).toBe(true);
  const a = s.ownedDepots()[0].access, b = foundingRoadExit(s)!, n = s.map.size, key = (q: Point) => q.y * n + q.x;
  const prev = new Map<number, Point | null>([[key(a), null]]), q = [a];
  for (let h = 0; h < q.length && !prev.has(key(b)); h++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const p2 = { x: q[h].x + dx, y: q[h].y + dy };
    if (prev.has(key(p2)) || (key(p2) !== key(b) && tileBlockReason(s, p2.x, p2.y, true))) continue;
    prev.set(key(p2), q[h]); q.push(p2);
  }
  for (let p2: Point | null = b; p2; p2 = prev.get(key(p2)) ?? null) if (s.map.tiles[key(p2)] !== 'road') expect(applyRoad(s, p2, p2, 'local').ok).toBe(true);
  return s;
}

it.each([7, 99])('seed %s: 16 units on a 10-unit van run as one shipment id in two trips (10 then 6) and resume from a mid-trip save', seed => {
  let s = founded(seed);
  const c0 = s.state.contracts.find(c => c.status === 'open' && !c.internal)!;
  // Test fikstürü (açıkça): miktar 16'ya çekilir ve kaynakta 16 birim olması sağlanır; ödeme/para değiştirilmez.
  c0.quantity = 16; const src = s.building(c0.sourceId)!; src.stock[c0.product] = Math.max(16, src.stock[c0.product] ?? 0);
  expect(acceptContract(s, c0.id).ok).toBe(true);
  const vid = s.state.vehicles[0].id; expect(assignVehicle(s, c0.id, vid).ok).toBe(true);
  const loads: number[] = []; let lastLoaded = 0, reloaded = false, sawTrip2 = false;
  for (let i = 0; i < 20000; i++) {
    const c = s.contract(c0.id)!; if (c.status === 'completed') break;
    const tr = shipmentTrace(s, c), v = s.vehicle(vid)!;
    expect(v.cargo).toBeLessThanOrEqual(10);
    if (tr.cargoMoving) expect(tr.onboard).toBeGreaterThan(0);            // "yolda" yalnız yük varken
    if (tr.onboard === 0) expect(tr.steps.find(x => x.step === 'travel')!.state).not.toBe('active');
    if (c.loaded > lastLoaded) { loads.push(c.loaded - lastLoaded); lastLoaded = c.loaded; }
    expect(tr.trip).toBe(c.delivered >= 10 ? 2 : 1); expect(tr.trips).toBe(2);
    if (tr.trip === 2 && tr.onboard > 0 && !reloaded) { expect(tr.onboard).toBe(6); s = reload(s); reloaded = true; sawTrip2 = true; continue; }
    s.step();
  }
  const done = s.contract(c0.id)!;
  expect(done.status).toBe('completed'); expect(done.delivered).toBe(16); expect(loads).toEqual([10, 6]);
  expect(sawTrip2).toBe(true); expect(shipmentTrace(s, done).steps.every(x => x.state === 'done' || x.step === 'unload')).toBe(true);
});

it('trace marks the stock step blocked when the source lacks the units for the next trip', () => {
  const s = founded(7), c = s.state.contracts.find(c => c.status === 'open' && !c.internal)!;
  expect(acceptContract(s, c.id).ok).toBe(true);
  s.building(c.sourceId)!.stock[c.product] = 0; // fikstür: kaynak stoğu boşaltıldı
  const tr = shipmentTrace(s, c);
  expect(tr.stockShort).toBe(true); expect(tr.steps[0]).toEqual({ step: 'stock', state: 'blocked' });
});

it('site activity never reports materials on the road while the assigned vehicle is empty', () => {
  const s = founded(7), p = suggestPlacement(s, 'house')!;
  const r = placeBuilding(s, 'house', p.x, p.y, p.rot); expect(r.ok).toBe(true);
  const site = s.building(r.id!)!, v = s.state.vehicles[0];
  const supply = s.state.contracts.find(c => c.internal && c.destId === site.id && c.status === 'accepted')!;
  expect(supply).toBeTruthy(); expect(assignVehicle(s, supply.id, v.id).ok).toBe(true);
  let sawEmpty = false, sawLoaded = false;
  for (let i = 0; i < 6000 && !(sawEmpty && sawLoaded); i++) {
    const inb = siteInbound(s, site), vv = s.vehicle(v.id)!;
    expect(inb.onboard).toBe(vv.contractId === supply.id && vv.cargoProduct === supply.product ? vv.cargo : 0);
    if (inb.assigned && inb.onboard === 0) sawEmpty = true; if (inb.onboard > 0) sawLoaded = true;
    s.step();
  }
  expect(sawEmpty && sawLoaded).toBe(true);
});
