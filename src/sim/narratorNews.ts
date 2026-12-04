/**
 * 3.31 · Anlatıcı haberleri: yeni bir öğe gerçekten kullanılabilir olduğunda Artie bir kez haber verir.
 * Görüldü bilgisi mevcut `chapter.flags` dizisinde (`news:<id>`) tutulur → kayıt şeması değişmez.
 * Kuruluş (ilk depo/yol) ve ilk teslimat öğreticisi sürerken haber gösterilmez.
 */
import type { Sim } from './sim';
import { foundingPhase } from './founding';

export type NewsAction = 'air' | 'port' | 'farm' | null;
export interface NewsItem { id: string; text: string; action: NewsAction }

const coastal = (s: Sim) => s.state.chapter.flags.includes('coast324');
const depots = (s: Sim) => s.state.buildings.filter(b => b.kind === 'depot' && b.owned);

/** Sıra önemlidir: aynı anda birden çok koşul doğarsa önce listedeki anlatılır. */
const NEWS: { id: string; action: NewsAction; when: (s: Sim) => boolean }[] = [
  // 3.33: oyuncu tarlalı şehirde kuruluş biter bitmez (ilk depo + yol) tarlaları Artie anlatır
  { id: 'fields', action: 'farm', when: s => s.state.chapter.flags.includes('fields333') },
  { id: 'port', action: 'port', when: s => coastal(s) && s.level >= 2 && !s.state.port && depots(s).length > 0 },
  { id: 'air', action: 'air', when: s => s.level >= 2 && depots(s).length > 0 && !depots(s).some(b => b.airLink) },
  { id: 'portFirst', action: 'port', when: s => (s.state.port?.voyages ?? 0) >= 1 },
  { id: 'airFirst', action: 'air', when: s => (s.state.logistics?.completed ?? 0) >= 1 },
];

export function newsSeen(sim: Sim, id: string) { return sim.state.chapter.flags.includes(`news:${id}`); }

/** Gösterilecek ilk haber; susma koşullarında null. */
export function pendingNews(sim: Sim): NewsItem | null {
  const s = sim.state;
  if (foundingPhase(sim) || (s.tutorial.active && !s.tutorial.completed)) return null;
  for (const n of NEWS) if (!newsSeen(sim, n.id) && n.when(sim)) return { id: n.id, text: `news.${n.id}`, action: n.action };
  return null;
}

export function markNewsSeen(sim: Sim, id: string) {
  if (!newsSeen(sim, id)) sim.state.chapter.flags.push(`news:${id}`);
}
