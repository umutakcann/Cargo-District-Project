import type { Sim } from '../sim/sim';
import { msg, type Building, type Msg } from '../sim/types';
import { houseCap, houseLevel, isService } from '../sim/services';
import type { ActionId, BuildingAction } from './actions';

/**
 * UI-2 (3.35.0) bağlamsal seçim kartı: binaya dokununca tek satır başlık + tek satır durum + en fazla 3 birincil eylem.
 * Taşı / Döndür / Kaldır ve şu an yapılamayan işlemler "Diğer" menüsüne iner (nedenleri orada yazılı görünür).
 */
export const PRIMARY_MAX = 3;
/** Birincil adaylar (öncelik sırasıyla). 'info' her zaman son birincil: ayrıntılı kart. */
const PRIMARY_ORDER: ActionId[] = ['interior', 'haul', 'upgrade'];

export interface ActionSplit { primary: BuildingAction[]; secondary: BuildingAction[] }

export function splitActions(acts: BuildingAction[]): ActionSplit {
  const primary: BuildingAction[] = [];
  for (const id of PRIMARY_ORDER) {
    const a = acts.find((x) => x.id === id && !x.reason);
    if (a && primary.length < PRIMARY_MAX - 1) primary.push(a);
  }
  // yapılabilir ana işlem yoksa ilk pasif aday birincilde kalır: oyuncu "neden olmuyor"u tek dokunuşla görür
  if (!primary.length) {
    const off = PRIMARY_ORDER.map((id) => acts.find((x) => x.id === id)).find((x) => !!x);
    if (off) primary.push(off);
  }
  const info = acts.find((x) => x.id === 'info');
  if (info) primary.push(info);
  const secondary = acts.filter((x) => !primary.includes(x));
  return { primary, secondary };
}

/** Kartın tek satır durumu (sayılar simülasyondan; uydurma yok). */
export function selectionStatus(sim: Sim, b: Building): Msg {
  if (b.kind === 'site' && b.construction) {
    const c = b.construction;
    if (c.phase === 'materials') return msg('sel.siteMaterials', { d: Math.floor(c.delivered), n: c.required });
    return msg(c.phase === 'foundation' ? 'sel.siteFoundation' : 'sel.siteFrame');
  }
  if (b.kind === 'depot' && b.owned) {
    const used = Math.max(0, Math.round(sim.depotUsed(b) - b.incoming));
    return msg('sel.depot', { u: used, n: sim.depotStorage(b), v: sim.vehiclesAt(b).length });
  }
  if (b.kind === 'house') {
    if (b.upgrade) return msg('sel.houseUpgrading', { l: houseLevel(b) });
    return msg('sel.house', { l: houseLevel(b), p: Math.floor(b.residents ?? 0), n: houseCap(b) });
  }
  if (b.kind === 'market' && b.builtBy) return msg('sel.market', { u: b.sales?.units ?? 0 });
  if (isService(b.kind)) return msg('sel.service', { n: b.users ?? 0 });
  return msg(b.owned ? 'info.yourDepot' : `bkind.${b.kind}`);
}
