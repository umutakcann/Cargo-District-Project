import { expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { checksum, deserialize, serialize } from '../src/sim/save';
import { applyRoad, placeBuilding, suggestPlacement, tileBlockReason } from '../src/sim/city';
import { foundingRoadExit } from '../src/sim/founding';
import { acceptContract, assignVehicle, generateContract } from '../src/sim/contracts';
import { PORT_OPEN_COST, SHIP_CAP, SHIP_DURATION, SHIP_FEE, STAGE_QTY, openPort, portOpenReason, sail, sailReason, shipPhase, shipRevenue, stageReason, stageToQuay, transferDuration } from '../src/sim/port';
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


it.each([7, 99])('seed %s: port chain — truck fills depot, trucks stage to quay, ship sails once, paid once, survives reloads', seed => {
  let s = founded(seed);
  const depot = s.ownedDepots()[0];
  let inbound = null;
  for (let i = 0; i < 4000 && !inbound; i++) { inbound = generateContract(s, depot.id); if (!inbound) s.step(); }
  expect(inbound).toBeTruthy(); if (!inbound) return;
  const product = inbound.product;
  expect(acceptContract(s, inbound.id).ok).toBe(true); expect(assignVehicle(s, inbound.id, s.state.vehicles[0].id).ok).toBe(true);
  for (let i = 0; i < 20000 && s.contract(inbound.id)!.status !== 'completed'; i++) s.step();
  expect(s.contract(inbound.id)!.status).toBe('completed');
  s = reload(s);
  // Liman kilidi: seviye 2 (fikstür açıkça) — para elle eklenmez, yetmezse açılamaz.
  expect(portOpenReason(s, s.building(depot.id))).toBe(s.level < 2 ? 'ops.needLevel' : s.canAfford(PORT_OPEN_COST) ? null : 'ops.noCash');
  s.state.progress.level = Math.max(2, s.state.progress.level);
  if (!s.canAfford(PORT_OPEN_COST)) { expect(openPort(s, depot.id)).toBe(false); s.state.cash = PORT_OPEN_COST + 500; }
  const cash0 = s.state.cash;
  expect(openPort(s, depot.id)).toBe(true); expect(openPort(s, depot.id)).toBe(false);
  expect(s.state.cash).toBe(cash0 - PORT_OPEN_COST);
  s = reload(s); expect(s.state.port?.depotId).toBe(depot.id);
  const d = s.building(depot.id)!;
  // Gerçek teslim edilen stok + fikstür tamamlaması (geminin asgari yükü için, açıkça).
  d.stock[product] = Math.max(d.stock[product] ?? 0, 30);
  expect(sailReason(s)).toBe('port.lowCargo');
  const st0 = d.stock[product]!;
  expect(stageToQuay(s, product)).toBe(true); expect(stageToQuay(s, product)).toBe(true);
  expect(stageReason(s, product)).toBe('port.busy');
  expect(s.building(depot.id)!.stock[product]).toBe(st0 - 2 * STAGE_QTY);
  const t0 = s.state.time, dur = transferDuration(d);
  while (s.state.time - t0 < dur / 2) s.step();
  s = reload(s); // kamyon rıhtım yolundayken
  expect(s.state.port!.transfers).toHaveLength(2);
  while (s.state.time - t0 < dur + 1) s.step();
  expect(s.state.port!.quay[product]).toBe(2 * STAGE_QTY);
  const cash1 = s.state.cash;
  expect(sail(s)).toBe(true); expect(sail(s)).toBe(false);
  expect(s.state.cash).toBe(cash1 - SHIP_FEE);
  expect(s.state.port!.quay[product]).toBeUndefined();
  const v0 = s.state.time;
  while (s.state.time - v0 < SHIP_DURATION / 2) s.step();
  expect(shipPhase(s).phase).toMatch(/sailing|returning/);
  s = reload(s); // denizde
  expect(s.state.port!.voyage?.amount).toBe(2 * STAGE_QTY);
  while (s.state.time - v0 < SHIP_DURATION + 2) s.step();
  s = reload(s); for (let i = 0; i < 50; i++) s.step();
  expect(s.state.port!.voyages).toBe(1); expect(s.state.port!.revenue).toBe(shipRevenue(product, 2 * STAGE_QTY));
  expect(s.state.port!.voyage).toBeNull(); expect(shipPhase(s).phase).toBe('docked');
});

it('port is only for coast cities, reserved stock is never staged, and corrupt port saves are repaired', () => {
  const s = founded(7), d = s.ownedDepots()[0];
  s.state.progress.level = 2; s.state.cash = 99999;
  s.state.chapter.flags = s.state.chapter.flags.filter(f => f !== 'coast324');
  expect(portOpenReason(s, d)).toBe('port.noCoast');
  s.state.chapter.flags.push('coast324');
  expect(openPort(s, d.id)).toBe(true);
  d.stock.processed_food = 12; d.reserved.processed_food = 5;
  expect(stageReason(s, 'processed_food')).toBe('ops.noStock');
  s.state.port!.quay = { processed_food: SHIP_CAP };
  s.state.port!.autoSail = true; s.step();
  expect(s.state.port!.voyage?.amount).toBe(SHIP_CAP); // dolu rıhtım: gemi kendiliğinden kalkar
  const raw = JSON.parse(serialize(s));
  raw.state.port.voyage.amount = 9999; raw.state.port.quay = { nope: 5, processed_food: -3 };
  raw.state.port.transfers = [{ id: 'x', product: 'processed_food', amount: 10, startedAt: -5, duration: 10 }];
  const st = JSON.stringify(raw.state); const file = `{"version":${raw.version},"savedAt":"x","checksum":"${checksum(st)}","state":${st}}`;
  const r = deserialize(file); expect(r.ok).toBe(true); if (!r.ok) return;
  expect(r.sim.state.port!.voyage).toBeNull(); expect(r.sim.state.port!.quay).toEqual({}); expect(r.sim.state.port!.transfers).toEqual([]);
  // Eski şehir: liman alanı yok, kayıt değişmez
  const old = Sim.newGameFounding(3); expect(old.state.port).toBeUndefined(); expect(JSON.parse(serialize(old)).state.port).toBeUndefined();
});
