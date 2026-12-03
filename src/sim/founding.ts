import type { Sim } from './sim';
export const firstDepotPending = (sim: Sim) => sim.state.layout === 6 && !sim.state.chapter.flags.includes('foundingDepotPlaced');
export function foundingPhase(sim: Sim): 'depot' | 'roads' | null {
  if (sim.state.layout !== 6) return null;
  if (firstDepotPending(sim)) return 'depot';
  return sim.state.chapter.flags.includes('foundingConnected') ? null : 'roads';
}
export function foundingConnected(sim: Sim) {
  const farm = sim.state.buildings.find(b => b.kind === 'farm');
  return !firstDepotPending(sim) && !!farm && sim.connected(farm.access);
}
/** The existing regional road at the plot edge; no road is built for the player. */
export function foundingRoadExit(sim: Sim) {
  const p = sim.map.parcels.find(p => p.starter)!;
  const n = sim.map.size;
  for (let y = p.y0; y <= p.y1; y++) for (const x of [p.x0 - 1, p.x1 + 1])
    if (x >= 0 && x < n && sim.map.tiles[y * n + x] === 'road') return { x, y };
  for (let x = p.x0; x <= p.x1; x++) for (const y of [p.y0 - 1, p.y1 + 1])
    if (y >= 0 && y < n && sim.map.tiles[y * n + x] === 'road') return { x, y };
  return null;
}

/**
 * 3.24 kuruluş önerisi: ilk depo, bölge yolu ucuyla AYNI satıra/sütuna bakan girişle ve aradaki hücreler boş/sahipli
 * olacak şekilde, kıyı tarafında (yol ucundan ~7 hücre içeride) önerilir. Böylece ilk yol tek düz çizgiyle bağlanır.
 * Yalnızca öneridir: oyuncu nişangâhı başka yere kaydırabilir; kurallar (checkPlacement) aynıdır.
 */
export function suggestFoundingDepot(sim: Sim, checkPlacement: (sim: Sim, def: 'depot', x: number, y: number, rot: 0 | 1 | 2 | 3) => { ok: boolean; x: number; y: number; w: number; h: number; access: { x: number; y: number } }, blocked: (x: number, y: number) => boolean) {
  const exit = foundingRoadExit(sim);
  const p = sim.map.parcels.find(q => q.starter);
  if (!exit || !p) return null;
  let best: { x: number; y: number; rot: 0 | 1 | 2 | 3; w: number; h: number; score: number } | null = null;
  for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) for (const rot of [0, 1, 2, 3] as const) {
    const c = checkPlacement(sim, 'depot', x, y, rot);
    if (!c.ok) continue;
    const a = c.access;
    const straight = a.y === exit.y ? 'h' : a.x === exit.x ? 'v' : null;
    if (!straight) continue;
    const len = straight === 'h' ? Math.abs(exit.x - a.x) : Math.abs(exit.y - a.y);
    if (len < 3) continue;
    let clear = true;
    for (let k = 0; k < len && clear; k++) {
      const tx = straight === 'h' ? a.x + Math.sign(exit.x - a.x) * k : a.x;
      const ty = straight === 'v' ? a.y + Math.sign(exit.y - a.y) * k : a.y;
      // depo ayak izi yolun üstünde olmamalı
      if (tx >= c.x && tx < c.x + c.w && ty >= c.y && ty < c.y + c.h) clear = false;
      else if (blocked(tx, ty)) clear = false;
    }
    if (!clear) continue;
    const score = Math.abs(len - 7);
    if (!best || score < best.score) best = { x: c.x, y: c.y, rot, w: c.w, h: c.h, score };
  }
  return best && { x: best.x, y: best.y, rot: best.rot, w: best.w, h: best.h };
}
