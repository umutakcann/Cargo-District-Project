import { expect, it } from 'vitest';
import { Vector3, Quaternion, InstancedMesh, Matrix4 } from 'three';
import { Sim } from '../src/sim/sim';
import { deserialize, serialize, checksum } from '../src/sim/save';
import { applyRoad, buyParcel, checkPlacement, parcelInfo, placeBuilding, suggestPlacement, tileBlockReason } from '../src/sim/city';
import { foundingConnected, foundingPhase, foundingRoadExit } from '../src/sim/founding';
import { acceptContract, assignVehicle } from '../src/sim/contracts';
import { cityLifeDemand, cityLifeRoads } from '../src/sim/cityLife';
import { CAR_MODELS, carGeometry } from '../src/render/importedCars';
import type { Point } from '../src/sim/types';
import { createLine, lineDefaults } from '../src/sim/lines';
import { AmbientLife } from '../src/render/ambient';

function reload(s: Sim) { const r = deserialize(serialize(s)); if (!r.ok) throw Error(r.error); return r.sim; }
function placeStarter(s: Sim) {
  const p = suggestPlacement(s, 'depot'); expect(p).not.toBeNull();
  if (!p) throw Error('no starter depot position');
  const r = placeBuilding(s, 'depot', p.x, p.y, p.rot); expect(r.ok).toBe(true);
  return s.building(r.id!)!;
}
/** Test player draws ordinary paid road tiles; no injected roads/resources. */
function connect(s: Sim) {
  const start = s.ownedDepots()[0].access, exit = foundingRoadExit(s); expect(exit).not.toBeNull();
  if (!exit) throw Error('no regional road exit');
  const n = s.map.size, key = (p: Point) => p.y * n + p.x;
  const q = [start], prev = new Map<number, Point | null>([[key(start), null]]);
  for (let h = 0; h < q.length && !prev.has(key(exit)); h++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const p = { x: q[h].x + dx, y: q[h].y + dy };
    if (prev.has(key(p))) continue;
    if (key(p) !== key(exit) && tileBlockReason(s, p.x, p.y, true)) continue;
    prev.set(key(p), q[h]); q.push(p);
  }
  expect(prev.has(key(exit))).toBe(true);
  const path: Point[] = []; let p: Point | null = exit;
  while (p) { path.push(p); p = prev.get(key(p)) ?? null; }
  for (const p of path.reverse()) if (s.map.tiles[key(p)] !== 'road') expect(applyRoad(s, p, p, 'local').ok).toBe(true);
  expect(foundingConnected(s)).toBe(true);
}

it.each([7, 99, 12345])('founding seed %s: empty plot → depot → paid roads → real first delivery → reload', seed => {
  let s = Sim.newGameFounding(seed);
  expect(foundingPhase(s)).toBe('depot');
  expect(s.ownedDepots()).toHaveLength(0); expect(s.state.vehicles).toHaveLength(0);
  const plot = s.map.parcels.find(p => p.starter)!;
  for (let y = plot.y0; y <= plot.y1; y++) for (let x = plot.x0; x <= plot.x1; x++) expect(s.map.tiles[y * s.map.size + x]).not.toBe('road');
  const cash = s.state.cash; s.step(); expect(s.state.time).toBe(0);
  s = reload(s); placeStarter(s);
  expect(s.ownedDepots()).toHaveLength(1); expect(s.state.vehicles).toHaveLength(1); expect(s.state.cash).toBe(cash);
  expect(foundingPhase(reload(s))).toBe('roads');
  const duplicate = suggestPlacement(s, 'depot');
  expect(duplicate).toBeNull(); // Second depot follows ordinary level/construction rules.
  connect(s); expect(s.state.cash).toBeLessThan(cash);
  s = reload(s);
  const c = s.state.contracts.find(c => c.status === 'open' && !c.internal)!;
  expect(c).toBeTruthy(); expect(acceptContract(s, c.id).ok).toBe(true);
  expect(assignVehicle(s, c.id, s.state.vehicles[0].id).ok).toBe(true);
  for (let i = 0; i < 4000 && !c.paid; i++) s.step();
  expect(c.status).toBe('completed');
  expect(reload(s).map.tiles).toEqual(s.map.tiles);
  expect(cityLifeDemand(s, 28)).toBe(0); // A depot alone is not a populated city.
});

it('unbought land rejects placement/roads, adjacent purchase charges once and survives reload', () => {
  const s = Sim.newGameFounding(7); placeStarter(s);
  const p = s.map.parcels.find(p => !p.starter && parcelInfo(s, p.id).can.ok)!;
  expect(p).toBeTruthy();
  let tile: Point | null = null;
  for (let y = p.y0; y <= p.y1 && !tile; y++) for (let x = p.x0; x <= p.x1; x++) if (s.map.tiles[y * s.map.size + x] === 'grass' && !s.map.blocked[y * s.map.size + x]) { tile = { x, y }; break; }
  expect(tile).not.toBeNull();
  expect(applyRoad(s, tile!, tile!, 'local').ok).toBe(false);
  expect(checkPlacement(s, 'house', tile!.x, tile!.y, 0).ok).toBe(false);
  const cash = s.state.cash;
  expect(buyParcel(s, p.id).ok).toBe(true); expect(s.state.cash).toBeLessThan(cash);
  const after = s.state.cash; expect(buyParcel(s, p.id).ok).toBe(false); expect(s.state.cash).toBe(after);
  expect(reload(s).state.land.owned).toContain(p.id);
});

it('one starter van builds and supplies a home and market, then runs the default distribution line', () => {
  let s = Sim.newGameFounding(7); placeStarter(s); connect(s);
  const create = (def: 'house' | 'market') => {
    const p = suggestPlacement(s, def); expect(p).not.toBeNull();
    if (!p) throw Error(`no ${def} placement`);
    const r = placeBuilding(s, def, p.x, p.y, p.rot); expect(r.ok).toBe(true);
    return r.id!;
  };
  const supplyUntil = (id: string, kind: string) => {
    for (let i = 0; i < 10000 && s.building(id)?.kind !== kind; i++) {
      const v = s.state.vehicles.find(v => v.state === 'idle');
      if (v) for (const c of s.state.contracts) if (c.internal && c.destId === id && c.status === 'accepted') {
        if (assignVehicle(s, c.id, v.id).ok) break;
      }
      s.step();
    }
    expect(s.building(id)?.kind).toBe(kind);
  };
  const home = create('house'); supplyUntil(home, 'house');
  s = reload(s);
  const market = create('market'); supplyUntil(market, 'market');
  // The van returns normally before being assigned to the line.
  for (let i = 0; i < 4000 && s.state.vehicles[0].state !== 'idle'; i++) s.step();
  const d = lineDefaults(s, market);
  expect(d.product).toBe('processed_food');
  expect(createLine(s, d).ok).toBe(true);
  s = reload(s);
  for (let i = 0; i < 12000 && s.state.lines[0].trips < 1; i++) s.step();
  expect(s.state.lines[0].trips).toBeGreaterThanOrEqual(1);
  expect(s.state.cash).toBeGreaterThan(0);
  expect(s.state.vehicles).toHaveLength(1);
});

it('3.18 save migration preserves its layout, assets, roads, money and tutorial', () => {
  const s = Sim.newGame(7), file = JSON.parse(serialize(s));
  file.version = file.state.version = 14; file.checksum = checksum(JSON.stringify(file.state));
  const r = deserialize(JSON.stringify(file)); expect(r.ok).toBe(true); if (!r.ok) throw Error(r.error);
  expect(r.sim.state.version).toBe(15); expect(r.sim.state.layout).toBe(5);
  for (const key of ['buildings', 'vehicles', 'roadEdits', 'cash', 'tutorial', 'land'] as const) expect(r.sim.state[key]).toEqual(file.state[key]);
  expect(r.sim.map.tiles).toEqual(s.map.tiles);
});

it('civilian demand needs owned connected roads and residents and respects the crowd cap', () => {
  const s = Sim.newGameFounding(7); expect(cityLifeRoads(s)?.size).toBe(0); placeStarter(s); connect(s);
  // Explicit demand fixture, not a construction/earnings acceptance test.
  const depot = s.ownedDepots()[0];
  s.state.buildings.push({ ...depot, id: 'population-fixture', kind: 'house', owned: false, residents: 60, builtBy: 'player' });
  const small = cityLifeDemand(s, 3), large = cityLifeDemand(s, 28);
  expect(small).toBeGreaterThan(0); expect(small).toBeLessThanOrEqual(3); expect(large).toBeGreaterThanOrEqual(small);
  s.state.buildings.at(-1)!.residents = 0; expect(cityLifeDemand(s, 28)).toBe(0);
});

it.each(['classic', 'muscle', 'pickup', 'sport'] as const)('%s rear red lamps face backwards in both LODs after normalization', model => {
  for (const lod of ['near', 'far'] as const) {
    const g = carGeometry(model, lod), p = g.getAttribute('position'), c = g.getAttribute('color');
    let front = 0, rear = 0;
    for (let i = 0; i < p.count; i++) if (c.getX(i) > .13 && c.getX(i) > 2 * c.getY(i) && c.getX(i) > 2 * c.getZ(i)) {
      if (p.getX(i) > .35) front++; if (p.getX(i) < -.35) rear++;
    }
    expect(rear).toBeGreaterThan(front);
  }
});

it('actual crowded traffic matrices face their movement and hidden cars have zero scale', () => {
  const s = Sim.newGameFounding(7); placeStarter(s); connect(s);
  const life = new AmbientLife(s.map, { cars: 28, peds: 8, smoke: 0 }, 7, cityLifeRoads(s));
  const meshes = life.root.children.filter(m => m.name.startsWith('traffic-')) as InstancedMesh[];
  const m = new Matrix4(), a = new Vector3(), b = new Vector3(), forward = new Vector3(), scale = new Vector3(), rotation = new Quaternion();
  const last = new Map<string, Vector3>(); let checked = 0;
  for (let frame = 0; frame < 120; frame++) {
    life.update(.01, 1, 10);
    for (const mesh of meshes) for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m); m.decompose(b, rotation, scale);
      const key = `${mesh.name}:${i}`, previous = last.get(key);
      if (previous && b.distanceTo(previous) > .0001 && b.distanceTo(previous) < .05) {
        a.copy(b).sub(previous).normalize(); forward.set(1, 0, 0).applyQuaternion(rotation);
        expect(forward.dot(a)).toBeGreaterThan(0); checked++;
      }
      last.set(key, b.clone());
    }
  }
  expect(checked).toBeGreaterThan(20); expect(meshes).toHaveLength(CAR_MODELS.length);
  life.setCarDemand(0); life.update(.01, 1, 10);
  for (const mesh of meshes) for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    // Three.js decompose defaults to unit scale for singular matrices; compare transformed points instead.
    a.set(1, 0, 0).applyMatrix4(m); b.set(0, 0, 0).applyMatrix4(m); expect(a.distanceTo(b)).toBe(0);
  }
  life.dispose();
});
