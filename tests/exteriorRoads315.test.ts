import { describe, expect, it } from 'vitest';
import { generateWorld } from '../src/sim/world';
import { exteriorGates } from '../src/render/exteriorRoads';

/** 3.15: yalnız şehrin özgün çıkış yolları dışarı uzar; oyuncunun harita kenarına yaptığı yol geniş şerit üretmez. */
describe('3.15 dış yol uzantıları', () => {
  it('özgün çıkış yolları uzanır; oyuncunun kenar yolları uzamaz', () => {
    const { map } = generateWorld(1, 4);
    const base = exteriorGates(map).length;
    expect(base).toBe(3); // batı, doğu, güney bağlantı yolları
    const n = map.size;
    for (let y = 20; y <= 25; y++) { map.tiles[y * n] = 'road'; map.roadKind[y * n] = 1; } // oyuncu yolu (baseRoad değişmez)
    expect(exteriorGates(map).length).toBe(base);
  });
});
