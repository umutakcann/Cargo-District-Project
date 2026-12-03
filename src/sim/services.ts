import { firstDepotPending } from './founding';
import { identityMods } from './identity';
import { BUILDS, CITY, FIRE, FUN, HOUSING, POPULATION, SERVICE_IDS, type BuildDefId, type ServiceDef, type ServiceId, PACKAGING } from '../config/city';
import type { Sim } from './sim';
import type { Check } from './contracts';
import { msg, type Building, type Point, type ServiceKind } from './types';

/**
 * Şehir hizmetleri ve konut gelişimi (v1.7).
 *
 * Kurallar:
 * - Hizmet erişimi yol bağlantısına bakar: park yürüme mesafesiyle (kuş uçuşu), diğerleri yol üzerindeki rota uzunluğuyla.
 * - Okul ve sağlık merkezinin kapasitesi vardır: en yakın konuttan başlayarak kademe kapasitesi kadar yer ayrılır.
 * - Konut kademesi koşullar kesintisiz sağlanınca yükselir; koşul kaybolursa telafi süresi sonunda bir kademe geriler.
 * - Birinci kademe konut için hiçbir yeni hizmet zorunlu değildir (Bölüm 1 değişmez).
 * - Tüm değerler simülasyonda hesaplanır; görsel efektler para veya nüfus değiştirmez.
 */

export const isService = (k: Building['kind']): k is ServiceId => (SERVICE_IDS as string[]).includes(k);

/** Bir bina türü şu an inşa edilebilir mi (seviye ve köprü koşulu). */
export function buildLock(sim: Sim, id: BuildDefId): Check {
  if (id === 'depot' && firstDepotPending(sim)) return { ok: true };
  const d = BUILDS[id];
  if (d.afterBridge && sim.state.bridge !== 'done') return { ok: false, reason: msg('r.unlockBridge') };
  if (sim.level < d.unlockLevel) return { ok: false, reason: msg('r.levelRequired', { level: d.unlockLevel }) };
  return { ok: true };
}

const center = (b: { x: number; y: number; w: number; h: number }) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** Bir hizmet noktasının bir konuta erişimi var mı (hizmetin türüne göre). Uzaklık döner; erişim yoksa Infinity. */
export function serviceDistance(sim: Sim, svc: ServiceDef, from: { access: Point; x: number; y: number; w: number; h: number }, h: Building) {
  if (svc.access === 'walk') {
    const a = center(from), b = center(h);
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    return d <= svc.range ? d : Infinity;
  }
  const d = sim.routeTiles(from.access, h.access);
  return d <= svc.range ? d : Infinity;
}

/** Konutlar (tamamlanmış) */
export const housesOf = (sim: Sim) => sim.state.buildings.filter((b) => b.kind === 'house');

/** Yerleştirme önizlemesi: bu konumdan hizmet verilebilecek konutlar. */
export function previewCoverage(sim: Sim, def: BuildDefId, spot: { access: Point; x: number; y: number; w: number; h: number }) {
  const svc = BUILDS[def].service ?? (def === 'market' ? ({ access: 'road', range: CITY.marketRangeTiles, upkeep: 0, satisfaction: 0 } as ServiceDef) : null);
  if (!svc) return null;
  // önizlemede giriş henüz yol ağına bağlı değilse rota yok: kapsama sıfır
  const houses = housesOf(sim).filter((h) => Number.isFinite(serviceDistance(sim, svc, spot, h)));
  return { range: svc.range, access: svc.access, houses: houses.map((h) => h.id) };
}

/** Yol üzerinden menzil içindeki yol hücreleri (önizlemede kapsama alanı çizimi için). */
export function roadReach(sim: Sim, from: Point, range: number): Point[] {
  const m = sim.map, n = m.size;
  const start = from.y * n + from.x;
  if (m.tiles[start] !== 'road') return [];
  const dist = new Int16Array(n * n).fill(-1);
  dist[start] = 0;
  const q = [start];
  const out: Point[] = [];
  for (let h = 0; h < q.length; h++) {
    const i = q[h];
    const x = i % n, y = (i - x) / n;
    out.push({ x, y });
    if (dist[i] >= range) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
      const j = ny * n + nx;
      if (dist[j] < 0 && m.tiles[j] === 'road') { dist[j] = dist[i] + 1; q.push(j); }
    }
  }
  return out;
}

/** Marketin hizmet düzeyi: oyuncu marketinde talebin karşılanma oranı; şehir marketlerinde stok varsa tam. */
export function serviceOf(m: Building) {
  if (m.builtBy === 'player') return m.service ?? 0;
  return (m.stock.processed_food ?? 0) >= 1 ? 1 : 0;
}

/** Konutun kademesi için gereken hizmetler */
export const LEVEL_NEEDS: Record<2 | 3, ServiceKind[]> = {
  2: ['market', 'park', 'school'],
  3: ['market', 'park', 'school', 'clinic', 'fire', 'police'],
};

export const houseLevel = (h: Building) => h.level ?? 1;
/** Konutun şu anki kapasitesi (yangın hasarında yarıya iner) */
export function houseCap(h: Building) {
  const cap = HOUSING.capacity[houseLevel(h)];
  return h.fire?.phase === 'damaged' ? Math.floor(cap / 2) : cap;
}
const has = (h: Building, k: ServiceKind) => {
  if (k === 'market') return !!h.supplied;
  const v = h.svc?.[k];
  return !!v && v !== 'full';
};
export const hasService = has;
/** Bir üst kademe için eksik hizmetler (en üst kademede boş) */
export function missingFor(h: Building, level: 2 | 3): ServiceKind[] {
  return LEVEL_NEEDS[level].filter((k) => !has(h, k));
}

/**
 * Konutların hizmet erişimi, memnuniyeti, kademesi ve kademeli nüfusu; eğlence merkezinin ziyaretçi talebi.
 * Çağrı aralığı: saniyede bir (dt sim-saniye).
 */
export function updateServices(sim: Sim, dt = 1) {
  const all = sim.state.buildings;
  const markets = all.filter((b) => b.kind === 'market' && sim.isUnlocked(b));
  const houses = all.filter((b) => b.kind === 'house');
  for (const m of markets) m.demand = 0;
  const services = all.filter((b) => isService(b.kind) && !b.construction);
  for (const s of services) { s.users = 0; if (s.kind === 'fun') s.demand = FUN.baseVisitorsPerHour; }
  const plaza = all.find((b) => b.kind === 'plaza' && b.open);

  // 1) market erişimi (önceki sürümle aynı kural)
  const mktOf = new Map<string, Building>();
  for (const h of houses) {
    h.svc = {};
    let best: { m: Building; d: number } | null = null;
    for (const m of markets) {
      const d = sim.routeTiles(h.access, m.access);
      if (d <= CITY.marketRangeTiles && (!best || serviceOf(m) > serviceOf(best.m) + 0.05 || (Math.abs(serviceOf(m) - serviceOf(best.m)) <= 0.05 && d < best.d))) best = { m, d };
    }
    h.served = !!best;
    h.supplied = (best ? serviceOf(best.m) : 0) >= 0.5;
    h.svc.market = best ? best.m.id : null;
    if (best) mktOf.set(h.id, best.m);
  }

  // 2) hizmetler: kapasitesizler (park, itfaiye, polis, eğlence) erişimle; kapasiteliler en yakından başlayarak
  for (const kind of ['park', 'fire', 'police', 'fun', 'school', 'clinic'] as const) {
    const def = BUILDS[kind].service!;
    const list = services.filter((s) => s.kind === kind);
    if (!list.length) {
      for (const h of houses) h.svc![kind] = null;
      continue;
    }
    if (!def.capacity) {
      for (const h of houses) {
        let bestS: Building | null = null, bestD = Infinity;
        for (const s of list) {
          const d = serviceDistance(sim, def, s, h);
          if (d < bestD) { bestD = d; bestS = s; }
        }
        h.svc![kind] = bestS ? bestS.id : null;
        if (bestS) bestS.users = (bestS.users ?? 0) + Math.floor(h.residents ?? 0);
      }
      continue;
    }
    // kapasiteli: tüm (hizmet, konut) çiftleri uzaklığa göre sıralanır; kapasite dolunca 'full'
    const pairs: { s: Building; h: Building; d: number }[] = [];
    for (const s of list) for (const h of houses) {
      const d = serviceDistance(sim, def, s, h);
      if (Number.isFinite(d)) pairs.push({ s, h, d });
    }
    pairs.sort((a, b) => a.d - b.d || (a.h.id < b.h.id ? -1 : 1));
    const seats = new Map<string, number>();
    for (const s of list) seats.set(s.id, def.capacity);
    for (const p of pairs) {
      if (has(p.h, kind)) continue;
      const need = HOUSING.capacity[houseLevel(p.h)];
      const left = seats.get(p.s.id)!;
      if (left >= need) {
        seats.set(p.s.id, left - need);
        p.h.svc![kind] = p.s.id;
        p.s.users = (p.s.users ?? 0) + Math.floor(p.h.residents ?? 0);
      } else if (!p.h.svc![kind]) p.h.svc![kind] = 'full';
    }
    for (const h of houses) if (h.svc![kind] === undefined) h.svc![kind] = null;
  }
  if (plaza) for (const h of houses) {
    const a = center(plaza), b = center(h);
    h.svc!.plaza = Math.hypot(a.x - b.x, a.y - b.y) <= 8 ? plaza.id : null;
  }

  // 3) memnuniyet, kademe ve nüfus
  const funOk = (id: string | 'full' | null | undefined) => {
    const f = id && id !== 'full' ? sim.building(id) : undefined;
    return !!f && (f.service ?? 0) >= 0.5;
  };
  for (const h of houses) {
    const mk = mktOf.get(h.id);
    const mService = mk ? serviceOf(mk) : 0;
    let sat = HOUSING.baseSatisfaction + HOUSING.marketSatisfaction * mService;
    for (const k of ['park', 'school', 'clinic', 'fire', 'police'] as const) if (has(h, k)) sat += BUILDS[k].service!.satisfaction;
    if (funOk(h.svc!.fun)) sat += BUILDS.fun.service!.satisfaction;
    if (has(h, 'plaza')) sat += 10;
    if (h.fire) sat -= 30;
    // v1.8: mahalle kimliği memnuniyeti ve marketin toplanmayan ambalajı (birikim görünür ve açıklanır)
    if (h.builtBy) sat += identityMods(sim, h).satisfaction;
    if (mk && (mk.packaging ?? 0) >= PACKAGING.nuisanceAt) sat += PACKAGING.nuisanceSat;
    h.sat = Math.max(0, Math.min(100, Math.round(sat)));

    // kademe gelişimi (v2.0): koşullar süre boyunca sağlanınca konut "Yükseltilebilir" olur; yükseltmeyi oyuncu başlatır
    // (bkz. upgrade.ts). Yükseltme sürerken memnuniyet geçici düşer ve kademe düşüş sayacı işlemez.
    const lvl = houseLevel(h);
    h.dev ??= { up: 0, down: 0 };
    const blocked = !!h.fire || !!h.upgrade;
    if (h.upgrade) h.sat = Math.max(0, h.sat - HOUSING.upgradeSatPenalty);
    if (lvl < 3 && !blocked && missingFor(h, (lvl + 1) as 2 | 3).length === 0) {
      h.dev.up = Math.min(HOUSING.upgradeSec, h.dev.up + dt);
      if (h.dev.up >= HOUSING.upgradeSec && !h.dev.ready) {
        h.dev.ready = true;
        if (h.builtBy === 'player') {
          sim.emit({ type: 'upgrade_ready', id: h.id, to: lvl + 1 });
          sim.notify('info', msg('n.upgradeReady', { name: h.name, level: msg(`house.level${lvl + 1}`) }), `hr-${h.id}-${lvl + 1}`, 0);
        }
      }
    } else if (!h.upgrade) { h.dev.up = 0; h.dev.ready = false; }
    if (lvl >= 2 && !h.upgrade && missingFor(h, lvl as 2 | 3).length > 0) {
      h.dev.down += dt;
      if (h.dev.down >= HOUSING.downgradeSec) {
        h.level = (lvl - 1) as 1 | 2;
        h.dev.down = 0;
        h.dev.ready = false;
        sim.emit({ type: 'house_level', id: h.id, level: h.level, up: false });
        sim.notify('warning', msg('n.houseDown', { name: h.name }), `hd-${h.id}`, 0);
      }
    } else h.dev.down = 0;

    // nüfus: hizmet düzeyi yükseldikçe konut dolar (market yoksa yarı dolu)
    const cap = houseCap(h);
    const target = Math.round(cap * (POPULATION.unservedShare + (1 - POPULATION.unservedShare) * mService));
    const cur = h.residents ?? 0;
    const step = dt / POPULATION.stepSec;
    h.residents = cur < target ? Math.min(target, cur + step) : Math.max(target, cur - step * (h.fire?.phase === 'burning' ? 3 : 1));
    if (mk) mk.demand = (mk.demand ?? 0) + h.residents * CITY.demandPerResident;
    const fun = h.svc!.fun && h.svc!.fun !== 'full' ? sim.building(h.svc!.fun) : undefined;
    if (fun) fun.demand = (fun.demand ?? 0) + h.residents * FUN.visitsPerResident;
  }
}

/** Konut vergi geliri (günlük): sakin × vergi × market erişimi × memnuniyet çarpanı */
export function taxFor(h: Building) {
  const sat = h.sat ?? HOUSING.baseSatisfaction;
  return Math.floor(h.residents ?? 0) * CITY.taxPerResidentPerDay * (h.supplied ? 1 : CITY.noMarketTaxMul) * (0.8 + (0.4 * sat) / 100);
}

/** Gün sonu: konut vergisi geliri ve hizmet binalarının işletme gideri. */
export function cityDaily(sim: Sim) {
  let total = 0;
  for (const h of sim.state.buildings) if (h.kind === 'house') total += taxFor(h);
  sim.income(Math.round(total), 'city_tax');
  let upkeep = 0;
  for (const b of sim.state.buildings) if (b.builtBy === 'player' && isService(b.kind) && !b.construction) upkeep += BUILDS[b.kind].service!.upkeep;
  sim.expense(upkeep, 'upkeep');
}

/** Günlük hizmet gideri toplamı (arayüz) */
export function dailyUpkeep(sim: Sim) {
  return sim.state.buildings.filter((b) => b.builtBy === 'player' && isService(b.kind) && !b.construction).reduce((a, b) => a + BUILDS[b.kind as ServiceId].service!.upkeep, 0);
}

// ------------------------------------------------------------------ yangın

/** İtfaiye bu konutu kapsıyor mu (yol üzerinden) */
export function fireCovered(sim: Sim, h: Building) {
  const def = BUILDS.fire.service!;
  return sim.state.buildings.some((s) => s.kind === 'fire' && !s.construction && Number.isFinite(serviceDistance(sim, def, s, h)));
}

/** Saniyede bir: seyrek yangın olayı ve seyri. Olasılık simülasyonun kendi rastgele akışından (kayıtla tekrarlanabilir). */
export function tickFires(sim: Sim, dt = 1) {
  const s = sim.state;
  const houses = s.buildings.filter((b) => b.kind === 'house' && b.builtBy === 'player');
  for (const h of houses) {
    const f = h.fire;
    if (!f || f.phase !== 'burning') continue;
    f.covered = fireCovered(sim, h);
    f.t += dt;
    if (f.covered && f.t >= FIRE.extinguishSec) {
      h.fire = undefined;
      sim.notify('success', msg('n.fireOut', { name: h.name }), `fire-out-${h.id}`, 0);
    } else if (!f.covered && f.t >= FIRE.burnSec) {
      h.fire = { phase: 'damaged', t: 0, covered: false };
      sim.notify('error', msg('n.fireDamage', { name: h.name, amount: FIRE.repairCost }), `fire-dmg-${h.id}`, 0);
    }
  }
  if (s.bridge !== 'done' || houses.length < FIRE.minHouses) return;
  if (houses.some((h) => h.fire?.phase === 'burning')) return;
  if (s.time - s.lastFireAt < FIRE.cooldownSec) return;
  if (sim.rng.next() >= FIRE.chancePerSec * dt) return;
  const cand = houses.filter((h) => !h.fire && (h.residents ?? 0) >= 1);
  if (!cand.length) return;
  const h = cand[Math.floor(sim.rng.next() * cand.length)];
  const covered = fireCovered(sim, h);
  h.fire = { phase: 'burning', t: 0, covered };
  s.lastFireAt = s.time;
  sim.emit({ type: 'fire', id: h.id, covered });
  sim.notify('warning', msg(covered ? 'n.fireCovered' : 'n.fireUncovered', { name: h.name }), `fire-${h.id}`, 0);
}

export function repairInfo(sim: Sim, h: Building): Check & { cost: number } {
  if (h.fire?.phase !== 'damaged') return { ok: false, reason: msg('r.notDamaged'), cost: FIRE.repairCost };
  if (!sim.canAfford(FIRE.repairCost)) return { ok: false, reason: msg('r.noMoney', { amount: FIRE.repairCost }), cost: FIRE.repairCost };
  return { ok: true, cost: FIRE.repairCost };
}

/** Yangın hasarını onar: oyun içi para ile (satın alma değil); kapasite geri gelir. */
export function repairHouse(sim: Sim, id: string): Check {
  const h = sim.building(id);
  if (!h) return { ok: false, reason: msg('r.notFound') };
  const info = repairInfo(sim, h);
  if (!info.ok) return info;
  sim.expense(FIRE.repairCost, 'repair');
  h.fire = undefined;
  sim.notify('success', msg('n.repaired', { name: h.name }), `repair-${h.id}`, 0);
  return { ok: true };
}
