import { SIM_SECONDS_PER_DAY } from '../config/balance';
import type { Sim } from '../sim/sim';

/**
 * 3.12 "Günün Rotası": takvim gününe bağlı ortak meydan okuma.
 * - Aynı gün herkes aynı şehri alır: tohum = tarih anahtarının (YYYY-MM-DD) özeti.
 * - Süre bir oyun günü (1× hızda 12 dk; 4× ile 3 dk). Puan = kâr + zamanında teslimat bonusu − başarısız iş cezası.
 * - Ayrı oturumdur: kayıt yuvasına yazılmaz, ana şehri değiştirmez. Kişisel en iyi ve gün serisi cihazda saklanır.
 * - Küresel skor tablosu sunucu ister; bu sürümde YOK (yalnız kişisel en iyi). Sonraki iş olarak raporlanır.
 */
export const DAILY = {
  durationSec: SIM_SECONDS_PER_DAY,
  deliveryBonus: 100,
  failPenalty: 150,
  /** saklanan gün sayısı (eski günler budanır) */
  keepDays: 60,
} as const;

/** FNV-1a: tarih anahtarı → 32 bit tohum (0 olmaz). Aynı anahtar her cihazda aynı tohumu verir. */
export function dailySeed(key: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) || 1;
}

export interface DailyStart { key: string; seed: number; cash: number; deliveries: number; failed: number; endTime: number; day: number }
export interface DailyScore { profit: number; deliveries: number; failed: number; score: number }

export function dailyStart(sim: Sim, key: string): DailyStart {
  const p = sim.state.progress;
  return { key, seed: sim.state.seed, cash: sim.state.cash, deliveries: p.totalDeliveries, failed: p.failedContracts, endTime: sim.state.time + DAILY.durationSec, day: sim.state.day };
}

export function dailyScore(sim: Sim, st: DailyStart): DailyScore {
  const p = sim.state.progress;
  const profit = Math.round(sim.state.cash - st.cash);
  const deliveries = p.totalDeliveries - st.deliveries;
  const failed = p.failedContracts - st.failed;
  const score = Math.max(0, profit + deliveries * DAILY.deliveryBonus - failed * DAILY.failPenalty);
  return { profit, deliveries, failed, score };
}

/** Kalan süre (oyun saati cinsinden, 0–24) */
export const dailyHoursLeft = (sim: Sim, st: DailyStart) => Math.max(0, (st.endTime - sim.state.time) / (DAILY.durationSec / 24));
/** Gün kapanışı (günlük giderler) işlendikten sonra biter: puan o günün tüm giderlerini içerir. */
export const dailyOver = (sim: Sim, st: DailyStart) => sim.state.time >= st.endTime && sim.state.day > st.day;

export interface DailyRecords { days: Record<string, { best: number; tries: number }> }
export const emptyRecords = (): DailyRecords => ({ days: {} });

export function parseRecords(raw: string | null | undefined): DailyRecords {
  try {
    const r = raw ? JSON.parse(raw) : null;
    if (!r || typeof r !== 'object' || typeof r.days !== 'object' || !r.days) return emptyRecords();
    const days: DailyRecords['days'] = {};
    for (const [k, v] of Object.entries(r.days as Record<string, { best?: unknown; tries?: unknown }>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
      const best = Number(v?.best), tries = Number(v?.tries);
      if (Number.isFinite(best) && Number.isFinite(tries)) days[k] = { best: Math.max(0, Math.round(best)), tries: Math.max(0, Math.round(tries)) };
    }
    return { days };
  } catch {
    return emptyRecords();
  }
}

/** Sonucu işler; yeni kişisel rekor mu döner. Eski günler budanır. */
export function recordResult(rec: DailyRecords, key: string, score: number): { record: boolean; prevBest: number | null } {
  const d = rec.days[key];
  const prevBest = d ? d.best : null;
  rec.days[key] = { best: Math.max(score, d?.best ?? 0), tries: (d?.tries ?? 0) + 1 };
  const keys = Object.keys(rec.days).sort();
  while (keys.length > DAILY.keepDays) delete rec.days[keys.shift()!];
  return { record: prevBest === null || score > prevBest, prevBest };
}

const prevKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(y, m - 1, d - 1);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

/** Tarih anahtarı → UTC gün numarası (yaz saatinden etkilenmez). */
const dayNum = (key: string) => { const [y, m, d] = key.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000); };
/** Haftanın kimliği: o haftanın pazartesisi (UTC gün numarası). 1970-01-01 perşembeydi → +3. */
export const weekOf = (key: string) => { const n = dayNum(key); return n - ((n + 3) % 7); };

export interface StreakInfo {
  /** kesintisiz oynanan gün sayısı (mola günü sayılmaz ama seriyi kırmaz) */
  streak: number;
  /** bu hafta (bugünün haftası) mola hakkı kullanıldı mı */
  restUsedThisWeek: boolean;
  /** seride mola sayılan günler */
  restDays: string[];
}

/**
 * CANLI-1 (3.37.0) gün serisi + haftalık mola günü:
 * - Bugün oynanmadıysa sayım dünden başlar (bugün henüz bitmedi).
 * - Oynanmamış bir gün, o günün haftasında (pazartesi–pazar) mola hakkı kullanılmadıysa ve bir önceki gün
 *   oynandıysa "mola günü" sayılır: seriyi kırmaz, seriye de eklenmez. Ard arda iki boş gün seriyi kırar.
 * - Yalnızca cihazdaki kayıtlardan türetilir; ayrı sayaç saklanmaz (bozuk kayıtta parseRecords → boş seri).
 */
export function dailyStreakInfo(rec: DailyRecords, today: string): StreakInfo {
  const played = (k: string) => !!rec.days[k]?.tries;
  let k = played(today) ? today : prevKey(today);
  let n = 0;
  const restWeeks = new Set<number>();
  const restDays: string[] = [];
  for (let guard = 0; guard < 400; guard++) {
    if (played(k)) { n++; k = prevKey(k); continue; }
    const before = prevKey(k);
    if (!restWeeks.has(weekOf(k)) && played(before)) { restWeeks.add(weekOf(k)); restDays.push(k); k = before; continue; }
    break;
  }
  return { streak: n, restUsedThisWeek: restWeeks.has(weekOf(today)), restDays };
}

/** Gün serisi (mola günleriyle). Ayrıntı için dailyStreakInfo. */
export function dailyStreak(rec: DailyRecords, today: string): number {
  return dailyStreakInfo(rec, today).streak;
}
