import { describe, it, expect } from 'vitest';
import { Sim } from '../src/sim/sim';
import { junctionSignals, KERB } from '../src/render/junctions';

describe('3.0 junction signals', () => {
  const sim = Sim.newGameClassic(), m = sim.map, n = m.size;
  const road = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && m.tiles[y * n + x] === 'road';
  const { lights, stops } = junctionSignals(road, n);
  it('starting city gets traffic lights and stop signs', () => {
    expect(lights.length).toBeGreaterThan(8);
    expect(stops.length).toBeGreaterThan(0);
  });
  it('every pole stands in the kerb (curb) band of its road tile, at a real kerb corner (never mid-road on wide roads)', () => {
    for (const p of [...lights, ...stops]) {
      const [tx, ty] = p.tile;
      expect(road(tx, ty)).toBe(true);
      // kaldırım bandı: yol hücresinin bordür kutusu (yarı genişlik 0,59) içinde; asfaltın (0,5) dışında
      expect(Math.abs(p.x - tx - 0.5)).toBeLessThanOrEqual(0.59); expect(Math.abs(p.z - ty - 0.5)).toBeLessThanOrEqual(0.59);
      const dx = Math.sign(p.x - tx - 0.5), dy = Math.sign(p.z - ty - 0.5);
      expect(Math.abs(p.x - tx - 0.5)).toBeCloseTo(KERB); expect(Math.abs(p.z - ty - 0.5)).toBeCloseTo(KERB);
      expect(road(tx + dx, ty + dy)).toBe(false); // köşenin ötesi kaldırım/arsa
    }
  });
  it('no two poles overlap', () => {
    const all = [...lights, ...stops];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z)).toBeGreaterThan(0.2);
  });
  it('a straight two-lane road with no crossing gets no signals', () => {
    const r = (x: number, y: number) => y >= 4 && y <= 5 && x >= 0 && x < 12;
    const s = junctionSignals(r, 12);
    expect(s.lights.length + s.stops.length).toBe(0);
  });
});
