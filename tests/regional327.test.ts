import { expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { deserialize, serialize } from '../src/sim/save';
import { applyRoad, placeBuilding, suggestPlacement, tileBlockReason } from '../src/sim/city';
import { foundingRoadExit } from '../src/sim/founding';
import { acceptContract, assignVehicle, generateContract } from '../src/sim/contracts';
import { AIR_DURATION, AIR_FEE, airRevenue, airVsLand, dispatchAir, openAirLink } from '../src/sim/logistics';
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

it.each([7, 99])('seed %s: transfer shipment — truck brings goods into the depot (paid once), the same stock flies out (fee once, paid once, survives mid-flight reload)', seed => {
  let s = founded(seed);
  const depot = s.ownedDepots()[0];
  // Kara bacağı: oyunun kendi üreticisinden depoya normal sözleşme (yalnız hedefi depo olan teklif istenir).
  let inbound = null;
  for (let i = 0; i < 4000 && !inbound; i++) { inbound = generateContract(s, depot.id); if (!inbound) s.step(); }
  expect(inbound).toBeTruthy(); if (!inbound) return;
  const product = inbound.product, before = Math.floor(depot.stock[product] ?? 0);
  expect(acceptContract(s, inbound.id).ok).toBe(true); expect(assignVehicle(s, inbound.id, s.state.vehicles[0].id).ok).toBe(true);
  for (let i = 0; i < 20000 && s.contract(inbound.id)!.status !== 'completed'; i++) s.step();
  const c = s.contract(inbound.id)!; expect(c.status).toBe('completed');
  s = reload(s);
  const d2 = s.building(depot.id)!; expect(Math.floor(d2.stock[product] ?? 0)).toBe(before + c.quantity);
  // Hava bacağı. Fikstür (açıkça): seviye 2 kilidi ve uçuşa yetecek stok tamamlaması; para elle eklenmez.
  s.state.progress.level = Math.max(2, s.state.progress.level);
  d2.stock[product] = Math.max(20, d2.stock[product] ?? 0);
  expect(openAirLink(s, depot.id)).toBe(true); expect(openAirLink(s, depot.id)).toBe(false);
  const choice = airVsLand(s, d2, product); expect(choice.air.reason).toBeNull();
  expect(choice.air.net).toBe(airRevenue(product) - AIR_FEE);
  const stockBefore = d2.stock[product]!;
  expect(dispatchAir(s, depot.id, product)).toBe(true); expect(dispatchAir(s, depot.id, product)).toBe(false);
  expect(s.building(depot.id)!.stock[product]).toBe(stockBefore - 20);
  const t0 = s.state.time;
  while (s.state.time - t0 < AIR_DURATION / 2) s.step();
  s = reload(s); // uçuş ortasında kaydet/yükle
  expect(s.state.logistics!.flights.filter(f => !f.paid)).toHaveLength(1);
  while (s.state.time - t0 < AIR_DURATION + 5) s.step();
  s = reload(s); for (let i = 0; i < 50; i++) s.step();
  expect(s.state.logistics!.completed).toBe(1); expect(s.state.logistics!.revenue).toBe(airRevenue(product));
});

it('air-vs-land never invents a land buyer: without an open contract from this depot, land is null', () => {
  const s = founded(7), d = s.ownedDepots()[0];
  s.state.contracts = s.state.contracts.filter(c => c.sourceId !== d.id);
  expect(airVsLand(s, d, 'processed_food').land).toBeNull();
});
