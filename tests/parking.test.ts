import { describe, it, expect } from 'vitest';
import { Sim } from '../src/sim/sim';
import { layoutParking, splitByTiles } from '../src/render/parkingLots';
import { carGeometry, CAR_LENGTH_RATIO, type CarModel } from '../src/render/importedCars';

/** 2.9 otopark yerleşimi: arabalar çakışmaz, park yerlerinde ve asfalt üstünde durur; girişler yola açılır; arsa inşa edilebilir kalır */
function blocks() {
  const sim = Sim.newGameClassic(), m = sim.map, n = m.size;
  const road = (x: number, y: number) => m.tiles[y * n + x] === 'road';
  return { sim, n, list: m.blocks.filter((b) => b.style === 'lots').map((b, i) => {
    const sides = { n: 0, s: 0, w: 0, e: 0 };
    for (let x = b.x0; x <= b.x1; x++) { if (road(x, b.y0 - 1)) sides.n++; if (road(x, b.y1 + 1)) sides.s++; }
    for (let y = b.y0; y <= b.y1; y++) { if (road(b.x0 - 1, y)) sides.w++; if (road(b.x1 + 1, y)) sides.e++; }
    return { b, L: layoutParking(b, sides, i, m.seed), road };
  }) };
}
type Car = { model: CarModel; x: number; z: number; rot: number; length: number };
function corners(c: Car) {
  const L = c.length * CAR_LENGTH_RATIO[c.model], bb = carGeometry(c.model, 'far').boundingBox!;
  const W = (bb.max.z - bb.min.z) * L, H = L * (bb.max.x - bb.min.x);
  const ca = Math.cos(c.rot), sa = Math.sin(c.rot);
  return [[-H / 2, -W / 2], [H / 2, -W / 2], [H / 2, W / 2], [-H / 2, W / 2]].map(([u, v]) => [c.x + u * ca + v * sa, c.z - u * sa + v * ca]);
}
function sat(a: number[][], b: number[][]) {
  for (const poly of [a, b]) for (let i = 0; i < 4; i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % 4], nx = y2 - y1, ny = x1 - x2;
    const pa = a.map(([x, y]) => x * nx + y * ny), pb = b.map(([x, y]) => x * nx + y * ny);
    if (Math.max(...pa) <= Math.min(...pb) + 1e-6 || Math.max(...pb) <= Math.min(...pa) + 1e-6) return false;
  }
  return true;
}

describe('2.9 parking lots', () => {
  const { sim, n, list } = blocks();
  it('every city lot block gets a different layout variant; old patch squares are not part of any sim system', () => {
    expect(list.length).toBe(3);
    expect(new Set(list.map((x) => x.L.variant)).size).toBe(3);
    // arsa karoları değişmez: hâlâ inşa edilebilir 'lot'
    for (const { b } of list) for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) expect(sim.map.tiles[y * n + x]).toBe('lot');
  });
  it('cars never overlap each other and stay inside asphalt, away from trees and lamps', () => {
    for (const { L } of list) {
      const cs = L.cars.map((c) => corners(c));
      for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) expect(sat(cs[i], cs[j]), `araba ${i}/${j}`).toBe(false);
      for (const c of cs) for (const [x, z] of c) expect(L.asphalt.some((a) => x >= a.x0 - 1e-6 && x <= a.x1 + 1e-6 && z >= a.y0 - 1e-6 && z <= a.y1 + 1e-6)).toBe(true);
      for (const c of L.cars) for (const t of [...L.trees, ...L.lamps.map((l) => ({ ...l, s: 0.05 }))]) expect(Math.hypot(c.x - t.x, c.z - t.z)).toBeGreaterThan(0.12);
      expect(L.cars.length).toBeGreaterThan(10);
    }
  });
  it('each aisle opens onto a city road at its entrance; pedestrian crossings and sidewalks exist', () => {
    for (const { L, road } of list) {
      expect(L.entrances.length).toBeGreaterThan(0);
      for (const e of L.entrances) {
        const dx = e.side === 'w' ? -1 : e.side === 'e' ? 1 : 0, dy = e.side === 'n' ? -1 : e.side === 's' ? 1 : 0;
        const tx = Math.floor(e.x + dx * 0.6), ty = Math.floor(e.z + dy * 0.6);
        expect(road(tx, ty), `giriş ${JSON.stringify(e)} → ${tx},${ty}`).toBe(true);
      }
      expect(L.crossings.length).toBe(L.entrances.length * 5);
      expect(L.sidewalk.length).toBe(4);
    }
  });
  it('layout is deterministic (same map → same lots on reload) and every slab piece maps to one tile', () => {
    const again = blocks();
    expect(JSON.stringify(again.list.map((x) => x.L))).toBe(JSON.stringify(list.map((x) => x.L)));
    for (const { L } of list) for (const r of L.asphalt) for (const p of splitByTiles(r)) { expect(p.rect.x0).toBeGreaterThanOrEqual(p.x); expect(p.rect.x1).toBeLessThanOrEqual(p.x + 1); }
  });
});
