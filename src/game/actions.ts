import { upgradeInfo as depotUpgradeInfo } from '../sim/build';
import { cancelInfo, demolishInfo, moveInfo, rotateCost, defOf } from '../sim/city';
import type { Sim } from '../sim/sim';
import { msg, type Building, type Msg } from '../sim/types';
import { upgradeStatus } from '../sim/upgrade';

/**
 * v2.0 binaya dokununca açılan işlem menüsü: hangi işlemler GÖSTERİLİR ve hangileri neden kullanılamaz.
 * Kural: oyuncuya ait olmayan yapılarda ve sabit projelerde (köprü, meydan, şehir binaları) uygulanamayan işlemler hiç
 * gösterilmez; gösterilen ama şu an yapılamayan işlemler nedeniyle birlikte pasif görünür.
 */
export type ActionId = 'interior' | 'info' | 'upgrade' | 'move' | 'rotate' | 'remove' | 'haul';
export interface BuildingAction {
  id: ActionId;
  /** null: kullanılabilir; aksi halde pasif ve nedeni */
  reason: Msg | null;
  /** Bilgi amaçlı ek (ör. bedel) */
  cost?: number;
  /** Vurgulu (ör. "Yükseltilebilir") */
  highlight?: boolean;
}

export function buildingActions(sim: Sim, b: Building): BuildingAction[] {
  const out: BuildingAction[] = [{ id: 'info', reason: null }];
  if(b.kind==='depot' && b.owned)out.unshift({id:'interior',reason:null});
  // şantiye (oyuncunun yeni bina inşaatı): bilgi, malzeme taşıma, iptal
  if (b.kind === 'site') {
    if (b.construction?.def === 'bridge') return out; // sabit proje
    const waiting = sim.state.contracts.some((c) => c.internal && c.destId === b.id && c.status === 'accepted' && !c.vehicleId);
    const idle = sim.state.vehicles.some((v) => v.state === 'idle' && !v.contractId);
    out.push({ id: 'haul', reason: !waiting ? msg('r.haulNothing') : !idle ? msg('info.noIdleVehicle') : null });
    const c = cancelInfo(sim, b);
    out.push({ id: 'remove', reason: c.ok ? null : c.reason, cost: c.refund });
    return out;
  }
  if(b.depotWorks)out.push({id:'haul',reason:haulReason(sim,b)});
  // ana depo (şehirle gelen, oyuncunun): bilgi + kapasite yükseltmesi
  if (b.kind === 'depot' && b.owned && b.builtBy !== 'player') {
    const u = depotUpgradeInfo(sim, b.id, 'capacity');
    out.push({ id: 'upgrade', reason: u.ok ? null : u.reason ?? msg('r.upgradeMax'), cost: u.cost });
    return out;
  }
  if (b.builtBy !== 'player') return out;
  // oyuncunun binası
  if (b.kind === 'house') {
    if (b.upgrade) {
      out.push({ id: 'haul', reason: haulReason(sim, b) });
    } else {
      const u = upgradeStatus(sim, b);
      out.push({ id: 'upgrade', reason: u.ok ? null : u.reason, cost: u.cost, highlight: u.ok });
    }
  } else if (b.kind === 'depot') {
    const u = depotUpgradeInfo(sim, b.id, 'capacity');
    out.push({ id: 'upgrade', reason: u.ok ? null : u.reason ?? msg('r.upgradeMax') });
  } else {
    // market büyümesi teslimatla kendiliğinden, hizmet binalarının kademesi yok: nedenle pasif
    out.push({ id: 'upgrade', reason: msg(b.kind === 'market' ? 'r.upgradeMarketGrowth' : 'r.upgradeNotHouse') });
  }
  const mv = moveInfo(sim, b);
  out.push({ id: 'move', reason: mv.ok ? null : mv.reason, cost: mv.cost });
  const def = defOf(b);
  out.push({ id: 'rotate', reason: mv.ok ? null : mv.reason, cost: def ? rotateCost(def) : 0 });
  const d = demolishInfo(sim, b);
  out.push({ id: 'remove', reason: d.ok ? null : d.reason, cost: d.refund });
  return out;
}

function haulReason(sim: Sim, b: Building): Msg | null {
  const waiting = sim.state.contracts.some((c) => c.internal && c.destId === b.id && c.status === 'accepted' && !c.vehicleId);
  if (!waiting) return msg((b.upgrade?.phase ?? b.depotWorks?.phase) === 'work' ? 'r.upgradeWorking' : 'r.haulNothing');
  if (!sim.state.vehicles.some((v) => v.state === 'idle' && !v.contractId)) return msg('info.noIdleVehicle');
  return null;
}

/** Seçim yapılınca işlem menüsü mü (true) yoksa doğrudan bilgi kartı mı açılır. */
export function hasActionMenu(sim: Sim, b: Building) {
  return buildingActions(sim, b).length > 0; // UI-2: her bina bağlamsal kartla açılır
}
