import type { KV } from '../platform/storage';
import { deserialize, serialize } from '../sim/save';
import { SAVE_VERSION, type Sim } from '../sim/sim';
import { SAVE_KEYS } from './SaveService';

/**
 * 3.2 çok yuvalı kayıt (her şehir ayrı yuva).
 *
 * Depo düzeni (web: localStorage, telefon uygulaması: Capacitor Preferences — mevcut KV):
 *   cd.slots.v1              dizin: { lastPlayed, slots: SlotMeta[] }  (yalnız özet; kayıt verisi ayrı anahtarda)
 *   cd.slot.<id>.0           güncel kayıt (sağlama özetli SaveFile metni)
 *   cd.slot.<id>.1           bir önceki geçerli kayıt (her yazımda)
 *   cd.slot.<id>.2 / .3      daha eski yedekler (en sık BACKUP_SPACING_MS'de bir kaydırılır)
 *   cd.slot.<id>.tmp         yazım ara alanı (doğrulanmadan güncel kayıt değiştirilmez)
 *   cd.slot.<id>.thumb       küçük önizleme (JPEG data URL)
 *   cd.slot.<id>.orig.v<n>   eski biçimden dönüştürülen özgün metin (bir kez yazılır, silinmez)
 *
 * Kurallar:
 * - Okuma hatası "kayıt yok" sayılmaz: dizin okunamazsa durum 'unreadable' olur; bu durumda yeni şehir/otomatik kayıt
 *   mevcut verinin üzerine yazmaz (yeni şehir her zaman yeni kimlikli yuvaya yazılır).
 * - Yazım sırası: geçici alana yaz → geri oku, doğrula → yedekleri kaydır → güncel kaydı yaz → doğrula → dizini güncelle.
 *   Yarıda kalırsa güncel kayıt ya eski sağlam haliyle ya da yeni doğrulanmış haliyle durur.
 * - Yazımlar tek kuyrukta (aynı anda iki yazım yok).
 * - Hiçbir işlem başka bir yuvanın anahtarlarına dokunmaz.
 * - Eski tek yuvalı anahtarlar (cd.save.*) ilk açılışta yuvaya dönüştürülür ve SİLİNMEZ (eski sürümler okuyabilsin).
 */
export interface SlotMeta {
  id: string;
  name: string;
  createdAt: string;
  savedAt: string | null;
  /** gerçek oyun süresi (ms) */
  playMs: number;
  schema: number;
  gameVersion: string;
  population: number;
  level: number;
  day: number;
  cash: number;
  /** son yazımı kim yaptı */
  kind: 'auto' | 'manual';
  /** bu yuva nereden geldi (bilgi) */
  origin?: 'new' | 'legacy' | 'legacy-archive' | 'import' | 'copy';
}
export type SlotError = 'quota' | 'unavailable' | 'verify' | 'write' | 'missing' | 'corrupt' | 'unreadable' | 'limit';
export type ListResult =
  | { status: 'ok'; slots: SlotMeta[]; lastPlayed: string | null }
  | { status: 'empty'; slots: []; lastPlayed: null }
  | { status: 'unreadable'; slots: []; lastPlayed: null; error: string };
export type SlotLoad =
  | { ok: true; sim: Sim; meta: SlotMeta; source: 0 | 1 | 2 | 3; migratedFrom: number | null }
  | { ok: false; error: 'missing' | 'unreadable' | 'corrupt'; detail?: string };
export interface BackupInfo { index: 1 | 2 | 3; savedAt: string | null; day: number | null }

export const SLOT_INDEX = 'cd.slots.v1';
export const MAX_SLOTS = 8;
export const BACKUP_SPACING_MS = 5 * 60 * 1000;
export const slotKey = (id: string, k: 0 | 1 | 2 | 3 | 'tmp' | 'thumb' | string) => `cd.slot.${id}.${k}`;
declare const __APP_VERSION__: string;
const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

export function classifyError(e: unknown): SlotError {
  const name = (e as { name?: string })?.name ?? '';
  const m = (e as { message?: string })?.message ?? String(e);
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || /quota/i.test(m) || (e as { code?: number })?.code === 22) return 'quota';
  if (name === 'SecurityError' || /denied|security|disabled/i.test(m)) return 'unavailable';
  if (m === 'verify') return 'verify';
  return 'write';
}
export class SlotWriteError extends Error { constructor(readonly kind: SlotError, readonly cause?: unknown) { super(kind); } }

function metaFromSim(sim: Sim, base: Partial<SlotMeta> & { id: string; name: string; createdAt: string }, savedAt: string | null, kind: SlotMeta['kind']): SlotMeta {
  const st = sim.state;
  return {
    playMs: 0, origin: 'new', ...base,
    savedAt, schema: SAVE_VERSION, gameVersion: APP_VERSION,
    population: sim.population(), level: st.progress?.level ?? 1, day: st.day, cash: Math.round(st.cash), kind,
  };
}
const newId = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

export class SlotStore {
  private queue: Promise<unknown> = Promise.resolve();
  /** test için: gerçek zaman */
  now: () => number = () => Date.now();
  lastError: SlotError | null = null;
  constructor(private kv: KV) {}

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const p = this.queue.then(fn, fn);
    this.queue = p.catch(() => undefined);
    return p;
  }
  private async readIndex(): Promise<{ lastPlayed: string | null; slots: SlotMeta[] } | null> {
    const raw = await this.kv.get(SLOT_INDEX); // hata yukarı iletilir (okunamadı ≠ yok)
    if (!raw) return null;
    const j = JSON.parse(raw) as { lastPlayed?: unknown; slots?: unknown };
    if (!Array.isArray(j.slots)) throw new Error('index-shape');
    const slots = (j.slots as SlotMeta[]).filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string');
    return { lastPlayed: typeof j.lastPlayed === 'string' ? j.lastPlayed : null, slots };
  }
  private async writeIndex(ix: { lastPlayed: string | null; slots: SlotMeta[] }) {
    const text = JSON.stringify({ v: 1, lastPlayed: ix.lastPlayed, slots: ix.slots });
    await this.kv.set(SLOT_INDEX, text);
    if ((await this.kv.get(SLOT_INDEX)) !== text) throw new Error('verify');
  }
  /** Dizin bozuk/kayıpsa kayıt anahtarlarından yeniden kurulur (veri anahtarları esas). */
  private async rebuildIndex(): Promise<{ lastPlayed: string | null; slots: SlotMeta[] } | null> {
    if (!this.kv.keys) return null;
    const keys = await this.kv.keys();
    const ids = [...new Set(keys.map((k) => /^cd\.slot\.([^.]+)\.0$/.exec(k)?.[1]).filter((x): x is string => !!x))];
    const slots: SlotMeta[] = [];
    for (const id of ids) {
      const raw = await this.kv.get(slotKey(id, 0));
      const r = raw ? deserialize(raw) : null;
      if (r?.ok) slots.push(metaFromSim(r.sim, { id, name: `Şehir ${slots.length + 1}`, createdAt: r.savedAt || new Date().toISOString() }, r.savedAt || null, 'auto'));
    }
    return slots.length ? { lastPlayed: slots[0].id, slots } : null;
  }

  /**
   * Açılışta: dizini oku; yoksa eski tek yuvalı kaydı dönüştür. Okuma hatası 'unreadable' döner (yeni oyun gerekçesi değildir).
   */
  async list(): Promise<ListResult> {
    await this.queue.catch(() => undefined);
    let ix: { lastPlayed: string | null; slots: SlotMeta[] } | null;
    try {
      ix = await this.readIndex();
    } catch (e) {
      // dizin metni bozuk olabilir: veri anahtarlarından kurmayı dene; depo hiç okunamıyorsa 'unreadable'
      try { ix = await this.rebuildIndex(); if (ix) await this.writeIndex(ix).catch(() => undefined); else return { status: 'unreadable', slots: [], lastPlayed: null, error: String((e as Error)?.message ?? e) }; }
      catch (e2) { return { status: 'unreadable', slots: [], lastPlayed: null, error: String((e2 as Error)?.message ?? e2) }; }
    }
    if (!ix) {
      try { ix = await this.migrateLegacy(); }
      catch (e) { return { status: 'unreadable', slots: [], lastPlayed: null, error: String((e as Error)?.message ?? e) }; }
    }
    if (!ix || !ix.slots.length) return { status: 'empty', slots: [], lastPlayed: null };
    const sorted = [...ix.slots].sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''));
    return { status: 'ok', slots: sorted, lastPlayed: ix.slots.some((s) => s.id === ix!.lastPlayed) ? ix.lastPlayed : sorted[0].id };
  }

  /** 3.1 ve öncesi tek yuva → yuvalar. Eski anahtarlar silinmez. */
  private async migrateLegacy(): Promise<{ lastPlayed: string | null; slots: SlotMeta[] } | null> {
    const pick = async (keys: string[]) => {
      for (const k of keys) {
        const raw = await this.kv.get(k);
        if (!raw) continue;
        const r = deserialize(raw);
        if (r.ok) return { raw, r, key: k };
      }
      return null;
    };
    const main = await pick([SAVE_KEYS.main, SAVE_KEYS.backup, SAVE_KEYS.safe, SAVE_KEYS.legacy]);
    const arch = await pick([SAVE_KEYS.archive]);
    if (!main && !arch) return null;
    const slots: SlotMeta[] = [];
    const add = async (src: NonNullable<typeof main>, name: string, origin: SlotMeta['origin']) => {
      const id = newId();
      // eski biçimse özgün metin ayrıca saklanır; yeni biçime çevrilmiş metin güncel kayıt olur
      if (src.r.ok && src.r.migratedFrom !== null) await this.kv.set(slotKey(id, `orig.v${src.r.migratedFrom}`), src.raw);
      const json = src.r.ok && src.r.migratedFrom !== null ? serialize(src.r.sim, new Date(src.r.savedAt || Date.now())) : src.raw;
      await this.kv.set(slotKey(id, 0), json);
      if ((await this.kv.get(slotKey(id, 0))) !== json) throw new Error('verify');
      if (src.r.ok) slots.push(metaFromSim(src.r.sim, { id, name, createdAt: src.r.savedAt || new Date().toISOString(), origin }, src.r.savedAt || null, 'auto'));
    };
    if (main) await add(main, 'Şehrim', 'legacy');
    if (arch) await add(arch, 'Önceki şehir', 'legacy-archive');
    const ix = { lastPlayed: slots[0]?.id ?? null, slots };
    await this.writeIndex(ix);
    await this.kv.set('cd.slots.migratedFrom', JSON.stringify({ at: new Date().toISOString(), from: [main?.key, arch ? SAVE_KEYS.archive : null].filter(Boolean) }));
    return ix;
  }

  /** Bir yuvayı yükle: güncel kayıt, olmazsa sırayla yedekler. Hiçbiri olmazsa veri silinmez, 'corrupt' döner. */
  async load(id: string): Promise<SlotLoad> {
    await this.queue.catch(() => undefined);
    let ix;
    try { ix = await this.readIndex(); } catch (e) { return { ok: false, error: 'unreadable', detail: String((e as Error)?.message ?? e) }; }
    const meta = ix?.slots.find((s) => s.id === id);
    if (!meta) return { ok: false, error: 'missing' };
    let anyRaw = false;
    for (const i of [0, 1, 2, 3] as const) {
      let raw: string | null;
      try { raw = await this.kv.get(slotKey(id, i)); } catch (e) { return { ok: false, error: 'unreadable', detail: String((e as Error)?.message ?? e) }; }
      if (!raw) continue;
      anyRaw = true;
      const r = deserialize(raw);
      if (r.ok) {
        if (r.migratedFrom !== null) {
          const k = slotKey(id, `orig.v${r.migratedFrom}`);
          try { if (!(await this.kv.get(k))) await this.kv.set(k, raw); } catch { /* saklanamazsa yükleme sürer */ }
        }
        return { ok: true, sim: r.sim, meta, source: i, migratedFrom: r.migratedFrom };
      }
    }
    return { ok: false, error: anyRaw ? 'corrupt' : 'missing' };
  }

  /** Kaydet (yuva varsa günceller, yoksa oluşturur). Başarısızlıkta SlotWriteError fırlatır; eski kayıt bozulmaz. */
  save(sim: Sim, meta: Pick<SlotMeta, 'id' | 'name' | 'createdAt'> & Partial<SlotMeta>, kind: SlotMeta['kind'], thumb?: string | null): Promise<SlotMeta> {
    const json = serialize(sim); // durum bu anda kopyalanır
    const savedAt = JSON.parse(json.slice(0, json.indexOf(',"checksum"')) + '}').savedAt as string;
    const id = meta.id;
    return this.enqueue(async () => {
      try {
        const ix = (await this.readIndex()) ?? { lastPlayed: null, slots: [] };
        const existing = ix.slots.find((s) => s.id === id);
        if (!existing && ix.slots.length >= MAX_SLOTS) throw new SlotWriteError('limit');
        // 1) geçici alan + doğrulama
        await this.kv.set(slotKey(id, 'tmp'), json);
        if ((await this.kv.get(slotKey(id, 'tmp'))) !== json) throw new Error('verify');
        // 2) yedek kaydırma: .1 her zaman bir önceki geçerli kayıt; .2/.3 en sık 5 dakikada bir
        const cur = await this.kv.get(slotKey(id, 0));
        if (cur && deserialize(cur).ok) {
          const spacingKey = slotKey(id, 'bakAt');
          const last = Number((await this.kv.get(spacingKey)) ?? 0) || 0;
          if (this.now() - last >= BACKUP_SPACING_MS) {
            const b2 = await this.kv.get(slotKey(id, 2));
            if (b2) await this.kv.set(slotKey(id, 3), b2);
            const b1 = await this.kv.get(slotKey(id, 1));
            if (b1) await this.kv.set(slotKey(id, 2), b1);
            await this.kv.set(spacingKey, String(this.now()));
          }
          await this.kv.set(slotKey(id, 1), cur);
        }
        // 3) güncel kayıt
        await this.kv.set(slotKey(id, 0), json);
        if ((await this.kv.get(slotKey(id, 0))) !== json) throw new Error('verify');
        await this.kv.remove(slotKey(id, 'tmp'));
        if (thumb) { try { await this.kv.set(slotKey(id, 'thumb'), thumb); } catch { /* önizleme isteğe bağlı */ } }
        // 4) dizin
        const m = metaFromSim(sim, { ...existing, ...meta }, savedAt, kind);
        const slots = existing ? ix.slots.map((s) => (s.id === id ? m : s)) : [...ix.slots, m];
        await this.writeIndex({ lastPlayed: id, slots });
        this.lastError = null;
        return m;
      } catch (e) {
        const kindErr = e instanceof SlotWriteError ? e.kind : classifyError(e);
        this.lastError = kindErr;
        try { await this.kv.remove(slotKey(id, 'tmp')); } catch { /* yok say */ }
        throw e instanceof SlotWriteError ? e : new SlotWriteError(kindErr, e);
      }
    });
  }

  /** Yeni şehir için yeni kimlik (hiçbir mevcut yuvaya dokunmaz). */
  newMeta(name: string): Pick<SlotMeta, 'id' | 'name' | 'createdAt'> & Partial<SlotMeta> {
    return { id: newId(), name, createdAt: new Date().toISOString(), origin: 'new', playMs: 0 };
  }
  async suggestName(base = 'Şehir') {
    const r = await this.list();
    const names = new Set(r.slots.map((s) => s.name));
    for (let i = 1; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
  }

  async rename(id: string, name: string) {
    const clean = name.replace(/\s+/g, ' ').trim().slice(0, 32);
    if (!clean) return false;
    return this.enqueue(async () => {
      const ix = await this.readIndex();
      if (!ix?.slots.some((s) => s.id === id)) return false;
      await this.writeIndex({ ...ix, slots: ix.slots.map((s) => (s.id === id ? { ...s, name: clean } : s)) });
      return true;
    });
  }

  /** Ayrı kopya: kaynak yuvanın güncel kaydı yeni kimlikle (yedekleri kopyalanmaz). */
  async duplicate(id: string, name: string): Promise<SlotMeta | null> {
    const r = await this.load(id);
    if (!r.ok) return null;
    const thumb = await this.thumb(id);
    return this.save(r.sim, { ...this.newMeta(name), playMs: r.meta.playMs, origin: 'copy' }, 'manual', thumb);
  }

  /** Yalnız bu yuvanın anahtarlarını siler. */
  async remove(id: string) {
    return this.enqueue(async () => {
      const ix = await this.readIndex();
      if (!ix?.slots.some((s) => s.id === id)) return false;
      const keys = this.kv.keys ? (await this.kv.keys()).filter((k) => k.startsWith(`cd.slot.${id}.`)) : [0, 1, 2, 3, 'tmp', 'thumb', 'bakAt'].map((k) => slotKey(id, k as 0));
      const slots = ix.slots.filter((s) => s.id !== id);
      await this.writeIndex({ lastPlayed: ix.lastPlayed === id ? slots[0]?.id ?? null : ix.lastPlayed, slots });
      for (const k of keys) await this.kv.remove(k);
      return true;
    });
  }

  async setLastPlayed(id: string) {
    return this.enqueue(async () => { const ix = await this.readIndex(); if (ix) await this.writeIndex({ ...ix, lastPlayed: id }); });
  }
  async thumb(id: string) { try { return await this.kv.get(slotKey(id, 'thumb')); } catch { return null; } }

  async backups(id: string): Promise<BackupInfo[]> {
    const out: BackupInfo[] = [];
    for (const i of [1, 2, 3] as const) {
      try {
        const raw = await this.kv.get(slotKey(id, i));
        const r = raw ? deserialize(raw) : null;
        if (r?.ok) out.push({ index: i, savedAt: r.savedAt || null, day: r.sim.state.day });
      } catch { /* okunamayan yedek listelenmez */ }
    }
    return out;
  }
  /** Yedeği geri yükle: seçilen yedek güncel olur, mevcut güncel kayıt (geçerliyse) .1'e geçer — kayıp yok. */
  async restoreBackup(id: string, index: 1 | 2 | 3) {
    return this.enqueue(async () => {
      const raw = await this.kv.get(slotKey(id, index));
      const r = raw ? deserialize(raw) : null;
      if (!raw || !r?.ok) return false;
      const cur = await this.kv.get(slotKey(id, 0));
      if (cur && deserialize(cur).ok) await this.kv.set(slotKey(id, index), cur);
      await this.kv.set(slotKey(id, 0), raw);
      if ((await this.kv.get(slotKey(id, 0))) !== raw) throw new Error('verify');
      const ix = await this.readIndex();
      if (ix) await this.writeIndex({ ...ix, slots: ix.slots.map((s) => (s.id === id ? metaFromSim(r.sim, s, r.savedAt || null, 'manual') : s)) });
      return true;
    });
  }

  /** Dışa aktarma metni: yuva özeti + sağlama özetli kayıt (satın alma hakları içermez). */
  async exportText(id: string): Promise<string | null> {
    const r = await this.load(id);
    if (!r.ok) return null;
    const raw = await this.kv.get(slotKey(id, r.source));
    return JSON.stringify({ format: 'cargo-district-city', v: 1, meta: { name: r.meta.name, createdAt: r.meta.createdAt, playMs: r.meta.playMs }, save: JSON.parse(raw!) });
  }
  /** İçe aktarma metnini çözer (yeni yuva biçimi veya eski düz kayıt). Hiçbir şey yazmaz. */
  static parseImport(text: string): { ok: true; saveText: string; name: string | null; playMs: number } | { ok: false; error: 'empty' | 'too_large' | 'parse' | 'not_save' } {
    if (!text || !text.trim()) return { ok: false, error: 'empty' };
    if (text.length > 5 * 1024 * 1024) return { ok: false, error: 'too_large' };
    let j: { format?: string; save?: unknown; meta?: { name?: unknown; playMs?: unknown }; version?: unknown; state?: unknown };
    try { j = JSON.parse(text); } catch { return { ok: false, error: 'parse' }; }
    if (j && j.format === 'cargo-district-city' && j.save && typeof j.save === 'object') {
      const name = typeof j.meta?.name === 'string' ? j.meta.name.slice(0, 32) : null;
      const playMs = Number.isFinite(j.meta?.playMs) ? Math.max(0, Math.min(1e11, Number(j.meta!.playMs))) : 0;
      return { ok: true, saveText: JSON.stringify(j.save), name, playMs };
    }
    if (j && typeof j.version === 'number' && j.state) return { ok: true, saveText: text, name: null, playMs: 0 };
    return { ok: false, error: 'not_save' };
  }
}
