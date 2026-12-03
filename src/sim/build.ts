import { depotWorkSpec, planDepotSupply } from './depotWorks';
import { DEPOT } from '../config/balance';
import type { Sim } from './sim';
import { msg, type Msg, type Point } from './types';
import { createBuilding } from './world';
import { fail, type Check } from './contracts';

export interface PlacementCheck {
  ok: boolean;
  reason: Msg | null;
  access: Point | null;
  cost: number;
}

/** Depo yerleştirme doğrulaması: parsel, sınır, çakışma, yol bağlantısı, para. */
export function checkDepotPlacement(sim: Sim, x: number, y: number): PlacementCheck {
  const { w, h } = DEPOT.footprint;
  const n = sim.map.size;
  const cost = DEPOT.buildCost;
  const bad = (k: string, p?: Msg['p']): PlacementCheck => ({ ok: false, reason: msg(k, p), access: null, cost });
  if (sim.level < DEPOT.buildUnlockLevel) return bad('r.levelRequired', { level: DEPOT.buildUnlockLevel });
  if (x < 0 || y < 0 || x + w > n || y + h > n) return bad('r.outOfBounds');
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const t = sim.map.tiles[yy * n + xx];
      if (t === 'road') return bad('r.onRoad');
      if (sim.state.buildings.some((b) => xx >= b.x && xx < b.x + b.w && yy >= b.y && yy < b.y + b.h)) return bad('r.overlap');
      if (t !== 'lot') return bad('r.notLot');
    }
  // yol bağlantısı: ayak izinin kenarına bitişik yol hücresi
  const cands: Point[] = [];
  for (let xx = x; xx < x + w; xx++) cands.push({ x: xx, y: y - 1 }, { x: xx, y: y + h });
  for (let yy = y; yy < y + h; yy++) cands.push({ x: x - 1, y: yy }, { x: x + w, y: yy });
  const access = cands.find((p) => p.x >= 0 && p.y >= 0 && p.x < n && p.y < n && sim.map.tiles[p.y * n + p.x] === 'road') ?? null;
  if (!access) return bad('r.noRoadAccess');
  const home = sim.ownedDepots()[0];
  if (home && !Number.isFinite(sim.routeTiles(access, home.access))) return bad('r.disconnected');
  if (!sim.canAfford(cost)) return { ok: false, reason: msg('r.noMoney', { amount: cost }), access, cost };
  return { ok: true, reason: null, access, cost };
}

export function placeDepot(sim: Sim, x: number, y: number): Check {
  const chk = checkDepotPlacement(sim, x, y);
  if (!chk.ok || !chk.access) {
    if (chk.reason?.k === 'r.noMoney') sim.notify('error', chk.reason, 'no-money');
    return { ok: false, reason: chk.reason ?? msg('r.cannotPlace') };
  }
  sim.expense(chk.cost, 'depot_build');
  const count = sim.ownedDepots().length + 1;
  const b = createBuilding(sim.newId('pb'), 'depot', msg('place.depotN', { n: count }), x, y, chk.access, true);
  sim.state.buildings.push(b);
  sim.emit({ type: 'depot_built' });
  sim.notify('success', msg('n.depotBuilt', { depot: b.name }), `build-${b.id}`, 0);
  return { ok: true };
}

export type UpgradeKind = 'capacity' | 'dock';

export function upgradeInfo(sim: Sim, depotId: string, kind: UpgradeKind) {
  const b = sim.building(depotId);
  if(!b || b.kind!=='depot' || !b.owned) return {ok:false,reason:msg('r.notFound'),cost:0,level:0,max:0};
  const level = kind === 'capacity' ? b.capacityLevel : b.dockLevel;
  const costs = kind === 'capacity' ? DEPOT.capacityUpgradeCost : DEPOT.dockUpgradeCost;
  const max = costs.length - 1;
  if(b.depotWorks)return {ok:false,reason:msg('works.running'),cost:0,level,max};
  if (level >= max) return { ok: false, reason: msg('r.maxLevel'), cost: 0, level, max };
  const cost = costs[level + 1];
  const need = DEPOT.upgradeUnlockLevel[level + 1];
  if (sim.level < need) return { ok: false, reason: msg('r.levelRequired', { level: need }), cost, level, max };
  if (!sim.canAfford(cost)) return { ok: false, reason: msg('r.noMoney', { amount: cost }), cost, level, max };
  return { ok: true, reason: null as Msg | null, cost, level, max };
}

export function upgradeDepot(sim: Sim, depotId: string, kind: UpgradeKind): Check {
  const b = sim.building(depotId);
  if (!b || b.kind !== 'depot' || !b.owned) return fail('r.notFound');
  const info = upgradeInfo(sim, depotId, kind);
  if (!info.ok) return { ok: false, reason: info.reason! };
  sim.expense(info.cost, 'depot_upgrade');
  const to=info.level+1,spec=depotWorkSpec(kind,to);
  b.depotWorks={kind,to,required:spec.materials,delivered:0,phase:'materials',elapsed:0,duration:spec.seconds,paid:info.cost};
  planDepotSupply(sim,b);
  sim.state.progress.upgradesBought += 1;
  sim.notify('info', msg('works.started', { n:spec.materials, s:spec.seconds }), `up-start-${b.id}`, 0);
  return { ok: true };
}
