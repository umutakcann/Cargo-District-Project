import type { KV } from '../platform/storage';
import { deserialize, peekSavedAt, serialize, type LoadResult } from '../sim/save';
import type { Sim } from '../sim/sim';

export const SAVE_KEYS = {
  main: 'cd.save.main',
  backup: 'cd.save.backup',
  legacy: 'cargo-district.save', // masaüstü web sürümü (v1)
  /** Yeni oyun başlatılırken önceki oyunun saklandığı ayrı yuva. Otomatik yedek döngüsü buna dokunmaz. */
  archive: 'cd.save.archive',
  /** Sürüm geçişinden önceki özgün kayıt (ilk geçişte bir kez yazılır, silinmez) */
  preMigration: 'cd.save.premigration',
  /** v1.9 güvenli yedek: en fazla SAFE_INTERVAL_MS'de bir güncellenir (her kayıtta ezilmez); ana kayıt ve yedek bozulursa son çare */
  safe: 'cd.save.safe',
  /** v1.9 içe aktarmadan hemen önceki şehir (bir sonraki içe aktarmaya kadar ezilmez) */
  preImport: 'cd.save.preimport',
};

/** Güvenli yedeğin en sık güncellenme aralığı (gerçek zaman) */
export const SAFE_INTERVAL_MS = 10 * 60 * 1000;
/** İçe aktarılan dosyanın üst boyut sınırı (bayt) */
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024;

export type ImportCheck =
  | { ok: true; json: string; savedAt: string; day: number; cash: number; version: number; migratedFrom: number | null }
  | { ok: false; error: 'too_large' | 'empty' | 'not_save' | 'parse' | 'unknown' | 'version' | 'checksum' | 'corrupt' };

export type SaveLoad =
  | (Extract<LoadResult, { ok: true }> & { source: 'main' | 'backup' | 'safe' | 'legacy' })
  | { ok: false; error: string; source: null }
  | null;

/**
 * Güvenilir kayıt:
 * - Her yazımdan önce mevcut geçerli kayıt yedeğe taşınır (bir önceki geçerli kayıt korunur).
 * - Yüklemede ana kayıt bozuksa (yarım yazma, sağlama özeti uyuşmazlığı) yedek denenir.
 * - Yazımlar sıraya alınır; aynı anda iki yazım birbirini ezmez.
 */
export class SaveService {
  private queue: Promise<unknown> = Promise.resolve();
  lastSavedAt: Date | null = null;
  lastError: string | null = null;

  constructor(private kv: KV) {}

  /** Güvenli yedeğin son güncellenme zamanı (ms); test için dışarıdan verilebilir */
  now: () => number = () => Date.now();
  private lastSafeAt = 0;

  save(sim: Sim): Promise<boolean> {
    const json = serialize(sim); // durum anında kopyalanır; sonraki adımlar bu metni etkilemez
    const run = async () => {
      try {
        const current = await this.kv.get(SAVE_KEYS.main);
        const currentOk = !!current && deserialize(current).ok;
        if (currentOk) await this.kv.set(SAVE_KEYS.backup, current!);
        // güvenli yedek: yalnızca aralık dolunca ve yalnızca geçerli bir önceki kayıttan (her kayıtta ezilmez)
        if (currentOk) {
          if (!this.lastSafeAt) this.lastSafeAt = Number((await this.kv.get(`${SAVE_KEYS.safe}.at`)) ?? 0) || 0;
          if (this.now() - this.lastSafeAt >= SAFE_INTERVAL_MS) {
            await this.kv.set(SAVE_KEYS.safe, current!);
            this.lastSafeAt = this.now();
            await this.kv.set(`${SAVE_KEYS.safe}.at`, String(this.lastSafeAt));
          }
        }
        await this.kv.set(SAVE_KEYS.main, json);
        // yazılanı geri okuyup doğrula
        const back = await this.kv.get(SAVE_KEYS.main);
        if (back !== json) throw new Error('verify');
        this.lastSavedAt = new Date();
        this.lastError = null;
        return true;
      } catch (e) {
        this.lastError = e instanceof Error ? e.message : 'unknown';
        return false;
      }
    };
    const p = this.queue.then(run, run);
    this.queue = p;
    return p;
  }

  async load(): Promise<SaveLoad> {
    await this.queue.catch(() => undefined);
    const main = await this.kv.get(SAVE_KEYS.main);
    let firstError: string | null = null;
    if (main) {
      const r = deserialize(main);
      if (r.ok) {
        await this.keepOriginal(main, r.migratedFrom);
        return { ...r, source: 'main' };
      }
      firstError = r.error;
    }
    const backup = await this.kv.get(SAVE_KEYS.backup);
    if (backup) {
      const r = deserialize(backup);
      if (r.ok) {
        await this.keepOriginal(backup, r.migratedFrom);
        return { ...r, source: 'backup' };
      }
      firstError ??= r.error;
    }
    const safe = await this.kv.get(SAVE_KEYS.safe);
    if (safe) {
      const r = deserialize(safe);
      if (r.ok) {
        await this.keepOriginal(safe, r.migratedFrom);
        return { ...r, source: 'safe' };
      }
      firstError ??= r.error;
    }
    const legacy = await this.kv.get(SAVE_KEYS.legacy);
    if (legacy) {
      const r = deserialize(legacy);
      if (r.ok) {
        await this.keepOriginal(legacy, r.migratedFrom);
        return { ...r, source: 'legacy' };
      }
      firstError ??= r.error;
    }
    return firstError ? { ok: false, error: firstError, source: null } : null;
  }

  /**
   * Eski sürüm kaydı yeni biçime taşınınca özgün metin ayrı anahtarda saklanır (veri kaybı riskine karşı).
   * Yalnızca ilk kez yazılır; sonraki kayıtlar onu ezmez.
   */
  private async keepOriginal(raw: string, migratedFrom: number | null) {
    if (migratedFrom === null) return;
    try {
      const key = `${SAVE_KEYS.preMigration}.v${migratedFrom}`;
      if (!(await this.kv.get(key))) await this.kv.set(key, raw);
      this.lastMigrationKept = key;
    } catch {
      /* saklanamazsa yükleme yine de sürer */
    }
  }
  lastMigrationKept: string | null = null;

  async info(): Promise<{ exists: boolean; savedAt: string | null }> {
    const main = (await this.kv.get(SAVE_KEYS.main)) ?? (await this.kv.get(SAVE_KEYS.backup)) ?? (await this.kv.get(SAVE_KEYS.legacy));
    return { exists: !!main, savedAt: peekSavedAt(main) };
  }

  /**
   * Yeni oyun: önceki geçerli kayıt ayrı arşiv yuvasına taşınır. Ana kayıt ve otomatik yedek temizlenir;
   * böylece yeni oyunun otomatik kayıtları arşivi asla ezmez ve bozuk ana kayıtta eski oyun
   * yanlışlıkla yedekten açılmaz. Arşiv yalnızca oyuncu isteyince geri yüklenir.
   */
  async archiveForNewGame() {
    await this.queue.catch(() => undefined);
    const run = async () => {
      let prev: string | null = null;
      for (const k of [SAVE_KEYS.main, SAVE_KEYS.backup, SAVE_KEYS.legacy]) {
        const raw = await this.kv.get(k);
        if (raw && deserialize(raw).ok) {
          prev = raw;
          break;
        }
      }
      if (prev) {
        await this.kv.set(SAVE_KEYS.archive, prev);
        if ((await this.kv.get(SAVE_KEYS.archive)) !== prev) throw new Error('archive-verify');
      }
      await this.kv.remove(SAVE_KEYS.main);
      await this.kv.remove(SAVE_KEYS.backup);
      await this.kv.remove(SAVE_KEYS.legacy);
      await this.kv.remove(SAVE_KEYS.safe); // önceki oyun arşivde; yeni oyunun bozuk kaydında eski şehir açılmasın
      this.lastSafeAt = 0;
      await this.kv.remove(`${SAVE_KEYS.safe}.at`);
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }

  /**
   * İçe aktarma ön kontrolü: boyut, biçim, sürüm, sağlama özeti, şekil ve geçiş denenir; hiçbir şey yazılmaz.
   * Sahiplik (satın alma hakkı) içe aktarılan dosyadan ASLA okunmaz; görünüm seçimleri doğrulanarak alınır.
   */
  checkImport(text: string): ImportCheck {
    if (!text || !text.trim()) return { ok: false, error: 'empty' };
    if (text.length > IMPORT_MAX_BYTES) return { ok: false, error: 'too_large' };
    let head: { version?: unknown; state?: unknown };
    try { head = JSON.parse(text); } catch { return { ok: false, error: 'parse' }; }
    if (!head || typeof head !== 'object' || typeof head.version !== 'number' || !head.state) return { ok: false, error: 'not_save' };
    const r = deserialize(text);
    if (!r.ok) return { ok: false, error: r.error };
    return { ok: true, json: serialize(r.sim), savedAt: r.savedAt, day: r.sim.state.day, cash: Math.round(r.sim.state.cash), version: head.version, migratedFrom: r.migratedFrom };
  }

  /** İçe aktar: önce mevcut şehir ayrı yuvaya yedeklenir (doğrulanarak), sonra doğrulanmış kayıt ana kayıt olur. */
  async importSave(check: Extract<ImportCheck, { ok: true }>): Promise<boolean> {
    await this.queue.catch(() => undefined);
    const run = async () => {
      const main = await this.kv.get(SAVE_KEYS.main);
      if (main && deserialize(main).ok) {
        await this.kv.set(SAVE_KEYS.preImport, main);
        if ((await this.kv.get(SAVE_KEYS.preImport)) !== main) throw new Error('preimport-verify');
        await this.kv.set(SAVE_KEYS.backup, main);
      }
      await this.kv.set(SAVE_KEYS.main, check.json);
      if ((await this.kv.get(SAVE_KEYS.main)) !== check.json) throw new Error('import-verify');
      return true;
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p.catch(() => false);
  }

  /** İçe aktarmadan önceki şehre dön (mevcut şehir yedeğe geçer). */
  async undoImport(): Promise<boolean> {
    await this.queue.catch(() => undefined);
    const pre = await this.kv.get(SAVE_KEYS.preImport);
    if (!pre || !deserialize(pre).ok) return false;
    const main = await this.kv.get(SAVE_KEYS.main);
    if (main && deserialize(main).ok) await this.kv.set(SAVE_KEYS.backup, main);
    await this.kv.set(SAVE_KEYS.main, pre);
    await this.kv.remove(SAVE_KEYS.preImport);
    return true;
  }
  async preImportInfo() {
    const raw = await this.kv.get(SAVE_KEYS.preImport);
    return raw && deserialize(raw).ok ? { exists: true, savedAt: peekSavedAt(raw) } : { exists: false, savedAt: null };
  }

  /** Dışa aktarma: geçerli ana kayıt metni (sağlama özetli). Kayıt yoksa null. */
  async exportText(): Promise<string | null> {
    await this.queue.catch(() => undefined);
    const main = await this.kv.get(SAVE_KEYS.main);
    return main && deserialize(main).ok ? main : null;
  }

  async archiveInfo(): Promise<{ exists: boolean; savedAt: string | null }> {
    const raw = await this.kv.get(SAVE_KEYS.archive);
    if (!raw || !deserialize(raw).ok) return { exists: false, savedAt: null };
    return { exists: true, savedAt: peekSavedAt(raw) };
  }

  /** Arşivdeki önceki oyunu ana kayıt yapar; o anki oyun (geçerliyse) arşive geçer. Hiçbir oyun kaybolmaz. */
  async restoreArchive(): Promise<boolean> {
    await this.queue.catch(() => undefined);
    const run = async () => {
      const arch = await this.kv.get(SAVE_KEYS.archive);
      if (!arch || !deserialize(arch).ok) return false;
      const main = await this.kv.get(SAVE_KEYS.main);
      if (main && deserialize(main).ok) await this.kv.set(SAVE_KEYS.archive, main);
      else await this.kv.remove(SAVE_KEYS.archive);
      await this.kv.set(SAVE_KEYS.main, arch);
      await this.kv.remove(SAVE_KEYS.backup);
      return true;
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }
}
