import { PRODUCTS, type ProductId } from '../config/balance';
import type { Sim } from './sim';
import type { GameState } from './types';
import { hasService } from './services';

export const PATHS = ['freight', 'neighborhood', 'aviation'] as const;
export type VenturePath = typeof PATHS[number];
export const TECHS = ['routing', 'handling', 'retail'] as const;
export type Technology = typeof TECHS[number];
export type Pace = 'relaxed' | 'standard';
export interface AirRoute { depotId: string; product: ProductId; reserve: number; cashBuffer: number; }
export interface VentureState {
  routes: AirRoute[];
  ranks: Record<VenturePath, number>;
  research: Record<Technology, number>;
  active: { path: VenturePath; pace: Pace; deliveries: number; early: number; flights: number } | null;
}
export const emptyVentures = (): VentureState => ({ ranks: { freight: 0, neighborhood: 0, aviation: 0 }, research: { routing: 0, handling: 0, retail: 0 }, routes: [], active: null });
export function validVentures(v: VentureState): boolean {
  if (!v || !v.ranks || !v.research) return false;
  if (!PATHS.every(k => Number.isInteger(v.ranks[k]) && v.ranks[k] >= 0 && v.ranks[k] <= 8)) return false;
  if (!TECHS.every(k => Number.isInteger(v.research[k]) && v.research[k] >= 0 && v.research[k] <= 3)) return false;
  if (points(v) < 0) return false;
  if (!Array.isArray(v.routes) || v.routes.length > 100 || new Set(v.routes.map(r=>r?.depotId)).size !== v.routes.length || !v.routes.every(r=>r && typeof r.depotId==='string' && Object.hasOwn(PRODUCTS,r.product) && [0,20,40,80].includes(r.reserve) && [500,1000,2000].includes(r.cashBuffer))) return false;
  const a = v.active;
  return a === null || !!a && PATHS.includes(a.path) && v.ranks[a.path] < 8 && ['relaxed', 'standard'].includes(a.pace) && [a.deliveries, a.early, a.flights].every(n => Number.isFinite(n) && n >= 0 && Number.isInteger(n));
}
export const completedVentures = (v: VentureState) => PATHS.reduce((n,k) => n + v.ranks[k], 0);
export const points = (v: VentureState) => completedVentures(v) * 2 - TECHS.reduce((n,k) => n + v.research[k] * (v.research[k] + 1), 0);
export const researchFactor = (s: GameState, k: Technology) => (s.ventures?.research[k] ?? 0) * (k === 'handling' ? .1 : .05);
export const roadTravelCost = (s: GameState, base: number) => base * (1 - researchFactor(s,'routing'));
export const handlingDuration = (s: GameState, base: number) => base * (1 - researchFactor(s,'handling'));
export const retailRevenue = (s: GameState, base: number) => base * (1 + researchFactor(s,'retail'));
export function ventureLock(sim: Sim, path: VenturePath): 'lab.finished' | 'lab.needAir' | null {
  if (sim.state.ventures.ranks[path] >= 8) return 'lab.finished';
  if (path === 'aviation' && !sim.ownedDepots().some(b => b.airLink)) return 'lab.needAir';
  return null;
}
export function startVenture(sim: Sim, path: VenturePath, pace: Pace) {
  if (!PATHS.includes(path) || !['relaxed','standard'].includes(pace) || sim.state.ventures.active || ventureLock(sim,path)) return false;
  const s = sim.state;
  s.ventures.active = { path, pace, deliveries: s.progress.totalDeliveries, early: s.progress.earlyDeliveries, flights: (s.logistics?.completed ?? 0) };
  return true;
}
export interface Objective { id: 'deliveries' | 'early' | 'homes' | 'parks' | 'population' | 'flights'; cur: number; target: number; }
export function ventureObjectives(sim: Sim, path: VenturePath, pace: Pace): Objective[] {
  const s = sim.state, rank = s.ventures.ranks[path], a = s.ventures.active?.path === path ? s.ventures.active : null;
  const scale = pace === 'relaxed' ? .65 : 1;
  const target = (n: number) => Math.max(1, Math.ceil(n * scale));
  const deliveries = Math.max(0, s.progress.totalDeliveries - (a?.deliveries ?? s.progress.totalDeliveries));
  if (path === 'freight') return [
    { id:'deliveries',cur:deliveries,target:target([4,8,14,22,32,44,60,80][rank] ?? 80) },
    { id:'early',cur:Math.max(0,s.progress.earlyDeliveries-(a?.early ?? s.progress.earlyDeliveries)),target:target(rank+1) },
  ];
  if (path === 'aviation') return [
    { id:'flights',cur:Math.max(0,(s.logistics?.completed ?? 0)-(a?.flights ?? (s.logistics?.completed ?? 0))),target:target([1,2,3,5,7,10,14,20][rank] ?? 20) },
    { id:'deliveries',cur:deliveries,target:target(3+rank*3) },
  ];
  const homes = s.buildings.filter(b=>b.kind==='house' && b.builtBy==='player');
  return [
    { id:'population',cur:homes.reduce((n,h)=>n+Math.floor(h.residents??0),0),target:target([8,20,40,65,95,135,190,260][rank] ?? 260) },
    { id:'parks',cur:homes.filter(h=>hasService(h,'park')).length,target:target([1,2,3,4,5,6,8,10][rank] ?? 10) },
    { id:'deliveries',cur:deliveries,target:target(2+rank*2) },
  ];
}
export function ventureReward(rank: number, pace: Pace) { return Math.round((450 + rank*200)*(pace==='relaxed'?.75:1)); }
export function claimVenture(sim: Sim) {
  const v=sim.state.ventures,a=v.active;
  if (!a || ventureObjectives(sim,a.path,a.pace).some(o=>o.cur<o.target)) return false;
  const reward=ventureReward(v.ranks[a.path],a.pace);
  v.ranks[a.path]++; v.active=null;
  sim.income(reward,'chapter'); sim.addXp(40);
  return true;
}
export function researchCost(v: VentureState,k: Technology) { const n=v.research[k]+1; return {points:n*2,cash:n*600}; }
export function researchReason(sim: Sim,k: Technology): 'lab.max' | 'lab.pointsNeeded' | 'ops.noCash' | null {
  const v=sim.state.ventures,c=researchCost(v,k);
  if(v.research[k]>=3)return 'lab.max';
  if(points(v)<c.points)return 'lab.pointsNeeded';
  if(!sim.canAfford(c.cash))return 'ops.noCash';
  return null;
}
export function buyResearch(sim: Sim,k: Technology) {
  if(!TECHS.includes(k)||researchReason(sim,k))return false;
  sim.expense(researchCost(sim.state.ventures,k).cash,'depot_upgrade');
  sim.state.ventures.research[k]++;
  return true;
}
/** Deterministic advice from actual city state, not a simulated AI character. */
export function cityAdvice(sim: Sim): 'roads' | 'stock' | 'fleet' | 'homes' | 'air' | 'projects' {
  if(sim.state.buildings.some(b=>b.owned&&!sim.connected(b.access)))return 'roads';
  if(sim.state.buildings.some(b=>b.kind==='market'&&b.builtBy==='player'&&(b.stock.processed_food??0)<1))return 'stock';
  if(sim.state.contracts.some(c=>c.status==='accepted'&&!c.vehicleId))return 'fleet';
  if(!sim.state.buildings.some(b=>b.kind==='house'&&b.builtBy==='player'))return 'homes';
  if(sim.level>=2&&!sim.ownedDepots().some(b=>b.airLink))return 'air';
  return 'projects';
}
