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
