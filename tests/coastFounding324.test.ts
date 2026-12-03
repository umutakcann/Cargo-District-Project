import { expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { deserialize, serialize } from '../src/sim/save';
import { applyRoad, placeBuilding, planRoad, preferredRoadFlip, suggestPlacement, tileBlockReason } from '../src/sim/city';
import { foundingConnected, foundingRoadExit } from '../src/sim/founding';
import { contractReceipt } from '../src/sim/receipt';
import { acceptContract, assignVehicle } from '../src/sim/contracts';

const reload = (s: Sim) => { const r = deserialize(serialize(s)); if (!r.ok) throw Error(r.error); return r.sim; };

// 3.24 Kuruluş: önerilen ilk depo, bölge yoluna TEK düz yolla (gerçek ücretli hücreler) bağlanır.
it.each([7, 99, 12345, 20260, 20261008, 4242])('seed %s: suggested depot connects with one straight paid road', (seed) => {
  const s = Sim.newGameFounding(seed);
  const p = suggestPlacement(s, 'depot')!;
  expect(p).not.toBeNull();
  const plot = s.map.parcels.find((q) => q.starter)!;
  expect(p.x >= plot.x0 && p.x + p.w - 1 <= plot.x1 && p.y >= plot.y0 && p.y + p.h - 1 <= plot.y1).toBe(true);
  const cash = s.state.cash;
  const r = placeBuilding(s, 'depot', p.x, p.y, p.rot); expect(r.ok).toBe(true);
  expect(s.state.cash).toBe(cash); // başlangıç paketi: depo ücretsiz
  const d = s.ownedDepots()[0], exit = foundingRoadExit(s)!;
  expect(d.access.x === exit.x || d.access.y === exit.y).toBe(true);
  const plan = planRoad(s, d.access, exit, 'local');
  expect(plan.ok).toBe(true);
  expect(plan.cost).toBeGreaterThan(0);
  expect(applyRoad(s, d.access, exit, 'local').ok).toBe(true);
  expect(s.state.cash).toBe(cash - plan.cost); // maliyet bir kez
  expect(foundingConnected(s)).toBe(true);
});

it('L route: an invalid corner flips to the valid one, valid routes are kept as chosen', () => {
  const s = Sim.newGameFounding(99);
  const p = suggestPlacement(s, 'depot')!; placeBuilding(s, 'depot', p.x, p.y, p.rot);
  const d = s.ownedDepots()[0];
  const plot = s.map.parcels.find((q) => q.starter)!;
  // depo girişinden parselin karşı köşesine: biri depo/arazi dışından geçebilir
  let tested = 0;
  for (const b of [{ x: plot.x1, y: plot.y1 }, { x: plot.x0, y: plot.y1 }, { x: plot.x1, y: plot.y0 }]) {
    if (tileBlockReason(s, b.x, b.y, true)) continue;
    for (const flip of [false, true]) {
      const f = preferredRoadFlip(s, d.access, b, 'local', flip);
      const okChosen = planRoad(s, d.access, b, 'local', flip).ok;
      if (okChosen) expect(f).toBe(flip);
      else if (planRoad(s, d.access, b, 'local', !flip).ok) expect(f).toBe(!flip);
      tested++;
    }
  }
  expect(tested).toBeGreaterThan(0);
});

it('coast flag: new founding cities only; survives save/load; older cities never gain it', () => {
  const s = Sim.newGameFounding(7);
  expect(s.state.chapter.flags).toContain('coast324');
  expect(reload(s).state.chapter.flags).toContain('coast324');
  const old = Sim.newGame(7);
  expect(old.state.chapter.flags).not.toContain('coast324');
  expect(reload(old).state.chapter.flags).not.toContain('coast324');
});

it('first delivery receipt uses recorded amounts: gross and net separate, no double daily cost', () => {
  let s = Sim.newGameFounding(7);
  const p = suggestPlacement(s, 'depot')!; placeBuilding(s, 'depot', p.x, p.y, p.rot);
  const d = s.ownedDepots()[0], exit = foundingRoadExit(s)!;
  applyRoad(s, d.access, exit, 'local');
  s = reload(s);
  const c = s.state.contracts.find((c) => c.status === 'open' && !c.internal)!;
  expect(acceptContract(s, c.id).ok).toBe(true);
  expect(assignVehicle(s, c.id, s.state.vehicles[0].id).ok).toBe(true);
  // ara kayıt: yolda iken kaydet/yükle; yük çoğalmaz/kaybolmaz
  for (let i = 0; i < 60; i++) s.step();
  s = reload(s);
  const mid = s.contract(c.id)!;
  expect(mid.status === 'in_transit' || mid.status === 'completed').toBe(true);
  for (let i = 0; i < 4000 && s.contract(c.id)!.status !== 'completed'; i++) s.step();
  const done = s.contract(c.id)!;
  expect(done.status).toBe('completed');
  expect(done.delivered).toBe(done.quantity);
  const r = contractReceipt(done);
  expect(r.payment).toBeGreaterThan(0);
  expect(r.payment + r.bonus).toBe(done.actualRevenue);
  expect(r.net).toBe(done.actualRevenue - done.actualCost);
  expect(s.state.progress.totalDeliveries).toBe(1);
});
