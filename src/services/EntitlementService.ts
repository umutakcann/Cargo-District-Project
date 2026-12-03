import type { EntitlementId } from '../config/catalog';
import type { KV } from '../platform/storage';
import type { PurchaseService, VerifiedEntitlements } from './purchases/PurchaseService';

const CACHE_KEY = 'cd.entitlements.cache';

export type EntitlementSource = 'store' | 'offline_cache' | 'mock' | 'desktop' | 'none';

/**
 * Hakların tek doğruluk kaynağı mağaza doğrulamasıdır (RevenueCat CustomerInfo).
 * Yerel önbellek yalnızca son doğrulanmış durumun bir kopyasıdır: çevrimdışı açılışta
 * daha önce doğrulanmış kalıcı hakları kullanılabilir kılar ve bağlantı gelince
 * mağaza sonucuyla değiştirilir (iade edilen hak bu sırada düşer).
 * Sahte mağaza hakları ayrı işaretlenir ve native derlemede oluşmaz.
 */
export class EntitlementService {
  active = new Set<EntitlementId>();
  source: EntitlementSource = 'none';
  verifiedAt: number | null = null;
  private listeners: (() => void)[] = [];

  constructor(private kv: KV, private store: PurchaseService) {
    store.onEntitlements((e) => this.apply(e));
  }

  async init() {
    try {
      const raw = await this.kv.get(CACHE_KEY);
      if (raw) {
        const c = JSON.parse(raw) as VerifiedEntitlements;
        // önbellek, yalnızca aynı tür mağazadan gelmişse kullanılır (sahte ↔ gerçek karışmaz)
        const expected = this.store.kind === 'mock' ? 'mock' : this.store.kind === 'desktop' ? 'desktop' : 'revenuecat';
        if (c.source === expected && Array.isArray(c.active)) {
          this.active = new Set(c.active);
          this.verifiedAt = c.verifiedAt;
          this.source = c.source === 'mock' ? 'mock' : c.source === 'desktop' ? 'desktop' : 'offline_cache';
        }
      }
    } catch {
      /* önbellek okunamadı */
    }
    this.emit();
    await this.reconcile();
  }

  /** Açılışta ve ön plana dönüşte mağazayla uzlaştır. */
  async reconcile() {
    const e = await this.store.fetchEntitlements();
    if (e) this.apply(e);
  }

  apply(e: VerifiedEntitlements) {
    this.active = new Set(e.active);
    this.verifiedAt = e.verifiedAt;
    this.source = e.source === 'mock' ? 'mock' : e.source === 'desktop' ? 'desktop' : 'store';
    this.kv.set(CACHE_KEY, JSON.stringify(e)).catch(() => undefined);
    this.emit();
  }

  has(id: EntitlementId) {
    return this.active.has(id);
  }

  onChange(cb: () => void) {
    this.listeners.push(cb);
    return () => (this.listeners = this.listeners.filter((f) => f !== cb));
  }
  private emit() {
    this.listeners.forEach((f) => f());
  }
}
