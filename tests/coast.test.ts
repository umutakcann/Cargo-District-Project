import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Coast, SHORE_TERMS, SWASH, SEA_LEVEL, beachY, glslCoast, shoreBlend, shoreX, swash, waterEdgeDx, type CoastSpec } from '../src/render/coast';

const spec: CoastSpec = { quayX: 85.6, z0: 20, z1: 34 };
const rng = (seed = 3) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

describe('3.4 natural coast', () => {
  it('quay stays straight; the curve starts smoothly at both quay ends', () => {
    for (let z = spec.z0; z <= spec.z1; z += 0.5) expect(shoreX(z, spec)).toBe(spec.quayX);
    expect(shoreBlend(spec.z0 - 0.01, spec)).toBeLessThan(1e-3);
    // continuity: no jump larger than the curve's slope allows
    let prev = shoreX(-100, spec);
    for (let z = -100; z < 150; z += 0.25) { const x = shoreX(z, spec); expect(Math.abs(x - prev)).toBeLessThan(0.25); prev = x; }
    // a real coastline: bays and headlands away from the quay (not a straight line)
    const xs = Array.from({ length: 200 }, (_, i) => shoreX(-80 + i, spec));
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(5);
  });

  it('shader uses the same shore and swash coefficients as JS', () => {
    const g = glslCoast();
    for (const t of SHORE_TERMS) expect(g).toContain(`${t.a.toFixed(4)}*sin(${t.k.toFixed(4)}*z+${t.p.toFixed(4)})`);
    for (const w of SWASH) expect(g).toContain(`${w.a.toFixed(4)}*sin(${w.w.toFixed(4)}*t+${w.k.toFixed(4)}*z+${w.p.toFixed(4)})`);
  });

  it('the waterline moves up and down the sloped sand over time and never floods the dry ridge or uncovers grass', () => {
    const edges = Array.from({ length: 240 }, (_, i) => waterEdgeDx(SEA_LEVEL + swash(5, i * 0.25)));
    const span = Math.max(...edges) - Math.min(...edges);
    expect(span).toBeGreaterThan(0.3); // visible movement (world units)
    expect(Math.min(...edges)).toBeGreaterThan(-0.76); // dry sand ridge at dx −0.75 stays dry
    // lowest water stays above the grass ground plane (y −0.01): no green through the sea in a trough
    const lows = Array.from({ length: 400 }, (_, i) => SEA_LEVEL + swash(i * 0.37, i * 0.11));
    expect(Math.min(...lows)).toBeGreaterThan(-0.01);
    expect(beachY(-0.75)).toBeGreaterThan(Math.max(...lows));
  });

  it('builds real models: palms on dry sand, rocks, lighthouse, five boats that move with the clock and freeze when it stops', () => {
    const c = new Coast(spec, -120, 190, rng(), false);
    expect(c.palms.length).toBeGreaterThan(10);
    for (const p of c.palms) {
      const dx = p.x - shoreX(p.z, spec);
      // behind the dry sand ridge (dx −0.75, above the highest swash): the sea never reaches them
      expect(dx).toBeLessThan(-1.0);
      expect(dx).toBeGreaterThan(-2.3); // still on the sand strip, not on bare grass
    }
    expect(c.lighthouse).not.toBeNull();
    expect(c.rocks.length).toBeGreaterThan(10);
    const names: string[] = [];
    c.root.traverse((o) => { if (o.name) names.push(o.name); });
    for (const n of ['coast-beach', 'coast-rocks', 'prop-lighthouse', 'lighthouse-beam', 'boat-container_ship', 'boat-ship_cargo', 'boat-boat_tug', 'boat-boat_sail', 'boat-boat_fishing']) expect(names).toContain(n);
    expect(names.filter((n) => /^prop-palm_/.test(n)).length).toBeGreaterThanOrEqual(2);
    const at = (t: number) => { c.update(t, 0); return c.boats.map((b) => b.obj.position.clone()); };
    const a = at(10), b = at(10), d = at(14);
    a.forEach((p, i) => { expect(p.distanceTo(b[i])).toBe(0); expect(p.distanceTo(d[i])).toBeGreaterThan(0.05); });
    // boats always float in water (east of the shore with margin)
    for (let t = 0; t < 600; t += 7) { at(t); for (const bt of c.boats) expect(bt.obj.position.x - shoreX(bt.obj.position.z, spec)).toBeGreaterThan(1.5); }
    // lighthouse beam only at night
    c.update(5, 0); const beam = c.root.getObjectByName('lighthouse-beam')!;
    expect(beam.visible).toBe(false);
    const r0 = beam.rotation.y; c.update(6, 1); expect(beam.visible).toBe(true); expect(beam.rotation.y).not.toBe(r0);
  });

  it('low quality uses the far LOD of every coast model', () => {
    const hi = new Coast(spec, -60, 120, rng(5), false), lo = new Coast(spec, -60, 120, rng(5), true);
    const tris = (c: Coast) => { let n = 0; c.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && /^(prop-|boat-b|boat-s|boat-c)/.test(o.name)) { const g = (o as THREE.Mesh).geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3 * (((o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : 1)); } }); return n; };
    expect(tris(lo)).toBeLessThan(tris(hi) * 0.6);
  });
});
