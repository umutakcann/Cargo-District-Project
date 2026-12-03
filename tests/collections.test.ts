import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { SIM_DT } from '../src/config/balance';
import { BUILDING_THEMES, DECOR_ITEMS, LIVERIES } from '../src/config/cosmetics';
import { CATALOG } from '../src/config/catalog';
import { decorBlockReason, effectiveBuildingLook, effectiveVehicleLivery, pruneDecor, sanitizeLooks } from '../src/sim/looks';
import { COLLECTIONS, applyLivery, applyTheme, eligible, moveDecor, onPlaced, placeDecor, removeDecor, renderLook, setThemeDefault, type CosmeticsHost } from '../src/game/cosmetics';
import { deserialize, serialize } from '../src/sim/save';
import { applyRoad } from '../src/sim/city';

function host(sim: Sim, owned: string[] = []): CosmeticsHost & { owned: Set<string> } {
  const o = new Set(owned);
  return { sim, owned: o, has: (e) => o.has(e), preview: null, changed: () => undefined };
}
function withHome(sim: Sim) {
  const m = sim.state.buildings.find((b) => b.kind === 'market')!;
  const h = { ...m, id: 'hx', kind: 'house', builtBy: 'player', level: 1, residents: 10, construction: undefined } as typeof m;
  sim.state.buildings.push(h);
  return h;
}
function freeTile(sim: Sim) {
  const n = sim.map.size;
  for (const id of sim.state.land.owned) {
    const p = sim.map.parcels.find((x) => x.id === id)!;
    for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) if (!decorBlockReason(sim, 'med_plaza', x, y) && sim.map.tiles[y * n + x] !== 'road') return { x, y };
  }
  throw new Error('boş hücre yok');
}

describe('koleksiyon kataloğu', () => {
  it('iki koleksiyon satışta; mevcut haklar korunur; mükerrer ürün yok', () => {
    const ids = CATALOG.map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['remove_ads', 'founder_pack', 'fleet_industrial', 'fleet_modern', 'theme_mediterranean']));
    expect(new Set(CATALOG.map((p) => p.storeIds.android)).size).toBe(CATALOG.length);
    expect(new Set(CATALOG.map((p) => p.storeIds.ios)).size).toBe(CATALOG.length);
    // Kurucu ve Endüstriyel içerikleri değişmedi
    expect(LIVERIES.filter((l) => l.requires === 'founder').map((l) => l.id)).toEqual(['founder_navy', 'founder_ivory']);
    expect(LIVERIES.filter((l) => l.requires === 'fleet_industrial').map((l) => l.id)).toEqual(['industrial_safety', 'industrial_oxide']);
    // Modern Lojistik: 3 sınıf için gövde modeli + şirket rengi
    expect(LIVERIES.filter((l) => l.requires === 'fleet_modern').every((l) => l.model === 'modern' && l.accentFromCompany)).toBe(true);
    expect(COLLECTIONS.theme_mediterranean!.decor).toEqual(['med_pots', 'med_olive', 'med_bench', 'med_lamp', 'med_plaza']);
    expect(BUILDING_THEMES.map((t) => t.requires).sort()).toEqual(['fleet_modern', 'theme_mediterranean']);
    expect(DECOR_ITEMS.filter((d) => d.requires === null).length).toBeGreaterThan(0); // ücretsiz dekor da var
  });
});

describe('görünüm seçimi ≠ sahiplik', () => {
  it('hak yoksa seçili tema çizilmez; hak gelince çizilir', () => {
    const sim = Sim.newGame();
    const h = withHome(sim);
    sim.state.looks.buildings[h.id] = 'med';
    expect(effectiveBuildingLook(sim.state.looks, h, () => false)).toBeNull();
    expect(effectiveBuildingLook(sim.state.looks, h, (e) => e === 'theme_mediterranean')).toBe('med');
    // yanlış tür: depo teması konuta uygulanmaz
    sim.state.looks.buildings[h.id] = 'modern';
    expect(effectiveBuildingLook(sim.state.looks, h, () => true)).toBeNull();
  });
  it('kaplama: hak yoksa genel kaplamaya döner', () => {
    const sim = Sim.newGame();
    const v = sim.state.vehicles[0];
    sim.state.looks.vehicles[v.id] = 'modern_graphite';
    expect(effectiveVehicleLivery(sim.state.looks, v.id, 'standard', () => false)).toBe('standard');
    expect(effectiveVehicleLivery(sim.state.looks, v.id, 'standard', (e) => e === 'fleet_modern')).toBe('modern_graphite');
  });
  it('kayıttaki görünüm verisi doğrulanır: bilinmeyen tema/kaplama, olmayan bina, bozuk dekor atılır; hak alanları yok sayılır', () => {
    const sim = Sim.newGame();
    const h = withHome(sim);
    const raw = { buildings: { [h.id]: 'med', nope: 'med', [sim.state.buildings[0].id]: 'gold' }, vehicles: { [sim.state.vehicles[0].id]: 'diamond', x: 'modern_graphite' }, decor: [{ id: 'a', item: 'med_lamp', x: 3, y: 4, rot: 7 }, { id: 'a', item: 'med_lamp', x: 3, y: 4, rot: 0 }, { id: 'b', item: 'gold_statue', x: 1, y: 1, rot: 0 }, { id: 'c', item: 'tree', x: -1, y: 2, rot: 0 }], defaults: { house: 'med', depot: 'med' }, entitlements: ['theme_mediterranean'] };
    const s = sanitizeLooks(raw, sim.state);
    expect(s.buildings).toEqual({ [h.id]: 'med' });
    expect(s.vehicles).toEqual({});
    expect(s.decor).toEqual([{ id: 'a', item: 'med_lamp', x: 3, y: 4, rot: 3 }]);
    expect(s.defaults).toEqual({ house: 'med' });
    expect(Object.keys(s)).toEqual(['buildings', 'vehicles', 'decor', 'defaults']);
  });
  it('kayıt/yükleme: seçim korunur, kayıtta hak bilgisi yok', () => {
    const sim = Sim.newGame();
    const h = withHome(sim);
    const ho = host(sim, ['theme_mediterranean', 'fleet_modern']);
    expect(applyTheme(ho, 'med', { kind: 'one', id: h.id }).ok).toBe(true);
    expect(applyLivery(ho, 'modern_arctic', { kind: 'fleet' }).ok).toBe(true);
    const json = serialize(sim);
    expect(json).not.toContain('theme_mediterranean');
    expect(json).not.toContain('fleet_modern');
    const r = deserialize(json);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sim.state.looks.buildings[h.id]).toBe('med');
    expect(Object.values(r.sim.state.looks.vehicles).every((x) => x === 'modern_arctic')).toBe(true);
  });
});

describe('uygulama akışı', () => {
  it('hak yoksa uygulanamaz; tümüne uygula, ücretsiz görünüme dön, yeni binalara otomatik', () => {
    const sim = Sim.newGame();
    const h = withHome(sim);
    const ho = host(sim);
    expect(applyTheme(ho, 'med', { kind: 'all' }).ok).toBe(false);
    ho.owned.add('theme_mediterranean');
    const r = applyTheme(ho, 'med', { kind: 'all' });
    expect(r.ok && r.n).toBe(eligible(ho, 'med').length);
    expect(renderLook(ho, h)).toBe('med');
    applyTheme(ho, 'med', { kind: 'free' });
    expect(renderLook(ho, h)).toBeNull();
    setThemeDefault(ho, 'med', true);
    onPlaced(ho, 'newsite', 'house');
    expect(sim.state.looks.buildings.newsite).toBe('med');
    onPlaced(ho, 'newdepot', 'depot');
    expect(sim.state.looks.buildings.newdepot).toBeUndefined();
  });
  it('önizleme yalnızca bellekte: seçim ve sahiplik değişmez', () => {
    const sim = Sim.newGame();
    const h = withHome(sim);
    const ho = host(sim);
    ho.preview = { product: 'theme_mediterranean', theme: 'med', livery: null, night: false };
    expect(renderLook(ho, h)).toBe('med');
    expect(sim.state.looks.buildings).toEqual({});
    ho.preview = null;
    expect(renderLook(ho, h)).toBeNull();
  });
  it('görünüm oyun değerlerini değiştirmez: aynı şehir, aynı süre → aynı para, nüfus ve vergi', () => {
    const run = (themed: boolean) => {
      const sim = Sim.newGame(7);
      const ho = host(sim, ['theme_mediterranean', 'fleet_modern']);
      if (themed) { applyTheme(ho, 'modern', { kind: 'all' }); applyLivery(ho, 'modern_graphite', { kind: 'fleet' }); }
      for (let i = 0; i < Math.round(600 / SIM_DT); i++) sim.step();
      return [Math.round(sim.state.cash), sim.state.buildings.map((b) => Math.round(b.residents ?? 0)).join(','), sim.state.vehicles.map((v) => v.type).join(',')];
    };
    expect(run(true)).toEqual(run(false));
  });
});

describe('dekor', () => {
  it('yerleştir, taşı, döndür, kaldır; kaldırınca hak kalır; yol yapılınca dekor kalkar', () => {
    const sim = Sim.newGame();
    const ho = host(sim, ['theme_mediterranean']);
    const t = freeTile(sim);
    expect(placeDecor(host(sim), 'med_lamp', t.x, t.y, 0).ok).toBe(false); // hak yok
    expect(placeDecor(ho, 'tree', t.x, t.y, 0).ok).toBe(true); // ücretsiz dekor herkese açık
    const r = placeDecor(ho, 'med_olive', t.x + 1, t.y, 1);
    expect(r.ok).toBe(true);
    expect(placeDecor(ho, 'med_bench', t.x + 1, t.y, 0).ok).toBe(false); // çakışma
    const id = r.id!;
    expect(moveDecor(ho, id, t.x + 1, t.y + 1).ok).toBe(true);
    removeDecor(ho, id);
    expect(sim.state.looks.decor.some((d) => d.id === id)).toBe(false);
    expect(ho.has('theme_mediterranean')).toBe(true);
    expect(placeDecor(ho, 'med_olive', t.x + 1, t.y + 1, 0).ok).toBe(true); // tekrar kullanılabilir
    // sahip olunmayan arazide dekor yok
    const notOwned = sim.map.parcels.find((p) => !sim.state.land.owned.includes(p.id))!;
    expect(placeDecor(ho, 'tree', notOwned.x0, notOwned.y0, 0).ok).toBe(false);
    // dekorun üstünden yol geçince dekor otomatik kalkar (hak değişmez)
    const tree = sim.state.looks.decor.find((d) => d.item === 'tree')!;
    sim.state.cash = 1e6;
    const road = applyRoad(sim, { x: tree.x, y: tree.y }, { x: tree.x, y: tree.y }, 'local');
    if (road.ok) {
      expect(pruneDecor(sim)).toBeGreaterThan(0);
      expect(sim.state.looks.decor.some((d) => d.item === 'tree')).toBe(false);
    }
  });
});

import { weatherAt, weatherOfBlock } from '../src/render/weather';
describe('görsel hava durumu', () => {
  it('belirlenimci (aynı tohum ve saat → aynı hava) ve dağılımı makul; simülasyon durumuna yazılmaz', () => {
    expect(weatherAt(42, 1234)).toEqual(weatherAt(42, 1234));
    const kinds = Array.from({ length: 2000 }, (_, i) => weatherOfBlock(9, i));
    const share = (k: string) => kinds.filter((x) => x === k).length / kinds.length;
    expect(share('clear')).toBeGreaterThan(0.45);
    expect(share('rain')).toBeLessThan(0.25);
    expect(share('rain')).toBeGreaterThan(0.05);
    const sim = Sim.newGame();
    expect(JSON.stringify(sim.state)).not.toContain('weather');
  });
});
