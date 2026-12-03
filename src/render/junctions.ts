/**
 * 3.0 kavşak donanımı yerleşimi (saf işlev; birim testli). Kaldırım köşesi: yol hücresinin iki komşusu (dx ve dy yönünde)
 * yol, aradaki çapraz hücre yol değil. Bu, tek ve iki şeritli (2 hücre) yollarda yalnız gerçek köşeleri verir; düz geniş
 * yolun ortasına direk konmaz. Dört yönlü kavşak hücresi (4 yol komşusu) → trafik lambası; üç yönlü → bir dur levhası.
 * Direk hücrenin bordür bandında (merkezden 0,545; asfalt 0,5, bordür 0,59): şeride ve yaya geçidine girmez.
 */
export interface SignalPlacement { x: number; z: number; rot: number; scale: number; tile: [number, number] }
export const KERB = 0.545;
export function junctionSignals(isRoad: (x: number, y: number) => boolean, n: number) {
  const lights: SignalPlacement[] = [], stops: SignalPlacement[] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!isRoad(x, y)) continue;
    const k = +isRoad(x - 1, y) + +isRoad(x + 1, y) + +isRoad(x, y - 1) + +isRoad(x, y + 1);
    if (k < 3) continue;
    let stopDone = false;
    for (const [dx, dy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      if (!isRoad(x + dx, y) || !isRoad(x, y + dy) || isRoad(x + dx, y + dy)) continue;
      const p: SignalPlacement = { x: x + 0.5 + dx * KERB, z: y + 0.5 + dy * KERB, rot: Math.atan2(-dx, -dy), scale: 0.42, tile: [x, y] };
      if (k === 4) lights.push(p);
      else if (!stopDone) { stops.push({ ...p, scale: 0.32 }); stopDone = true; }
    }
  }
  return { lights, stops };
}
