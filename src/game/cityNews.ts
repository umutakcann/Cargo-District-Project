import { siteActivity } from '../sim/city';
import { missingFor } from '../sim/services';
import type { Sim } from '../sim/sim';
import { msg, type Building, type Msg } from '../sim/types';

/**
 * v2.0 şehir haberleri ve konuşma baloncukları.
 *
 * İki tür vardır ve görünümleri farklıdır:
 * - 'need' (gerçek durum): simülasyon verisinden türer (malzeme bekleniyor, kat tamamlandı, market doldu, raf boş,
 *   eksik hizmet). Metin yalnızca simülasyonda olan bir şeyi söyler.
 * - 'mood' (atmosfer): şehre renk katan kısa yorumlar; hiçbir ihtiyaç/durum iddiası taşımaz, kesik çizgili koyu
 *   balon olarak ayırt edilir.
 *
 * Kurallar: aynı anda en fazla `max` balon (telefonda 2); kaynak başına bekleme süresi; aynı metin tekrar sınırı;
 * kamera dışındaki kaynaklardan balon üretilmez; inşa önizlemesi/onay çubuğu açıkken (blocked) yeni balon yok ve
 * mevcutlar gizlenir; seçili binada (işlem menüsü açık) balon gösterilmez. Dokunulunca ilgili binaya odaklanılır.
 */
export type NewsKind = 'need' | 'mood';
export type NewsTone = 'info' | 'warn' | 'done';
export interface NewsBubble {
  id: number;
  src: string;
  kind: NewsKind;
  tone: NewsTone;
  text: Msg;
  x: number;
  z: number;
  y: number;
  born: number;
  ttl: number;
}
export interface NewsEnv {
  onScreen: (x: number, z: number) => boolean;
  max: number;
  blocked: boolean;
  selected: string | null;
  /** oyun saati (0–24), atmosfer yorumları için */
  hour: number;
}

interface Snap { kind: Building['kind']; level: number; act: 'working' | 'waiting' | null; upPhase: string | null; food: number; delivered: number; required: number }

export const NEWS = {
  srcCooldown: 40,
  textCooldown: 75,
  needTtl: 6,
  moodTtl: 5,
  moodEvery: [9, 16] as const,
  minGap: 3, // aynı anda iki balonun kaynakları arasında en az bu kadar hücre
};

export class CityNews {
  bubbles: NewsBubble[] = [];
  private t = 0;
  private seq = 1;
  private lastBySrc = new Map<string, number>();
  private lastByText = new Map<string, number>();
  private prev = new Map<string, Snap>();
  private scan = 0;
  private nextMood = 6;
  private rnd: () => number;

  constructor(seed = 1) {
    let s = (seed ^ 0x9e3779b9) >>> 0;
    this.rnd = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Görünür balonlar (engelliyken boş). */
  visible(env: Pick<NewsEnv, 'blocked' | 'selected'>) {
    if (env.blocked) return [];
    return this.bubbles.filter((b) => b.src !== env.selected);
  }

  /** dt: oyun akarken geçen gerçek süre (duraklatmada çağrılmaz). */
  tick(sim: Sim, dt: number, env: NewsEnv) {
    this.t += dt;
    this.bubbles = this.bubbles.filter((b) => this.t - b.born < b.ttl);
    this.scan -= dt;
    if (this.scan > 0) return;
    this.scan = 0.5;
    const cands: { b: Building; kind: NewsKind; tone: NewsTone; text: Msg; pri: number }[] = [];
    const seen = new Set<string>();
    for (const b of sim.state.buildings) {
      if (!b.builtBy) continue;
      seen.add(b.id);
      const act = siteActivity(sim, b);
      const del = b.kind === 'site' ? b.construction?.delivered ?? 0 : b.upgrade?.delivered ?? 0;
      const req = b.kind === 'site' ? b.construction?.required ?? 0 : b.upgrade?.required ?? 0;
      const snap: Snap = { kind: b.kind, level: b.level ?? 1, act, upPhase: b.upgrade?.phase ?? null, food: b.stock.processed_food ?? 0, delivered: del, required: req };
      const p = this.prev.get(b.id);
      this.prev.set(b.id, snap);
      if (!p) continue;
      // --- gerçek durum (simülasyondan)
      if (p.kind === 'site' && b.kind !== 'site') cands.push({ b, kind: 'need', tone: 'done', text: msg('news.siteDone'), pri: 3 });
      else if (b.kind === 'house' && snap.level > p.level) cands.push({ b, kind: 'need', tone: 'done', text: msg('news.floorDone'), pri: 3 });
      else if (p.upPhase === 'materials' && snap.upPhase === 'work') cands.push({ b, kind: 'need', tone: 'info', text: msg('news.materialsIn'), pri: 2 });
      else if (act === 'waiting' && p.act !== 'waiting' && req > 0 && del > 0) {
        const left = req - del;
        cands.push({ b, kind: 'need', tone: 'info', text: left <= Math.max(3, req * 0.35) ? msg('news.lastDelivery') : msg('news.waitingMaterials', { n: left }), pri: 2 });
      } else if (b.kind === 'market' && p.food < 5 && snap.food >= 15) cands.push({ b, kind: 'need', tone: 'done', text: msg('news.marketRefilled'), pri: 2 });
      else if (b.kind === 'market' && p.food >= 3 && snap.food < 3) cands.push({ b, kind: 'need', tone: 'warn', text: msg('news.marketEmpty'), pri: 2 });
      else if (b.kind === 'house' && (b.dev?.down ?? 0) > 0 && (p.level ?? 1) >= 2) {
        const miss = missingFor(b, Math.min(3, b.level ?? 1) as 2 | 3);
        if (miss.length) cands.push({ b, kind: 'need', tone: 'warn', text: msg('news.missing', { svc: msg(`svc.${miss[0]}`) }), pri: 1 });
      }
    }
    for (const id of [...this.prev.keys()]) if (!seen.has(id)) this.prev.delete(id);
    // --- atmosfer (aralıklı)
    this.nextMood -= 0.5;
    if (this.nextMood <= 0) {
      this.nextMood = NEWS.moodEvery[0] + this.rnd() * (NEWS.moodEvery[1] - NEWS.moodEvery[0]);
      const pool = sim.state.buildings.filter((b) => b.builtBy && (b.kind === 'house' || b.kind === 'park' || b.kind === 'school' || b.kind === 'market' || b.kind === 'fun') && env.onScreen(b.x + b.w / 2, b.y + b.h / 2));
      if (pool.length) {
        const b = pool[Math.floor(this.rnd() * pool.length)];
        cands.push({ b, kind: 'mood', tone: 'info', text: this.moodText(b, env.hour), pri: 0 });
      }
    }
    if (env.blocked) return;
    cands.sort((a, b) => b.pri - a.pri);
    for (const c of cands) this.offer(c.b, c.kind, c.tone, c.text, env);
  }

  private moodText(b: Building, hour: number): Msg {
    const r = this.rnd();
    if (b.kind === 'park') return msg(r < 0.5 ? 'news.mood.park1' : 'news.mood.park2');
    if (b.kind === 'school') return msg('news.mood.school');
    if (b.kind === 'market') return msg('news.mood.market');
    if (b.kind === 'fun') return msg('news.mood.fun');
    if ((b.sat ?? 0) >= 70 && r < 0.5) return msg('news.mood.nicer');
    if (hour >= 6 && hour < 11) return msg('news.mood.morning');
    if (hour >= 18 && hour < 23) return msg('news.mood.evening');
    return msg(r < 0.5 ? 'news.mood.nicer' : 'news.mood.street');
  }

  /** Bir balon önerisi: sınırlar, bekleme süreleri ve ekran kontrolü. */
  offer(b: Building, kind: NewsKind, tone: NewsTone, text: Msg, env: NewsEnv) {
    const x = b.x + b.w / 2, z = b.y + b.h / 2;
    if (!env.onScreen(x, z) || env.selected === b.id) return false;
    if (this.t - (this.lastBySrc.get(b.id) ?? -1e9) < NEWS.srcCooldown) return false;
    const key = JSON.stringify(text);
    if (this.t - (this.lastByText.get(key) ?? -1e9) < NEWS.textCooldown) return false;
    if (this.bubbles.some((o) => Math.hypot(o.x - x, o.z - z) < NEWS.minGap)) return false;
    if (this.bubbles.length >= env.max) {
      // gerçek durum, en eski atmosfer balonunun yerini alabilir
      const mood = kind === 'need' ? this.bubbles.findIndex((o) => o.kind === 'mood') : -1;
      if (mood < 0) return false;
      this.bubbles.splice(mood, 1);
    }
    this.bubbles.push({ id: this.seq++, src: b.id, kind, tone, text, x, z, y: b.kind === 'house' ? 1.2 + 0.45 * (b.level ?? 1) : 1.7, born: this.t, ttl: kind === 'need' ? NEWS.needTtl : NEWS.moodTtl });
    this.lastBySrc.set(b.id, this.t);
    this.lastByText.set(key, this.t);
    return true;
  }

  clear() {
    this.bubbles = [];
  }
}
