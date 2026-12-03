import type { AirRoute } from './ventures';
import { PRODUCTS, SIM_SECONDS_PER_GAME_HOUR, type ProductId, type VehicleTypeId } from '../config/balance';
import { estimate } from './contracts';
import { houseCap, taxFor } from './services';
import type { Sim } from './sim';
import type { Building } from './types';
import { msg } from './types';

export const AIR_LINK_COST = 1800;
export const AIR_DURATION = 150;
export const AIR_FEE = 60;
export const AIR_QTY = 20;
export interface AirFlight { id: string; depotId: string; product: ProductId; amount: number; startedAt: number; paid: boolean; }
export interface LogisticsState { flights: AirFlight[]; completed: number; revenue: number; }
export const emptyLogistics = (): LogisticsState => ({ flights: [], completed: 0, revenue: 0 });
export function flightPhase(f: AirFlight, time: number) {
  const t = Math.max(0, time - f.startedAt);
  return t < 12 ? 'loading' : t < 22 ? 'taxi' : t < 32 ? 'takeoff' : t < 118 ? 'flight' : t < 130 ? 'landing' : t < AIR_DURATION ? 'unloading' : 'done';
}
export function activeFlight(sim: Sim, id: string) { return sim.state.logistics?.flights.find(f => f.depotId === id && !f.paid); }
export function airLinkReason(sim: Sim, b: Building): string | null {
  if (!b.owned || b.kind !== 'depot') return 'ops.notDepot';
  if (b.airLink) return 'ops.already';
  if (sim.level < 2) return 'ops.needLevel';
  if (!sim.canAfford(AIR_LINK_COST)) return 'ops.noCash';
  if (!sim.connected(b.access)) return 'ops.noRoad';
  return null;
}
export function openAirLink(sim: Sim, id: string) {
  const b = sim.building(id); if (!b || airLinkReason(sim, b)) return false;
  sim.expense(AIR_LINK_COST, 'depot_upgrade'); b.airLink = true; return true;
}
export function dispatchReason(sim: Sim, b: Building, p: ProductId): string | null {
  if (!b.owned || b.kind !== 'depot' || !b.airLink) return 'ops.needLink';
  if (activeFlight(sim, b.id)) return 'ops.busy';
  if (!sim.connected(b.access)) return 'ops.noRoad';
  if (sim.available(b, p) < AIR_QTY) return 'ops.noStock';
  if (!sim.canAfford(AIR_FEE)) return 'ops.noCash';
  return null;
}
export function dispatchAir(sim: Sim, id: string, p: ProductId) {
  const b = sim.building(id);
  if (!(p in PRODUCTS) || !b || dispatchReason(sim, b, p)) return false;
  const l = sim.state.logistics ??= emptyLogistics();
  sim.expense(AIR_FEE, 'distance'); b.stock[p] = (b.stock[p] ?? 0) - AIR_QTY;
  l.flights.push({ id: sim.newId('air'), depotId: id, product: p, amount: AIR_QTY, startedAt: sim.state.time, paid: false });
  return true;
}
export function airRevenue(p: ProductId) { return Math.round(PRODUCTS[p].unitValue * AIR_QTY * 2.2); }
export function tickLogistics(sim: Sim) {
  const l = sim.state.logistics; if (!l) return;
  for (const f of l.flights) {
    if (f.paid || sim.state.time - f.startedAt < AIR_DURATION) continue;
    f.paid = true;
    const revenue = airRevenue(f.product);
    sim.income(revenue, 'contract'); sim.addXp(15); l.completed++; l.revenue += revenue;
    sim.notify('success', msg('ops.flightDone', { amount: revenue }), f.id, 0);
  }
  l.flights = l.flights.filter(f => !f.paid || sim.state.time - f.startedAt < AIR_DURATION + 30);
  tickAirRoutes(sim);
}
/** Yeni alanları onar; ödeme tamamlanmış uçuş tekrar ücret üretmez. */
export function normalizeLogistics(simState: import('./types').GameState) {
  const l = simState.logistics ?? emptyLogistics();
  const seen = new Set<string>();
  l.flights = (Array.isArray(l.flights) ? l.flights : []).filter(f => {
    if (!f || typeof f.id !== 'string' || seen.has(f.id) || !simState.buildings.some(b=>b.id===f.depotId && b.kind==='depot' && b.owned) || !(f.product in PRODUCTS) || f.amount !== AIR_QTY || !Number.isFinite(f.startedAt) || f.startedAt < 0 || f.startedAt > simState.time || typeof f.paid !== 'boolean') return false;
    seen.add(f.id); return true;
  });
  l.completed = Number.isFinite(l.completed) ? Math.max(0, Math.floor(l.completed)) : 0;
  l.revenue = Number.isFinite(l.revenue) ? Math.max(0, l.revenue) : 0;
  simState.logistics = l;
}
export function cityPopulation(sim: Sim) {
  const homes = sim.state.buildings.filter(b=>b.kind==='house');
  const population = sim.population();
  const capacity = homes.reduce((a,b)=>a+houseCap(b),0);
  const supplied = homes.reduce((a,b)=>a+(b.supplied?Math.floor(b.residents??0):0),0);
  const happiness = population ? Math.round(homes.reduce((a,b)=>a+(b.sat??50)*Math.floor(b.residents??0),0)/population) : 0;
  const jobs = sim.state.buildings.reduce((a,b)=>a+ (b.kind==='depot'&&b.owned ? 8+b.capacityLevel*4 : b.kind==='market'&&b.builtBy==='player'?6 : 0),0);
  const workforce = Math.floor(population*0.6);
  return { population, capacity, supplied, happiness, jobs, workforce, employed:Math.min(jobs,workforce), tax:Math.round(homes.reduce((a,b)=>a+taxFor(b),0)) };
}

/** Optional automatic air service; no stock or money is created and simulation pause stops it. */
export function airRouteReason(sim: Sim, route: AirRoute): string | null {
  if (sim.state.ventures.ranks.aviation < 1) return 'auto.locked';
  const b=sim.building(route.depotId);
  if (!b) return 'ops.notDepot';
  const reason=dispatchReason(sim,b,route.product);
  if (reason) return reason;
  if (sim.available(b,route.product)-AIR_QTY < route.reserve) return 'auto.reserveWait';
  if (sim.state.cash-AIR_FEE < route.cashBuffer) return 'auto.cashWait';
  return null;
}
export function configureAirRoute(sim: Sim, route: AirRoute): boolean {
  const b=sim.building(route.depotId);
  if(sim.state.ventures.ranks.aviation<1 || !b?.owned || b.kind!=='depot' || !b.airLink || !Object.hasOwn(PRODUCTS,route.product) || ![0,20,40,80].includes(route.reserve) || ![500,1000,2000].includes(route.cashBuffer))return false;
  sim.state.ventures.routes=sim.state.ventures.routes.filter(r=>r.depotId!==route.depotId);
  sim.state.ventures.routes.push({...route});
  return true;
}
export function stopAirRoute(sim: Sim,id:string) {sim.state.ventures.routes=sim.state.ventures.routes.filter(r=>r.depotId!==id);}
export function tickAirRoutes(sim: Sim) {
  for(const route of sim.state.ventures?.routes??[]) if(!airRouteReason(sim,route))dispatchAir(sim,route.depotId,route.product);
}

/**
 * 3.27 · Hava mı kara mı? Aynı depodan aynı ürün için gerçek seçenekleri yan yana koyar.
 * Hava: sabit 20 birim, ücret ve gelir oyunun kendi sabitleri. Kara: bu depodan çıkan açık dış sözleşmelerin
 * en kârlısı, gideri sahip olunan en uygun araçla `estimate` ile. Kara alıcısı yoksa null döner (uydurma gelir yok).
 */
export function airVsLand(sim: Sim, depot: Building, p: ProductId) {
  const hour = SIM_SECONDS_PER_GAME_HOUR;
  const air = { units: AIR_QTY, net: airRevenue(p) - AIR_FEE, perUnit: (airRevenue(p) - AIR_FEE) / AIR_QTY, hours: AIR_DURATION / hour,
    reason: dispatchReason(sim, depot, p) };
  let land: { id: string; units: number; net: number; perUnit: number; hours: number; vehicle: VehicleTypeId } | null = null;
  const types = [...new Set(sim.state.vehicles.filter(v => v.homeDepotId === depot.id).map(v => v.type))];
  for (const c of sim.state.contracts) {
    if (c.internal || c.lineId || c.status !== 'open' || c.sourceId !== depot.id || c.product !== p) continue;
    for (const ty of types) {
      const e = estimate(sim, c, ty); if (!e.reachable) continue;
      const net = c.payment - e.cost;
      if (!land || net / c.quantity > land.perUnit) land = { id: c.id, units: c.quantity, net, perUnit: net / c.quantity, hours: e.hours, vehicle: ty };
    }
  }
  return { air, land };
}
