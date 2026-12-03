import { SIM_SECONDS_PER_GAME_HOUR, START_HOUR } from '../config/balance';
import { ROADS, TRAFFIC } from '../config/city';
import type { Building, MapData } from './types';

/**
 * v1.7 trafik modeli (yalnızca simülasyon; görsel değil).
 *
 * Her yol hücresinin bir yükü vardır: bölgenin taban trafiği × saat çarpanı (sabah/akşam yoğunluğu) + yakındaki binaların
 * çektiği trafik (yol boyunca azalarak yayılır). Yük yol türünün kapasitesini aşarsa o hücrede hız düşer.
 * Ana yolun kapasitesi yereldekinden yüksektir: yükseltme kararı hız kadar tıkanıklık için de verilir.
 *
 * Yük yalnızca oyun saatinden, yol ağından ve binalardan türetilir (kayda yazılmaz; yüklemede aynı sonuç çıkar).
 * Oyuncunun kendi araçları yüke katılmaz: filo küçüktür ve bu sayede kayıt/yükleme deterministik kalır.
 */

export interface TrafficState {
  key: string;
  hour: number;
  /** hücre yükü (araç eşdeğeri) */
  load: Float32Array;
  /** hız çarpanı (1 serbest … TRAFFIC.minFactor tıkalı) */
  factor: Float32Array;
  /** kapasiteyi aşan yol hücresi sayısı */
  jammed: number;
}

export function gameHour(time: number) {
  return Math.floor(START_HOUR + time / SIM_SECONDS_PER_GAME_HOUR) % 24;
}

export function rushMul(hour: number) {
  for (const r of TRAFFIC.rush) if (hour >= r.from && hour < r.to) return r.mul;
  return 1;
}

/** Bir binanın çektiği trafik (araç eşdeğeri, erişim hücresinde). */
function attraction(b: Building, hour: number): number {
  if (b.kind === 'site') return 0.6;
  if (b.kind === 'house') return b.builtBy ? 0.5 + 0.35 * (b.level ?? 1) : 0.6;
  if (b.kind === 'school') return hour >= 7 && hour < 9 ? 3.2 : 1;
  if (b.kind === 'fun') return hour >= 17 && hour < 23 ? 3 : 1.4;
  if (b.kind === 'park' || b.kind === 'plaza' || b.kind === 'bridge') return 0;
  return TRAFFIC.attraction[b.kind as keyof typeof TRAFFIC.attraction] ?? 0.8;
}

function zoneMap(map: MapData) {
  const n = map.size;
  const z = new Uint8Array(n * n).fill(1);
  const rank: Record<string, number> = { industrial: 3, commercial: 2 };
  for (const b of map.blocks) {
    const r = rank[b.zone] ?? (b.style === 'farm' ? 3 : 0);
    if (!r) continue;
    for (let y = b.y0 - 1; y <= b.y1 + 1; y++)
      for (let x = b.x0 - 1; x <= b.x1 + 1; x++) if (x >= 0 && y >= 0 && x < n && y < n) z[y * n + x] = Math.max(z[y * n + x], r);
  }
  return z;
}
const zoneCache = new WeakMap<MapData, Uint8Array>();

export function capacityOf(code: number) {
  return code === ROADS.main.code ? TRAFFIC.capacity.main : TRAFFIC.capacity.local;
}

/** Saf hesap: verilen saat, yol ağı ve binalar için hücre yükleri ve hız çarpanları. */
export function computeTraffic(map: MapData, buildings: Building[], hour: number): TrafficState {
  const n = map.size;
  let zones = zoneCache.get(map);
  if (!zones) { zones = zoneMap(map); zoneCache.set(map, zones); }
  const load = new Float32Array(n * n);
  const factor = new Float32Array(n * n).fill(1);
  const rush = rushMul(hour);
  const base = [0, TRAFFIC.zoneBase.residential, TRAFFIC.zoneBase.commercial, TRAFFIC.zoneBase.industrial];
  for (let i = 0; i < n * n; i++) if (map.tiles[i] === 'road') load[i] = base[zones[i]] * rush;
  // bina çekimi: erişim hücresinden yol boyunca azalarak yayılır (BFS, en çok spread adım)
  const seen = new Int32Array(n * n).fill(-1);
  let stamp = 0;
  const q: number[] = [];
  const qd: number[] = [];
  for (const b of buildings) {
    const a = attraction(b, hour) * rush;
    if (a <= 0) continue;
    const s0 = b.access.y * n + b.access.x;
    if (map.tiles[s0] !== 'road') continue;
    stamp++;
    q.length = 0; qd.length = 0;
    q.push(s0); qd.push(0); seen[s0] = stamp;
    for (let h = 0; h < q.length; h++) {
      const i = q[h], d = qd[h];
      load[i] += a * Math.pow(TRAFFIC.decay, d);
      if (d >= TRAFFIC.spread) continue;
      const x = i % n, y = (i - x) / n;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
        const j = ny * n + nx;
        if (seen[j] === stamp || map.tiles[j] !== 'road') continue;
        seen[j] = stamp;
        q.push(j); qd.push(d + 1);
      }
    }
  }
  let jammed = 0;
  for (let i = 0; i < n * n; i++) {
    if (map.tiles[i] !== 'road') continue;
    const cap = capacityOf(map.roadKind[i]);
    if (load[i] > cap) {
      jammed++;
      factor[i] = Math.max(TRAFFIC.minFactor, Math.pow(cap / load[i], TRAFFIC.exponent));
    }
  }
  return { key: '', hour, load, factor, jammed };
}

function keyOf(map: MapData, buildings: Building[], hour: number) {
  let h = 0;
  for (const b of buildings) {
    const s = `${b.id}${b.kind}${b.level ?? 0}${b.access.x},${b.access.y}`;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return `${hour}|${map.roadsVersion}|${buildings.length}|${h}`;
}

/**
 * Durum değiştiyse (saat, yol ağı, binalar) yükleri yeniden hesaplar ve haritadaki hız çarpanını günceller.
 * Rota maliyeti (pathfinding.tileCost) ve araç hızı (roadSpeedAt) bu çarpanı kullanır.
 */
export function updateTraffic(map: MapData, buildings: Building[], time: number): TrafficState {
  const hour = gameHour(time);
  const key = keyOf(map, buildings, hour);
  if (map.traffic && map.traffic.key === key) return map.traffic;
  const t = computeTraffic(map, buildings, hour);
  t.key = key;
  map.traffic = t;
  return t;
}

/** Hücrenin hız çarpanı (trafik hesaplanmadıysa 1). */
export function congestionAt(map: MapData, i: number) {
  return map.traffic ? map.traffic.factor[i] : 1;
}

/** Güzergâhtaki tıkalı hücre sayısı ve en düşük hız çarpanı (arayüz açıklaması için). */
export function pathTraffic(map: MapData, path: { x: number; y: number }[], from = 0) {
  let jammed = 0, worst = 1;
  for (let k = from; k < path.length; k++) {
    const f = congestionAt(map, path[k].y * map.size + path[k].x);
    if (f < 0.999) { jammed++; worst = Math.min(worst, f); }
  }
  return { jammed, worst };
}
