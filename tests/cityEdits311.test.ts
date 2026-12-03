import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { CITY_EDIT_STYLES, cityEdits, isEdited, removeObject, restoreObject, restyle, sanitizeCityEdits, styleOf } from '../src/sim/cityEdits';
import { deserialize, serialize } from '../src/sim/save';

describe('3.11 her nesne ayrı: şehir nesnesi düzenlemeleri', () => {
  it('görünüm döngüsü 6 adımda özgüne döner; kaldır/geri getir', () => {
    const sim = Sim.newGame();
    expect(sim.state.cityEdits).toBeUndefined(); // yeni oyunda alan yok (Unity eşitlik testleri)
    for (let i = 1; i < CITY_EDIT_STYLES; i++) expect(restyle(sim, 'd:5')).toBe(i);
    expect(restyle(sim, 'd:5')).toBe(0);
    expect(isEdited(sim.state.cityEdits, 'd:5')).toBe(false);
    removeObject(sim, 'd:7'); removeObject(sim, 'd:7');
    expect(cityEdits(sim).removed).toEqual(['d:7']);
    restoreObject(sim, 'd:7');
    expect(isEdited(sim.state.cityEdits, 'd:7')).toBe(false);
    restyle(sim, 'bozuk'); expect(styleOf(sim.state.cityEdits, 'bozuk')).toBe(0);
  });
  it('kayıt/yükleme korunur; bozuk değerler temizlenir', () => {
    const sim = Sim.newGame();
    restyle(sim, 'd:3'); restyle(sim, 'd:3'); removeObject(sim, 'g:120');
    const back = deserialize(serialize(sim));
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.sim.state.cityEdits).toEqual({ removed: ['g:120'], style: { 'd:3': 2 } });
    expect(sanitizeCityEdits({ removed: ['d:1', 'x:2', 'd:1'], style: { 'd:4': 9, 'd:5': 3, 'q': 1 } })).toEqual({ removed: ['d:1'], style: { 'd:5': 3 } });
    expect(sanitizeCityEdits({ removed: [], style: {} })).toBeUndefined();
  });
});
