import { BUILDS, HOUSING } from '../config/city';
import type { Sim } from './sim';
import { msg, type Building, type ChapterState } from './types';
import { houseLevel } from './services';

/**
 * Bölümler (görev zincirleri).
 * Koşullar olay sırasına değil oyunun o anki durumuna bakar: oyuncu bir işi görevden önce yaptıysa
 * görev kendiliğinden tamamlanır, sıraya uymadı diye kilitlenmez. Ödül her görev için bir kez verilir
 * (claimed kayıtta tutulur; kayıt yüklemek ödülü tekrar vermez).
 *
 * Bölüm 1 · Yeni Mahalle: yol, konut, malzeme, market, dağıtım hattı, kapasite, köprü.
 * Bölüm 2 · Nehir Mahallesi (köprü açılınca): yeni arazi ve yol, park ve okulla gelişen konutlar,
 * düzenli tedarik isteyen eğlence merkezi, artan talep için ikinci hat, depo tercihi; ödül: Nehir Meydanı.
 */

export type ChapterId = 'ch1' | 'ch2';
export type Ch1TaskId = 'road' | 'houseSite' | 'haul' | 'houseDone' | 'needMarket' | 'market' | 'line' | 'capacity' | 'bridgeSupply' | 'bridgeDone';
export type Ch2TaskId = 'rLand' | 'rRoad' | 'rHomes' | 'rPark' | 'rSchool' | 'rLine2' | 'rUpgrade' | 'rFun' | 'rFunSupply' | 'rDepot';
export type ChapterTaskId = Ch1TaskId | Ch2TaskId;

export type TaskFocus =
  | 'roadTool' | 'buildHouse' | 'site' | 'house' | 'buildMarket' | 'market' | 'lines' | 'depot' | 'bridge'
  | 'eastLand' | 'eastRoad' | 'eastHouse' | 'buildPark' | 'buildSchool' | 'upgradeHouse' | 'buildFun' | 'funLine' | 'secondLine' | 'depotChoice';

export interface ChapterTask {
  id: ChapterTaskId;
  chapter: ChapterId;
  reward: { money: number; xp: number };
  /** Haritada göster / ilgili aracı aç */
  focus: TaskFocus;
}

export const CHAPTER1: ChapterTask[] = [
  { id: 'road', chapter: 'ch1', reward: { money: 300, xp: 20 }, focus: 'roadTool' },
  { id: 'houseSite', chapter: 'ch1', reward: { money: 200, xp: 20 }, focus: 'buildHouse' },
  { id: 'haul', chapter: 'ch1', reward: { money: 300, xp: 30 }, focus: 'site' },
  { id: 'houseDone', chapter: 'ch1', reward: { money: 500, xp: 40 }, focus: 'site' },
  { id: 'needMarket', chapter: 'ch1', reward: { money: 200, xp: 10 }, focus: 'house' },
  { id: 'market', chapter: 'ch1', reward: { money: 600, xp: 50 }, focus: 'buildMarket' },
  { id: 'line', chapter: 'ch1', reward: { money: 800, xp: 60 }, focus: 'lines' },
  { id: 'capacity', chapter: 'ch1', reward: { money: 500, xp: 40 }, focus: 'depot' },
  { id: 'bridgeSupply', chapter: 'ch1', reward: { money: 400, xp: 30 }, focus: 'bridge' },
  { id: 'bridgeDone', chapter: 'ch1', reward: { money: 1500, xp: 100 }, focus: 'bridge' },
];

export const CHAPTER2: ChapterTask[] = [
  { id: 'rLand', chapter: 'ch2', reward: { money: 600, xp: 40 }, focus: 'eastLand' },
  { id: 'rRoad', chapter: 'ch2', reward: { money: 400, xp: 40 }, focus: 'eastRoad' },
  { id: 'rHomes', chapter: 'ch2', reward: { money: 1000, xp: 80 }, focus: 'eastHouse' },
  { id: 'rPark', chapter: 'ch2', reward: { money: 600, xp: 60 }, focus: 'buildPark' },
  { id: 'rSchool', chapter: 'ch2', reward: { money: 1000, xp: 80 }, focus: 'buildSchool' },
  { id: 'rLine2', chapter: 'ch2', reward: { money: 1200, xp: 100 }, focus: 'secondLine' },
  { id: 'rUpgrade', chapter: 'ch2', reward: { money: 1200, xp: 100 }, focus: 'upgradeHouse' },
  { id: 'rFun', chapter: 'ch2', reward: { money: 800, xp: 80 }, focus: 'buildFun' },
  { id: 'rFunSupply', chapter: 'ch2', reward: { money: 1000, xp: 100 }, focus: 'funLine' },
  { id: 'rDepot', chapter: 'ch2', reward: { money: 1500, xp: 120 }, focus: 'depotChoice' },
];

/** Bölüm 2 tamamlanınca: Nehir Meydanı açılır ve ek ödül */
export const CHAPTER2_REWARD = { money: 2500, xp: 150 };
/** Bölüm 2: Nehir Mahallesinde gereken tamamlanmış konut */
export const RIVER_HOMES = 2;

const mine = (b: Building) => b.builtBy === 'player';
const houseSites = (sim: Sim) => sim.state.buildings.filter((b) => mine(b) && b.construction?.def === 'house');
const houses = (sim: Sim) => sim.state.buildings.filter((b) => mine(b) && b.kind === 'house');
const markets = (sim: Sim) => sim.state.buildings.filter((b) => mine(b) && b.kind === 'market');
export const bridgeOf = (sim: Sim) => sim.state.buildings.find((b) => b.kind === 'bridge' || b.construction?.def === 'bridge');
export const isEast = (sim: Sim, b: { x: number }) => b.x >= sim.map.eastX;
export const eastParcels = (sim: Sim) => sim.map.parcels.filter((p) => p.x0 >= sim.map.eastX && sim.state.land.owned.includes(p.id));
export const eastHouses = (sim: Sim) => houses(sim).filter((h) => isEast(sim, h));
/** Nehir Mahallesine hizmet veren oyuncu marketleri: doğu yakasında olan veya bir doğu konutunun marketi olan */
export const riverMarkets = (sim: Sim) => {
  const served = new Set(eastHouses(sim).map((h) => h.svc?.market).filter(Boolean));
  return markets(sim).filter((m) => m.x >= sim.map.eastX - 1 || served.has(m.id));
};
export const mainDepot = (sim: Sim) => sim.ownedDepots().find((d) => d.name.k === 'place.depotMain') ?? sim.ownedDepots()[0];

/** Görevin ilerlemesi (cur/target) ve tamamlanıp tamamlanmadığı, oyunun şu anki durumundan. */
export function taskProgress(sim: Sim, id: ChapterTaskId): { cur: number; target: number; done: boolean } {
  const s = sim.state;
  const r = (cur: number, target: number, done = cur >= target) => ({ cur: Math.min(cur, target), target, done });
  switch (id) {
    case 'road':
      // köprü geçişi de bir yol düzenlemesidir; oyuncunun çizdiği yol sayılır
      return r(s.roadEdits.some((e) => e.k > 0 && e.i !== sim.map.bridge.y * sim.map.size + sim.map.bridge.x) || s.progress.firstRoadAt ? 1 : 0, 1);
    case 'houseSite':
      return r(houseSites(sim).length + houses(sim).length > 0 ? 1 : 0, 1);
    case 'haul': {
      if (houses(sim).length) return r(1, 1);
      const best = houseSites(sim).reduce((a, b) => Math.max(a, b.construction!.delivered), 0);
      return r(best, BUILDS.house.materials, best > 0);
    }
    case 'houseDone': {
      if (houses(sim).length) return r(1, 1);
      const site = houseSites(sim).sort((a, b) => b.construction!.delivered - a.construction!.delivered)[0];
      return { cur: site ? site.construction!.delivered : 0, target: BUILDS.house.materials, done: false };
    }
    case 'needMarket':
      return r(s.chapter.flags.includes('sawNeed') || markets(sim).length || sim.state.buildings.some((b) => mine(b) && b.construction?.def === 'market') ? 1 : 0, 1);
    case 'market':
      return r(markets(sim).length, 1);
    case 'line': {
      const ids = new Set(markets(sim).map((m) => m.id));
      const trips = s.lines.filter((l) => ids.has(l.destId)).reduce((a, l) => a + l.trips, 0);
      return r(trips, 1);
    }
    case 'capacity': {
      const up = s.buildings.some((b) => b.kind === 'depot' && b.owned && (b.capacityLevel > 0 || b.dockLevel > 0));
      return r(up || s.vehicles.length >= 3 ? 1 : 0, 1);
    }
    case 'bridgeSupply': {
      if (s.bridge === 'done') return r(1, 1);
      const b = bridgeOf(sim);
      return r(b?.construction ? b.construction.delivered : 0, BUILDS.bridge.materials, (b?.construction?.delivered ?? 0) > 0);
    }
    case 'bridgeDone': {
      if (s.bridge === 'done') return r(1, 1);
      const b = bridgeOf(sim);
      return { cur: b?.construction ? b.construction.delivered : 0, target: BUILDS.bridge.materials, done: false };
    }
    // ---------------------------------------------------------------- Bölüm 2
    case 'rLand':
      return r(eastParcels(sim).length ? 1 : 0, 1);
    case 'rRoad': {
      const n = sim.map.size;
      const ps = eastParcels(sim);
      const ok = s.roadEdits.some((e) => {
        if (e.k === 0) return false;
        const x = e.i % n, y = (e.i - x) / n;
        return ps.some((p) => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1) && sim.connected({ x, y });
      });
      return r(ok ? 1 : 0, 1);
    }
    case 'rHomes':
      return r(eastHouses(sim).length, RIVER_HOMES);
    case 'rPark':
      return r(eastHouses(sim).some((h) => h.svc?.park && h.svc.park !== 'full') ? 1 : 0, 1);
    case 'rSchool':
      return r(eastHouses(sim).some((h) => h.svc?.school && h.svc.school !== 'full') ? 1 : 0, 1);
    case 'rUpgrade': {
      // her konut sayılır (önceden gelişmiş konut tanınır); ilerleme: en yakın konutun kademe sayacı
      if (houses(sim).some((h) => houseLevel(h) >= 2)) return r(1, 1);
      // v2.0: yükseltme oyuncu onayıyla başlar; sürüyorsa ilerleme teslim edilen malzemedir
      const up = houses(sim).find((h) => h.upgrade);
      if (up) return { cur: up.upgrade!.delivered, target: up.upgrade!.required, done: false };
      const best = houses(sim).reduce((a, h) => Math.max(a, h.dev?.up ?? 0), 0);
      return { cur: Math.floor(best), target: HOUSING.upgradeSec, done: false };
    }
    case 'rFun':
      return r(s.buildings.some((b) => mine(b) && b.kind === 'fun') ? 1 : 0, 1);
    case 'rFunSupply': {
      const ids = new Set(s.buildings.filter((b) => mine(b) && b.kind === 'fun').map((b) => b.id));
      return r(s.lines.filter((l) => ids.has(l.destId)).reduce((a, l) => a + l.trips, 0), 2);
    }
    case 'rLine2': {
      // artan talep: Nehir Mahallesine hizmet veren (doğudaki ya da doğu konutuna ulaşan) bir oyuncu marketine sefer yapan hat
      const ids = new Set(riverMarkets(sim).map((m) => m.id));
      return r(s.lines.some((l) => ids.has(l.destId) && l.trips > 0) ? 1 : 0, 1);
    }
    case 'rDepot': {
      const east = s.buildings.some((b) => b.kind === 'depot' && b.owned && isEast(sim, b));
      const main = mainDepot(sim);
      const expanded = !!main && main.capacityLevel >= 1 && main.dockLevel >= 1;
      return r(east || expanded ? 1 : 0, 1);
    }
  }
}

const allTasks = () => [...CHAPTER1, ...CHAPTER2];
const stateOf = (sim: Sim, ch: ChapterId): ChapterState => (ch === 'ch1' ? sim.state.chapter : sim.state.chapter2);

/** Bölüm 2 başladı mı (köprü açık) */
export const chapter2Open = (sim: Sim) => sim.state.bridge === 'done';

/** Sıradaki (ödülü alınmamış ilk) görev: önce Bölüm 1, sonra (köprü açıksa) Bölüm 2 */
export function currentTask(sim: Sim): ChapterTask | null {
  const t1 = CHAPTER1.find((t) => !sim.state.chapter.claimed.includes(t.id));
  if (t1) return t1;
  if (!chapter2Open(sim)) return null;
  return CHAPTER2.find((t) => !sim.state.chapter2.claimed.includes(t.id)) ?? null;
}

export function taskIndex(t: ChapterTask) {
  return (t.chapter === 'ch1' ? CHAPTER1 : CHAPTER2).indexOf(t);
}

/** Saniyede bir: koşulu sağlanan görevlerin ödülü (tek sefer) */
export function tickChapter(sim: Sim) {
  for (const ch of ['ch1', 'ch2'] as const) {
    const st = stateOf(sim, ch);
    if (st.completed) continue;
    if (ch === 'ch2' && !chapter2Open(sim)) continue;
    const list = ch === 'ch1' ? CHAPTER1 : CHAPTER2;
    for (const t of list) {
      if (st.claimed.includes(t.id)) continue;
      if (!taskProgress(sim, t.id).done) continue;
      st.claimed.push(t.id);
      if (t.id === 'rDepot') {
        const east = sim.state.buildings.some((b) => b.kind === 'depot' && b.owned && isEast(sim, b));
        st.flags.push(east ? 'depotEast' : 'depotExpand');
      }
      sim.income(t.reward.money, 'chapter');
      sim.addXp(t.reward.xp);
      sim.emit({ type: 'chapter_task', id: t.id });
      sim.notify('success', msg('n.taskDone', { task: msg(`${ch}.${t.id}.title`), amount: t.reward.money }), `task-${t.id}`, 0);
    }
    if (list.every((t) => st.claimed.includes(t.id))) {
      st.completed = true;
      if (ch === 'ch2') completeChapter2(sim);
      else sim.notify('success', msg('n.chapterDone'), 'chapter-done', 0);
      sim.emit({ type: 'chapter_done', id: ch });
    }
  }
}

/** Bölüm 2 ödülü: Nehir Meydanı şehirde açılır (yakındaki konutların memnuniyetini artırır) */
function completeChapter2(sim: Sim) {
  const plaza = sim.state.buildings.find((b) => b.kind === 'plaza');
  if (plaza) plaza.open = true;
  sim.income(CHAPTER2_REWARD.money, 'chapter');
  sim.addXp(CHAPTER2_REWARD.xp);
  sim.notify('success', msg('n.chapter2Done', { amount: CHAPTER2_REWARD.money }), 'chapter2-done', 0);
}

/** Arayüzden gelen bayrak (ör. konutun ihtiyacına bakıldı) */
export function chapterFlag(sim: Sim, flag: string) {
  if (!sim.state.chapter.flags.includes(flag)) sim.state.chapter.flags.push(flag);
}

export { allTasks };
