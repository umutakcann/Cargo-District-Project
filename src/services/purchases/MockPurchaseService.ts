import { SELLABLE, productById, type EntitlementId, type ProductId } from '../../config/catalog';
import type { KV } from '../../platform/storage';
import type { PurchaseResult, PurchaseService, StoreProductInfo, VerifiedEntitlements } from './PurchaseService';

/**
 * TARAYICI DEMOSU İÇİN SAHTE MAĞAZA. Gerçek ödeme almaz, gerçek mağaza entegrasyonu değildir.
 * Fiyatlar "test fiyatı" olarak işaretlenir. Native (Android/iOS) derlemede hiçbir zaman kullanılmaz.
 * Geliştirici senaryoları satın alma durum makinesinin tüm dallarını denemek içindir.
 */
export type MockPurchaseScenario = 'success' | 'cancel' | 'pending' | 'network_error' | 'already_owned';

const KEY = 'cd.mockstore.ledger';

interface Ledger {
  owned: EntitlementId[];
  pending: { id: ProductId; at: number }[];
  /** Mağaza tarafında yinelenen işlem bildirimlerini taklit etmek için işlem kimlikleri. */
  transactions: string[];
}

export class MockPurchaseService implements PurchaseService {
  readonly kind = 'mock' as const;
  readonly isRealStore = false;
  scenario: MockPurchaseScenario = 'success';
  online = true;
  private ledger: Ledger = { owned: [], pending: [], transactions: [] };
  private listeners: ((e: VerifiedEntitlements) => void)[] = [];
  private inFlight: Promise<PurchaseResult> | null = null;

  constructor(private kv: KV, private delayMs = 600) {}

  async init() {
    try {
      const raw = await this.kv.get(KEY);
      if (raw) this.ledger = { ...this.ledger, ...JSON.parse(raw) };
    } catch {
      /* boş defter */
    }
  }
  private async persist() {
    await this.kv.set(KEY, JSON.stringify(this.ledger));
  }
  private snapshot(): VerifiedEntitlements {
    return { active: [...this.ledger.owned], verifiedAt: Date.now(), source: 'mock' };
  }
  private emit() {
    const e = this.snapshot();
    this.listeners.forEach((f) => f(e));
  }
  onEntitlements(cb: (e: VerifiedEntitlements) => void) {
    this.listeners.push(cb);
  }
  private wait() {
    return new Promise((r) => setTimeout(r, this.delayMs));
  }

  async getProducts(ids: ProductId[]): Promise<StoreProductInfo[]> {
    await this.wait();
    if (!this.online) return ids.map((id) => ({ id, title: null, description: null, priceString: null, isTestPrice: true }));
    return ids.map((id) => ({ id, title: null, description: null, priceString: 'TEST', isTestPrice: true }));
  }

  purchase(id: ProductId): Promise<PurchaseResult> {
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.doPurchase(id).finally(() => (this.inFlight = null));
    return this.inFlight;
  }

  private async doPurchase(id: ProductId): Promise<PurchaseResult> {
    await this.wait();
    if (!this.online || this.scenario === 'network_error') return { status: 'error', code: 'network', retryable: true };
    const grants = productById(id).grants;
    if (this.scenario === 'already_owned' || grants.every((g) => this.ledger.owned.includes(g))) return { status: 'already_owned' };
    if (this.scenario === 'cancel') return { status: 'cancelled' };
    if (this.scenario === 'pending') {
      this.ledger.pending.push({ id, at: Date.now() });
      await this.persist();
      return { status: 'pending' };
    }
    await this.grant(id, `tx-${id}-${Date.now()}`);
    return { status: 'success' };
  }

  /** İşlem kimliği bazında idempotent: aynı işlem iki kez bildirilse de tek hak verilir. */
  async grant(id: ProductId, transactionId: string) {
    if (this.ledger.transactions.includes(transactionId)) return false;
    this.ledger.transactions.push(transactionId);
    for (const g of productById(id).grants) if (!this.ledger.owned.includes(g)) this.ledger.owned.push(g);
    await this.persist();
    this.emit();
    return true;
  }

  /** Geliştirici aracı: bekleyen ödemeyi onayla (mağaza tarafında tamamlanmış gibi). */
  async completePending() {
    const list = this.ledger.pending.splice(0);
    for (const p of list) await this.grant(p.id, `tx-pending-${p.id}-${p.at}`);
    await this.persist();
  }

  /** Geliştirici aracı: iade / hak iptali. */
  async refund(e: EntitlementId) {
    this.ledger.owned = this.ledger.owned.filter((x) => x !== e);
    await this.persist();
    this.emit();
  }

  /** Geliştirici aracı: tüm test satın alımlarını sıfırla. */
  async resetAll() {
    this.ledger = { owned: [], pending: [], transactions: [] };
    await this.persist();
    this.emit();
  }

  async restore() {
    await this.wait();
    if (!this.online) return { ok: false as const, code: 'network' as const };
    const e = this.snapshot();
    this.emit();
    return { ok: true as const, entitlements: e };
  }

  async fetchEntitlements() {
    if (!this.online) return null;
    return this.snapshot();
  }

  get hasPending() {
    return this.ledger.pending.length > 0;
  }
}

/** Native platformda mağaza yapılandırılmamışsa: tüm işlemler açık bir hata ile reddedilir. */
export class UnavailablePurchaseService implements PurchaseService {
  readonly kind = 'unavailable' as const;
  readonly isRealStore = false;
  async init() {}
  async getProducts(ids: ProductId[]) {
    return ids.map((id) => ({ id, title: null, description: null, priceString: null, isTestPrice: false }));
  }
  async purchase(): Promise<PurchaseResult> {
    return { status: 'error', code: 'not_configured', retryable: false };
  }
  async restore() {
    return { ok: false as const, code: 'not_configured' as const };
  }
  async fetchEntitlements() {
    return null;
  }
  onEntitlements() {}
}

/**
 * PC (Electron) tam sürümü: uygulama içi satın alma yoktur. Satışa hazır tüm içerik
 * (reklamsız deneyim ve kozmetik paketler) sürümün parçası olarak yerelde açıktır.
 */
export class DesktopEditionService implements PurchaseService {
  readonly kind = 'desktop' as const;
  readonly isRealStore = false;
  async init() {}
  async getProducts(ids: ProductId[]) {
    return ids.map((id) => ({ id, title: null, description: null, priceString: null, isTestPrice: false }));
  }
  async purchase(): Promise<PurchaseResult> {
    return { status: 'already_owned' };
  }
  async restore() {
    return { ok: true as const, entitlements: this.snapshot() };
  }
  async fetchEntitlements() {
    return this.snapshot();
  }
  onEntitlements() {}
  private snapshot(): VerifiedEntitlements {
    const active = Array.from(new Set(SELLABLE.flatMap((p) => p.grants))) as EntitlementId[];
    return { active, verifiedAt: Date.now(), source: 'desktop' };
  }
}
