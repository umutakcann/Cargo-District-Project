import { expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { deserialize, serialize } from '../src/sim/save';
import { markNewsSeen, pendingNews } from '../src/sim/narratorNews';
import { placeBuilding, suggestPlacement } from '../src/sim/city';

function reload(s: Sim) { const r = deserialize(serialize(s)); if (!r.ok) throw Error(r.error); return r.sim; }

it('Artie stays quiet during founding and tutorial, then announces each new feature once (survives reload)', () => {
  let s = Sim.newGameFounding(7);
  s.state.progress.level = 2;
  expect(pendingNews(s)).toBeNull(); // kuruluş: depo yok
  const p = suggestPlacement(s, 'depot')!; expect(placeBuilding(s, 'depot', p.x, p.y, p.rot).ok).toBe(true);
  expect(pendingNews(s)).toBeNull(); // kuruluş: yol bağlanmadı
  s.state.chapter.flags.push('foundingConnected');
  s.state.tutorial = { active: true, completed: false, step: 0 };
  expect(pendingNews(s)).toBeNull(); // ilk teslimat öğreticisi
  s.state.tutorial = { active: false, completed: true, step: 0 };
  expect(pendingNews(s)?.id).toBe('fields'); // 3.33: oyuncu tarlalı şehirde önce tarlalar anlatılır
  markNewsSeen(s, 'fields');
  expect(pendingNews(s)?.id).toBe('port');
  markNewsSeen(s, 'port'); markNewsSeen(s, 'port');
  expect(s.state.chapter.flags.filter(f => f === 'news:port')).toHaveLength(1);
  expect(pendingNews(s)?.id).toBe('air');
  s = reload(s);
  expect(pendingNews(s)?.id).toBe('air'); // görülen haber kayıttan sonra geri gelmez
  markNewsSeen(s, 'air');
  expect(pendingNews(s)).toBeNull();
  // fikstür (açıkça): liman durumu doğrudan; açma kuralları tests/port330.test.ts'te
  s.state.port = { depotId: s.ownedDepots()[0].id, quay: {}, transfers: [], voyage: null, autoSail: true, voyages: 1, revenue: 100 };
  expect(pendingNews(s)?.id).toBe('portFirst');
});

it('level 1 cities get no feature news; non-coastal cities never hear about the port', () => {
  const s = Sim.newGameFounding(9);
  const p = suggestPlacement(s, 'depot')!; placeBuilding(s, 'depot', p.x, p.y, p.rot);
  s.state.chapter.flags.push('foundingConnected'); s.state.tutorial = { active: false, completed: true, step: 0 };
  markNewsSeen(s, 'fields');
  expect(pendingNews(s)).toBeNull();
  s.state.progress.level = 2; s.state.chapter.flags = s.state.chapter.flags.filter(f => f !== 'coast324');
  expect(pendingNews(s)?.id).toBe('air');
});
