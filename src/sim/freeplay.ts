import type { Sim } from './sim';
import { hasService } from './services';
import { DISTRICTS, districtHouses } from './identity';
import { msg, type Building, type ServiceKind } from './types';

/**
 * v1.9 Serbest oyun hedefleri: iki bölüm bittikten sonra uzun vadeli, kademeli hedefler.
 * - Koşullar oyunun o anki (kayıtlı) durumundan hesaplanır; olay sırasına bağlı değildir.
 * - Her kademe ödülü bir kez verilir: talep edilen kademe `state.freePlay.claimed` içinde kayıtla saklanır.
 *   Kayıt yüklemek, aynı anda iki kez kontrol etmek veya hedefin geçici olarak düşüp yeniden yükselmesi ödülü
 *   tekrar vermez (bkz. tests/freeplay.test.ts).
 * - Hedefler bölüm 2 tamamlanmadan önce sessizce ilerler ama ödül vermez; bölüm 2 bitince sırayla açılır.
 */
export type FreeTrack = 'population' | 'coverage' | 'deliveries' | 'specialization' | 'efficiency';

export interface FreeTier { target: number; reward: { money: number; xp: number } }
export interface FreeTrackDef { id: FreeTrack; unit: 'n' | '%'; tiers: FreeTier[]; /** hedefe dahil olmak için asgari koşul (ör. en az 6 konut) */ min?: number }

export const FREEPLAY: FreeTrackDef[] = [
  { id: 'population', unit: 'n', tiers: [{ target: 80, reward: { money: 1500, xp: 80 } }, { target: 200, reward: { money: 3000, xp: 150 } }, { target: 400, reward: { money: 6000, xp: 250 } }] },
  { id: 'coverage', unit: '%', min: 6, tiers: [{ target: 60, reward: { money: 2000, xp: 100 } }, { target: 80, reward: { money: 4000, xp: 180 } }] },
  { id: 'deliveries', unit: 'n', tiers: [{ target: 50, reward: { money: 1500, xp: 80 } }, { target: 150, reward: { money: 3000, xp: 150 } }, { target: 400, reward: { money: 6000, xp: 250 } }] },
  { id: 'specialization', unit: 'n', tiers: [{ target: 1, reward: { money: 2000, xp: 100 } }, { target: 2, reward: { money: 4000, xp: 200 } }] },
  { id: 'efficiency', unit: '%', min: 30, tiers: [{ target: 85, reward: { money: 2500, xp: 120 } }, { target: 93, reward: { money: 5000, xp: 220 } }] },
];

/** Hizmet kapsamı hesabında sayılan hizmetler */
export const COVERAGE_SERVICES: ServiceKind[] = ['market', 'park', 'school', 'clinic', 'fire', 'police'];

export const freePlayOpen = (sim: Sim) => !!sim.state.chapter2?.completed;
const playerHouses = (sim: Sim) => sim.state.buildings.filter((b: Building) => b.kind === 'house' && b.builtBy === 'player');

/** Bir hedefin şimdiki değeri; `eligible` false ise asgari koşul sağlanmamıştır (ör. kapsam için en az 6 konut). */
export function trackValue(sim: Sim, id: FreeTrack): { cur: number; eligible: boolean; base: number } {
  const s = sim.state;
  switch (id) {
    case 'population': {
      const n = playerHouses(sim).reduce((a, h) => a + Math.floor(h.residents ?? 0), 0);
      return { cur: n, eligible: true, base: n };
    }
    case 'coverage': {
      const hs = playerHouses(sim);
      if (!hs.length) return { cur: 0, eligible: false, base: 0 };
      let ok = 0;
      for (const h of hs) for (const k of COVERAGE_SERVICES) if (hasService(h, k)) ok++;
      return { cur: Math.floor((100 * ok) / (hs.length * COVERAGE_SERVICES.length)), eligible: hs.length >= 6, base: hs.length };
    }
    case 'deliveries':
      return { cur: s.progress.totalDeliveries, eligible: true, base: s.progress.totalDeliveries };
    case 'specialization': {
      const n = DISTRICTS.filter((d) => districtHouses(sim, d).length > 0 && s.districts?.[d]?.identity).length;
      return { cur: n, eligible: true, base: n };
    }
    case 'efficiency': {
      const done = s.progress.totalDeliveries, failed = s.progress.failedContracts;
      const total = done + failed;
      return { cur: total ? Math.floor((100 * done) / total) : 0, eligible: total >= 30, base: total };
    }
  }
}

export const tierKey = (id: FreeTrack, i: number) => `${id}:${i}`;
export function claimedTiers(sim: Sim, id: FreeTrack) {
  const c = sim.state.freePlay?.claimed ?? [];
  return FREEPLAY.find((t) => t.id === id)!.tiers.filter((_, i) => c.includes(tierKey(id, i))).length;
}
/** Sıradaki (talep edilmemiş ilk) kademe; hepsi alındıysa null */
export function nextTier(sim: Sim, id: FreeTrack): { index: number; tier: FreeTier } | null {
  const def = FREEPLAY.find((t) => t.id === id)!;
  const c = sim.state.freePlay?.claimed ?? [];
  const i = def.tiers.findIndex((_, k) => !c.includes(tierKey(id, k)));
  return i < 0 ? null : { index: i, tier: def.tiers[i] };
}

/** Saniyede bir: koşulu sağlanan kademelerin ödülü (tek sefer). Aynı çağrıda bir hedeften en çok bir kademe. */
export function tickFreePlay(sim: Sim) {
  if (!freePlayOpen(sim)) return;
  sim.state.freePlay ??= { claimed: [] };
  for (const def of FREEPLAY) {
    const nx = nextTier(sim, def.id);
    if (!nx) continue;
    const v = trackValue(sim, def.id);
    if (!v.eligible || v.cur < nx.tier.target) continue;
    const key = tierKey(def.id, nx.index);
    if (sim.state.freePlay.claimed.includes(key)) continue;
    sim.state.freePlay.claimed.push(key);
    sim.income(nx.tier.reward.money, 'chapter');
    sim.addXp(nx.tier.reward.xp);
    sim.emit({ type: 'freeplay_tier', id: key });
    sim.notify('success', msg('n.freeTier', { goal: msg(`free.${def.id}.title`), tier: nx.index + 1, amount: nx.tier.reward.money }), `free-${key}`, 0);
  }
}
