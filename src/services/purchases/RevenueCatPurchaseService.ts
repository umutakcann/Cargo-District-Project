import { Purchases } from '@revenuecat/purchases-capacitor';
import { APP_CONFIG } from '../../config/app.config';
import { CATALOG, productById, type EntitlementId, type ProductId } from '../../config/catalog';
import { platform } from '../../platform/platform';
import type { PurchaseErrorCode, PurchaseResult, PurchaseService, StoreProductInfo, VerifiedEntitlements } from './PurchaseService';

type CustomerInfoLike = { entitlements: { active: Record<string, unknown> } };

/**
 * Android: Google Play Billing, iOS: StoreKit — RevenueCat SDK üzerinden.
 * - Makbuz doğrulaması RevenueCat sunucularında yapılır; hak, doğrulanmış CustomerInfo'dan türetilir.
 * - Play "acknowledge" ve StoreKit "finish" işlemlerini SDK varsayılan olarak kendisi yapar
 *   (purchasesAreCompletedBy: RevenueCat).
 * - İade/iptal: RevenueCat sunucusu hakkı düşürür; güncel CustomerInfo dinleyiciyle gelir.
 * - Anonim kullanıcı kimliği kullanılır; hesap/giriş yoktur. Platformlar arası aktarım vaat edilmez.
 */
export class RevenueCatPurchaseService implements PurchaseService {
  readonly kind = 'revenuecat' as const;
  readonly isRealStore = true;
  private ready = false;
  private listeners: ((e: VerifiedEntitlements) => void)[] = [];
  private inFlight: Promise<PurchaseResult> | null = null;

  private storeId(id: ProductId) {
    const p = productById(id);
    return platform === 'ios' ? p.storeIds.ios : p.storeIds.android;
  }

  async init() {
    const key = platform === 'ios' ? APP_CONFIG.purchases.revenueCatPublicKey.ios : APP_CONFIG.purchases.revenueCatPublicKey.android;
    if (!key) return; // yapılandırılmadı: mağaza "kullanılamıyor" gösterir
    await Purchases.configure({ apiKey: key });
    await Purchases.addCustomerInfoUpdateListener((info) => {
      const e = toEntitlements(info as unknown as CustomerInfoLike);
      this.listeners.forEach((f) => f(e));
    });
    this.ready = true;
  }

  onEntitlements(cb: (e: VerifiedEntitlements) => void) {
    this.listeners.push(cb);
  }

  async getProducts(ids: ProductId[]): Promise<StoreProductInfo[]> {
    if (!this.ready) return ids.map((id) => ({ id, title: null, description: null, priceString: null, isTestPrice: false }));
    try {
      const { products } = await Purchases.getProducts({
        productIdentifiers: ids.map((id) => this.storeId(id)),
        type: 'NON_SUBSCRIPTION' as never,
      });
      return ids.map((id) => {
        const sp = products.find((p) => p.identifier === this.storeId(id));
        return { id, title: sp?.title ?? null, description: sp?.description ?? null, priceString: sp?.priceString ?? null, isTestPrice: false };
      });
    } catch {
      return ids.map((id) => ({ id, title: null, description: null, priceString: null, isTestPrice: false }));
    }
  }

  purchase(id: ProductId): Promise<PurchaseResult> {
    // aynı anda tek satın alma: çift dokunma iki işlem başlatmaz
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.doPurchase(id).finally(() => (this.inFlight = null));
    return this.inFlight;
  }

  private async doPurchase(id: ProductId): Promise<PurchaseResult> {
    if (!this.ready) return { status: 'error', code: 'not_configured', retryable: false };
    try {
      const { products } = await Purchases.getProducts({ productIdentifiers: [this.storeId(id)], type: 'NON_SUBSCRIPTION' as never });
      const product = products[0];
      if (!product) return { status: 'error', code: 'unavailable', retryable: false };
      const res = await Purchases.purchaseStoreProduct({ product });
      const e = toEntitlements(res.customerInfo as unknown as CustomerInfoLike);
      this.listeners.forEach((f) => f(e));
      const granted = productById(id).grants.every((g) => e.active.includes(g));
      // Hak henüz aktif değilse (ör. ertelenmiş onay) bekleyen kabul edilir
      return granted ? { status: 'success' } : { status: 'pending' };
    } catch (err) {
      return mapError(err);
    }
  }

  async restore() {
    if (!this.ready) return { ok: false as const, code: 'not_configured' as PurchaseErrorCode };
    try {
      const { customerInfo } = await Purchases.restorePurchases();
      const e = toEntitlements(customerInfo as unknown as CustomerInfoLike);
      this.listeners.forEach((f) => f(e));
      return { ok: true as const, entitlements: e };
    } catch (err) {
      const m = mapError(err);
      return { ok: false as const, code: m.status === 'error' ? m.code : 'unknown' };
    }
  }

  async fetchEntitlements() {
    if (!this.ready) return null;
    try {
      const { customerInfo } = await Purchases.getCustomerInfo();
      return toEntitlements(customerInfo as unknown as CustomerInfoLike);
    } catch {
      return null;
    }
  }
}

const KNOWN = new Set<string>(CATALOG.map((p) => p.entitlement));

function toEntitlements(info: CustomerInfoLike): VerifiedEntitlements {
  const active = Object.keys(info?.entitlements?.active ?? {}).filter((k) => KNOWN.has(k)) as EntitlementId[];
  return { active, verifiedAt: Date.now(), source: 'revenuecat' };
}

function mapError(err: unknown): PurchaseResult {
  const e = err as { code?: string; userCancelled?: boolean | null };
  switch (e?.code) {
    case '1': return { status: 'cancelled' };
    case '20': return { status: 'pending' };
    case '6': return { status: 'already_owned' };
    case '10':
    case '35': return { status: 'error', code: 'network', retryable: true };
    case '3': return { status: 'error', code: 'not_allowed', retryable: false };
    case '2': return { status: 'error', code: 'store', retryable: true };
    case '23': return { status: 'error', code: 'not_configured', retryable: false };
  }
  if (e?.userCancelled) return { status: 'cancelled' };
  return { status: 'error', code: 'unknown', retryable: true };
}
