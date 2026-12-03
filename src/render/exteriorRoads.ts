import type { MapData } from '../sim/types';

/**
 * 3.15: harita kenarından dışarı uzayan yol "kapıları". Yalnız şehrin özgün çıkış yolları (baseRoad) uzanır;
 * oyuncunun kenara yaptığı yol hücreleri 44 hücrelik geniş şerit üretmesin. Yalnız görsel; simülasyonu etkilemez.
 */
export function exteriorGates(map: Pick<MapData, 'size' | 'tiles' | 'baseRoad'>): [number, number, number, number][] {
  const n = map.size;
  const out: [number, number, number, number][] = [];
  const ok = (x: number, y: number) => map.tiles[y * n + x] === 'road' && !!map.baseRoad[y * n + x];
  for (let i = 0; i < n; i++) {
    const edges: [number, number, number, number][] = [[i, 0, 0, -1], [i, n - 1, 0, 1], [0, i, -1, 0], [n - 1, i, 1, 0]];
    for (const e of edges) if (ok(e[0], e[1])) out.push(e);
  }
  return out;
}
