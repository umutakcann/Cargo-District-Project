import type { Sim } from './sim';
/** Civilian ambience never changes delivery costs or the simulated population. */
export function cityLifeRoads(sim: Sim): Set<number> | undefined {
  if (sim.state.layout !== 6) return undefined;
  const out = new Set<number>(), n = sim.map.size;
  for (let i = 0; i < n * n; i++) if (sim.map.tiles[i] === 'road') {
    const x = i % n, y = Math.floor(i / n);
    if (sim.ownsTile(x, y) && sim.connected({ x, y })) out.add(i);
  }
  return out;
}
export function cityLifeDemand(sim: Sim, carCap: number) {
  const roads = cityLifeRoads(sim);
  if (!roads) return carCap;
  const homes = sim.state.buildings.filter(b => b.kind === 'house' && b.builtBy === 'player' && sim.connected(b.access));
  const population = homes.reduce((sum, b) => sum + (b.residents ?? 0), 0);
  const businesses = sim.state.buildings.filter(b => b.builtBy === 'player' && (b.kind === 'market' || b.kind === 'fun') && sim.connected(b.access)).length;
  return Math.min(carCap, Math.floor(roads.size / 4), Math.floor(population / 6) + businesses);
}
