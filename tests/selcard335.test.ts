import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { placeBuilding, suggestPlacement } from '../src/sim/city';
import { buildingActions, type BuildingAction } from '../src/game/actions';
import { PRIMARY_MAX, selectionStatus, splitActions } from '../src/game/selectionCard';
import { msg } from '../src/sim/types';
import { setLang, tm } from '../src/i18n';

// i18n.setLang belge dilini de yazar; düğüm ortamında küçük bir yer tutucu yeterli
(globalThis as { document?: unknown }).document ??= { documentElement: {} };

const A = (id: BuildingAction['id'], off = false): BuildingAction => ({ id, reason: off ? msg('r.haulNothing') : null });

describe('UI-2 splitActions', () => {
  it('house: upgrade + info primary; move/rotate/remove go to "more"', () => {
    const s = splitActions([A('info'), A('upgrade'), A('move'), A('rotate'), A('remove')]);
    expect(s.primary.map((a) => a.id)).toEqual(['upgrade', 'info']);
    expect(s.secondary.map((a) => a.id)).toEqual(['move', 'rotate', 'remove']);
  });
  it('owned depot: enter + upgrade + info (max 3)', () => {
    const s = splitActions([A('interior'), A('info'), A('haul'), A('upgrade')]);
    expect(s.primary.map((a) => a.id)).toEqual(['interior', 'haul', 'info']);
    expect(s.secondary.map((a) => a.id)).toEqual(['upgrade']);
  });
  it('nothing doable: first disabled candidate stays primary so the reason is one tap away', () => {
    const s = splitActions([A('info'), A('upgrade', true), A('move'), A('rotate'), A('remove')]);
    expect(s.primary.map((a) => a.id)).toEqual(['upgrade', 'info']);
    expect(s.primary[0].reason).not.toBeNull();
  });
  it('info-only building has no "more" menu', () => {
    const s = splitActions([A('info')]);
    expect(s.primary.map((a) => a.id)).toEqual(['info']);
    expect(s.secondary).toHaveLength(0);
  });
});

describe.each([7, 42])('UI-2 every building in a live city (seed %s)', (seed) => {
  const sim = Sim.newGame(seed);
  for (let i = 0; i < 600; i++) sim.step();
  it.each(['tr', 'en'] as const)('lang %s: ≤3 primary, nothing lost, status is one translated line', (lang) => {
    setLang(lang);
    for (const b of sim.state.buildings) {
      const acts = buildingActions(sim, b), { primary, secondary } = splitActions(acts);
      expect(primary.length).toBeLessThanOrEqual(PRIMARY_MAX);
      expect([...primary, ...secondary].sort((x, y) => x.id.localeCompare(y.id))).toEqual([...acts].sort((x, y) => x.id.localeCompare(y.id)));
      if (acts.some((a) => a.id === 'info')) expect(primary[primary.length - 1].id).toBe('info');
      const line = tm(selectionStatus(sim, b));
      expect(line, b.kind).not.toMatch(/[{}]|^sel\.|^bkind\.|^info\./);
      expect(line.length, b.kind).toBeLessThanOrEqual(48);
      expect(line).not.toContain('\n');
    }
    setLang('tr');
  });
});

it('founding city: depot shows stock line, new house site shows material progress', () => {
  setLang('tr');
  const s = Sim.newGameFounding(7), p = suggestPlacement(s, 'depot')!;
  expect(placeBuilding(s, 'depot', p.x, p.y, p.rot).ok).toBe(true);
  const d = s.ownedDepots()[0];
  expect(selectionStatus(s, d).k).toBe('sel.depot');
  expect(tm(selectionStatus(s, d))).toMatch(/^Stok \d+\/\d+ · \d+ araç$/);
  const site = { ...d, kind: 'site' as const, construction: { def: 'house' as const, required: 20, delivered: 6.7, phase: 'materials' as const, phaseTime: 0, paid: 0, startedAt: 0 } };
  expect(tm(selectionStatus(s, site))).toBe('İnşaat · malzeme 6/20');
});
