import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { serialize, deserialize } from '../src/sim/save';

describe('3.16 sıfırdan başlangıç (BuildIt tarzı)', () => {
  it('yeni oyun: 1 sahip olunan depo, 1 araç, smallStart açık', () => {
    const sim = Sim.newGame(7);
    expect(sim.state.smallStart).toBe(true);
    expect(sim.state.vehicles.length).toBe(1);
    expect(sim.ownedDepots().length).toBe(1);
  });
  it('açılmamış binalar (fabrika, AVM, otel) seviye kilidindedir', () => {
    const sim = Sim.newGame(7);
    for (const k of ['factory', 'mall', 'hotel'] as const) {
      const b = sim.state.buildings.find((x) => x.kind === k)!;
      expect(sim.isUnlocked(b)).toBe(false);
    }
  });
  it('kayıt gidiş-dönüşü smallStart bayrağını ve tek aracı korur', () => {
    const sim = Sim.newGame(7);
    const r = deserialize(serialize(sim));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.sim.state.smallStart).toBe(true);
      expect(r.sim.state.vehicles.length).toBe(1);
    }
  });
  it('eski kayıt (bayrak yok) klasik kalır: smallStart yok, 2 araç', () => {
    const sim = Sim.newGameClassic(7);
    const s = JSON.parse(serialize(sim));
    delete s.smallStart;
    const r = deserialize(JSON.stringify(s));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(!!r.sim.state.smallStart).toBe(false);
      expect(r.sim.state.vehicles.length).toBe(2);
    }
  });
});

describe('3.16 düzen 5: boş şehir', () => {
  it('yeni oyunda yapay süs (kule, apartman, depo, otopark) yok, ağaç var; düzen 4 aynı tohumda dolu kalır', async () => {
    const { generateWorld } = await import('../src/sim/world');
    const five = generateWorld(7, 5).map.decor;
    const four = generateWorld(7, 4).map.decor;
    const man = new Set(['tower', 'apartment', 'shop', 'cafe', 'shed', 'parked', 'container', 'tank']);
    expect(five.some((d) => man.has(d.kind))).toBe(false);
    expect(five.some((d) => d.kind === 'tree')).toBe(true);
    expect(four.some((d) => man.has(d.kind))).toBe(true);
  });
});

describe('3.16 düzen 5: seyrek yol ağı', () => {
  it('yeni oyunda yol sayısı klasik şehrin yarısından azdır ve depo ilk açık işletmelere bağlıdır', () => {
    const five = Sim.newGame(7), four = Sim.newGameClassic(7);
    const count = (s: Sim) => Array.from(s.map.roadKind).filter((v) => v === 1).length;
    expect(count(five)).toBeLessThan(count(four) / 2);
    const depot = five.ownedDepots()[0];
    for (const k of ['farm', 'processor', 'market', 'materials'] as const) {
      const b = five.state.buildings.find((x) => x.kind === k)!;
      expect(Number.isFinite(five.routeTiles(depot.access, b.access))).toBe(true);
    }
  });
});

describe('3.16 başlangıç sözleşmeleri', () => {
  it('yeni oyunda hiçbir sözleşmenin ödemesi sonsuz değildir ve kilitli işletme içermez', () => {
    const sim = Sim.newGame(7);
    for (const c of sim.state.contracts) {
      expect(Number.isFinite(c.payment)).toBe(true);
      const src = sim.state.buildings.find((b) => b.id === c.sourceId)!;
      const dst = sim.state.buildings.find((b) => b.id === c.destId)!;
      expect(sim.isUnlocked(src) && sim.isUnlocked(dst)).toBe(true);
    }
  });
});
