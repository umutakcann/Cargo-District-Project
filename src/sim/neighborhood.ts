import type { Sim } from './sim';
import { taxFor } from './services';
import { cityLifeDemand } from './cityLife';

/**
 * 3.26 · Büyüyen şehir: mahallenin "önce / şimdi" ölçümü.
 * Önce = parsel satın alındığı andaki şehir geneli (kayıtta `land.since`); şimdi = canlı simülasyon.
 * Görsel/ekonomi kuralı değiştirmez; yalnız okur ve satın alma anında bir kez yazar.
 */
export interface CitySnap { t: number; pop: number; houses: number; served: number; tax: number; cars: number }
export const CAR_CAP = 28;

export function cityMetrics(sim: Sim): CitySnap {
  let pop = 0, houses = 0, served = 0, tax = 0;
  for (const b of sim.state.buildings) if (b.kind === 'house') {
    houses++; pop += Math.floor(b.residents ?? 0); if (b.supplied) served++; tax += taxFor(b);
  }
  return { t: sim.state.time, pop, houses, served, tax: Math.round(tax), cars: cityLifeDemand(sim, CAR_CAP) };
}

export function parcelMetrics(sim: Sim, id: number) {
  const m = sim.map, p = m.parcels.find(q => q.id === id)!;
  const inside = (x: number, y: number) => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1;
  let houses = 0, residents = 0, sites = 0, linked = 0, roads = 0, connected = 0;
  for (const b of sim.state.buildings) if (inside(b.x, b.y)) {
    if (b.kind === 'house') { houses++; residents += Math.floor(b.residents ?? 0); if (sim.connected(b.access)) linked++; }
    if (b.kind === 'site') sites++;
  }
  for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) if (m.tiles[y * m.size + x] === 'road') { roads++; if (sim.connected({ x, y })) connected++; }
  return { houses, residents, sites, linked, roads, connected };
}

export function snapshotParcel(sim: Sim, id: number) {
  const land = sim.state.land;
  (land.since ??= {})[id] = cityMetrics(sim);
}
export function dropParcelSnapshot(sim: Sim, id: number) { if (sim.state.land.since) delete sim.state.land.since[id]; }

export function parcelImpact(sim: Sim, id: number) {
  const before = sim.state.land.since?.[id] ?? null, now = cityMetrics(sim), here = parcelMetrics(sim, id);
  return { before, now, here };
}

/** Eski/bozuk kayıtta `since` güvenle temizlenir: yalnız sayısal alanlı girdiler kalır. */
export function sanitizeSince(x: unknown): Record<number, CitySnap> | undefined {
  if (!x || typeof x !== 'object') return undefined;
  const out: Record<number, CitySnap> = {};
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
    const o = v as Record<string, unknown>;
    if (!o || typeof o !== 'object' || !Number.isFinite(Number(k))) continue;
    const keys = ['t', 'pop', 'houses', 'served', 'tax', 'cars'] as const;
    if (keys.every(key => typeof o[key] === 'number' && Number.isFinite(o[key] as number)))
      out[Number(k)] = Object.fromEntries(keys.map(key => [key, o[key]])) as unknown as CitySnap;
  }
  return out;
}
