import { ROADS } from '../config/city';
import type { MapData, Point } from './types';

const SPEED_BY_CODE = [1, ROADS.local.speed, ROADS.main.speed];
const MAX_SPEED = Math.max(...SPEED_BY_CODE);
/** Hücreye girmenin zaman maliyeti (hız 1'deki saniye-hücre cinsinden). Ana yol daha hızlıdır. */
export function tileCost(map: MapData, i: number) {
  return 1 / ((SPEED_BY_CODE[map.roadKind[i]] || 1) * (map.traffic ? map.traffic.factor[i] : 1));
}
/** Hücredeki gerçek hız çarpanı: yol türü × trafik (tıkalı hücrede düşer). */
export function roadSpeedAt(map: MapData, x: number, y: number) {
  const n = map.size;
  if (x < 0 || y < 0 || x >= n || y >= n) return 1;
  const i = y * n + x;
  return (SPEED_BY_CODE[map.roadKind[i]] || 1) * (map.traffic ? map.traffic.factor[i] : 1);
}

/** Yol hücreleri üzerinde 4 yönlü A* (zamana göre ağırlıklı: ana yollar tercih edilir). Yalnızca 'road' hücreleri geçilebilir. */
export function findPath(map: MapData, from: Point, to: Point): Point[] | null {
  const n = map.size;
  const isRoad = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && map.tiles[y * n + x] === 'road';
  if (!isRoad(from.x, from.y) || !isRoad(to.x, to.y)) return null;
  if (from.x === to.x && from.y === to.y) return [{ ...from }];

  const startIdx = from.y * n + from.x;
  const goalIdx = to.y * n + to.x;
  const g = new Float64Array(n * n).fill(Infinity);
  const came = new Int32Array(n * n).fill(-1);
  const closed = new Uint8Array(n * n);
  // basit ikili yığın
  const heap: [number, number][] = [];
  const push = (f: number, i: number) => {
    heap.push([f, i]);
    let c = heap.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (heap[p][0] <= heap[c][0]) break;
      [heap[p], heap[c]] = [heap[c], heap[p]];
      c = p;
    }
  };
  const pop = (): [number, number] => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let c = 0;
      for (;;) {
        const l = 2 * c + 1, r = l + 1;
        let m = c;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === c) break;
        [heap[m], heap[c]] = [heap[c], heap[m]];
        c = m;
      }
    }
    return top;
  };
  const h = (i: number) => (Math.abs((i % n) - to.x) + Math.abs(Math.floor(i / n) - to.y)) / MAX_SPEED;

  g[startIdx] = 0;
  push(h(startIdx), startIdx);
  const dirs = [1, 0, -1, 0, 0, 1, 0, -1];
  while (heap.length) {
    const [, cur] = pop();
    if (closed[cur]) continue;
    if (cur === goalIdx) break;
    closed[cur] = 1;
    const cx = cur % n, cy = Math.floor(cur / n);
    for (let d = 0; d < 4; d++) {
      const nx = cx + dirs[d * 2], ny = cy + dirs[d * 2 + 1];
      if (!isRoad(nx, ny)) continue;
      const ni = ny * n + nx;
      if (closed[ni]) continue;
      // dönüşlere küçük ceza: düz giden rotaları tercih et
      let cost = tileCost(map, ny * n + nx);
      const pi = came[cur];
      if (pi >= 0) {
        const px = pi % n, py = Math.floor(pi / n);
        if (cx - px !== nx - cx || cy - py !== ny - cy) cost += 0.15;
      }
      const ng = g[cur] + cost;
      if (ng < g[ni]) {
        g[ni] = ng;
        came[ni] = cur;
        push(ng + h(ni), ni);
      }
    }
  }
  if (came[goalIdx] === -1) return null;
  const path: Point[] = [];
  for (let i = goalIdx; i !== -1; i = came[i]) {
    path.push({ x: i % n, y: Math.floor(i / n) });
    if (i === startIdx) break;
  }
  path.reverse();
  return path;
}

export function pathLength(path: Point[] | null): number {
  return path ? Math.max(0, path.length - 1) : Infinity;
}

/** Yolun zaman maliyeti (hız 1 için saniye-hücre): seyahat süresi = maliyet / araç hızı. */
export function pathCost(map: MapData, path: Point[] | null): number {
  if (!path) return Infinity;
  let c = 0;
  for (let k = 1; k < path.length; k++) c += tileCost(map, path[k].y * map.size + path[k].x);
  return c;
}
