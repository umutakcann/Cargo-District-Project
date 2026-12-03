import { expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { checksum, deserialize, serialize } from '../src/sim/save';
import { applyRoad, buyParcel, parcelInfo, placeBuilding, suggestPlacement, tileBlockReason, undoLast } from '../src/sim/city';
import { foundingRoadExit } from '../src/sim/founding';
import { assignVehicle } from '../src/sim/contracts';
import { parcelImpact } from '../src/sim/neighborhood';
import type { Point } from '../src/sim/types';

function reload(s: Sim) { const r = deserialize(serialize(s)); if (!r.ok) throw Error(r.error); return r.sim; }
/** Oyuncunun ödeyerek çizdiği sıradan yol: a'dan b'ye engelsiz en kısa yol (yalnız sahip olunan arazi). */
function road(s: Sim, a: Point, b: Point) {
  const n = s.map.size, key = (q: Point) => q.y * n + q.x, prev = new Map<number, Point | null>([[key(a), null]]), q = [a];
  for (let h = 0; h < q.length && !prev.has(key(b)); h++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const p = { x: q[h].x + dx, y: q[h].y + dy };
    if (prev.has(key(p)) || (key(p) !== key(b) && s.map.tiles[key(p)] !== 'road' && tileBlockReason(s, p.x, p.y, true))) continue;
    prev.set(key(p), q[h]); q.push(p);
  }
  expect(prev.has(key(b))).toBe(true);
  for (let p: Point | null = b; p; p = prev.get(key(p)) ?? null) if (s.map.tiles[key(p)] !== 'road') expect(applyRoad(s, p, p, 'local').ok).toBe(true);
}
function founded(seed: number) {
  const s = Sim.newGameFounding(seed), p = suggestPlacement(s, 'depot')!;
  expect(placeBuilding(s, 'depot', p.x, p.y, p.rot).ok).toBe(true);
  road(s, s.ownedDepots()[0].access, foundingRoadExit(s)!);
  return s;
}

it('new neighbourhood: buy plot → snapshot; build and supply a home there → population/tax rise vs. purchase; survives reload', () => {
  let s = founded(7);
  const plot = s.map.parcels.find(p => !p.starter && parcelInfo(s, p.id).can.ok)!;
  expect(buyParcel(s, plot.id).ok).toBe(true);
  const first = parcelImpact(s, plot.id);
  expect(first.before).not.toBeNull(); expect(first.before!.pop).toBe(0); expect(first.here.houses).toBe(0);
  // Mahalleye yol: depo girişinden yeni parselin ortasına sıradan ücretli yol.
  const mid = { x: (plot.x0 + plot.x1) >> 1, y: (plot.y0 + plot.y1) >> 1 };
  road(s, s.ownedDepots()[0].access, mid);
  const spot = suggestPlacement(s, 'house', [plot.id])!; expect(spot).not.toBeNull();
  const r = placeBuilding(s, 'house', spot.x, spot.y, spot.rot); expect(r.ok).toBe(true);
  s = reload(s);
  expect(parcelImpact(s, plot.id).before).toEqual(first.before);
  const v = s.state.vehicles[0];
  for (let i = 0; i < 20000 && s.building(r.id!)?.kind !== 'house'; i++) {
    if (s.vehicle(v.id)!.state === 'idle') for (const c of s.state.contracts) if (c.internal && c.destId === r.id && c.status === 'accepted') { assignVehicle(s, c.id, v.id); break; }
    s.step();
  }
  expect(s.building(r.id!)?.kind).toBe('house');
  for (let i = 0; i < 6000 && (s.building(r.id!)!.residents ?? 0) < 1; i++) s.step();
  const after = parcelImpact(s, plot.id);
  expect(after.here.houses).toBe(1); expect(after.here.linked).toBe(1); expect(after.here.residents).toBeGreaterThan(0);
  expect(after.now.pop).toBeGreaterThan(after.before!.pop); expect(after.now.houses).toBe(after.before!.houses + 1);
});

it('undoing the purchase drops the snapshot; old saves without it load and show no "before"', () => {
  const s = founded(7), plot = s.map.parcels.find(p => !p.starter && parcelInfo(s, p.id).can.ok)!;
  expect(buyParcel(s, plot.id).ok).toBe(true); expect(s.state.land.since?.[plot.id]).toBeTruthy();
  expect(undoLast(s).ok).toBe(true); expect(s.state.land.since?.[plot.id]).toBeUndefined();
  expect(buyParcel(s, plot.id).ok).toBe(true);
  const file = JSON.parse(serialize(s)); delete file.state.land.since; file.state.land.junk = 1;
  file.checksum = checksum(JSON.stringify(file.state));
  const r = deserialize(JSON.stringify(file)); expect(r.ok).toBe(true); if (!r.ok) return;
  expect(r.sim.state.land.owned).toContain(plot.id); expect(parcelImpact(r.sim, plot.id).before).toBeNull();
  const bad = JSON.parse(serialize(s)); bad.state.land.since = { [plot.id]: { pop: 'x' }, foo: 3 }; bad.checksum = checksum(JSON.stringify(bad.state));
  const r2 = deserialize(JSON.stringify(bad)); expect(r2.ok).toBe(true); if (r2.ok) expect(parcelImpact(r2.sim, plot.id).before).toBeNull();
});
