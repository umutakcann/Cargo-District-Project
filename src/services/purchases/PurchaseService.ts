import type { EntitlementId, ProductId } from '../../config/catalog';

export interface StoreProductInfo {
  id: ProductId;
  title: string | null;
  description: string | null;
  /** Mağazanın yerelleştirilmiş fiyat metni (para birimi ve bölgesel fiyat dahil). Uydurulmaz; yoksa null. */
  priceString: string | null;
  /** Test ortamı fiyatı mı? (sahte mağaza) Arayüz bunu gerçek fiyat gibi göstermez. */
  isTestPrice: boolean;
}

export type PurchaseErrorCode = 'network' | 'not_configured' | 'not_allowed' | 'store' | 'unavailable' | 'unknown';

export type PurchaseResult =
  | { status: 'success' }
  | { status: 'cancelled' }
  | { status: 'pending' } // ödeme onay bekliyor (örn. aile onayı, nakit ödeme); hak henüz verilmez
  | { status: 'already_owned' }
  | { status: 'error'; code: PurchaseErrorCode; retryable: boolean };

/** Mağaza tarafından doğrulanmış haklar. */
export interface VerifiedEntitlements {
  active: EntitlementId[];
  verifiedAt: number; // ms
  source: 'revenuecat' | 'mock' | 'desktop';
}

export interface PurchaseService {
  readonly kind: 'revenuecat' | 'mock' | 'unavailable' | 'desktop';
  /** Gerçek para içeren bir mağazaya mı bağlı? Sahte mağazada false. */
  readonly isRealStore: boolean;
  init(): Promise<void>;
  getProducts(ids: ProductId[]): Promise<StoreProductInfo[]>;
  purchase(id: ProductId): Promise<PurchaseResult>;
  restore(): Promise<{ ok: true; entitlements: VerifiedEntitlements } | { ok: false; code: PurchaseErrorCode }>;
  /** Mağazadan güncel hakları ister (yeniden açılış/uzlaştırma). Çevrimdışıysa null dönebilir. */
  fetchEntitlements(): Promise<VerifiedEntitlements | null>;
  /** Mağaza tarafında değişiklik (iade, iptal, bekleyen işlemin tamamlanması) olduğunda çağrılır. */
  onEntitlements(cb: (e: VerifiedEntitlements) => void): void;
}
