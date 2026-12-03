import { describe, expect, it } from 'vitest';
import { MemoryKV } from '../src/platform/storage';
import { MockPurchaseService } from '../src/services/purchases/MockPurchaseService';
import { EntitlementService } from '../src/services/EntitlementService';
import type { PurchaseService, VerifiedEntitlements } from '../src/services/purchases/PurchaseService';
import { DEFAULT_APPEARANCE, effectiveAppearance } from '../src/config/cosmetics';
import { CATALOG, SELLABLE } from '../src/config/catalog';
import type { EntitlementId } from '../src/config/catalog';

async function setup() {
  const kv = new MemoryKV();
  const store = new MockPurchaseService(kv, 0);
  await store.init();
  const ent = new EntitlementService(kv, store);
  await ent.init();
  return { kv, store, ent };
}

describe('katalog', () => {
  it('fiyat içermez; satışa açık ürünlerin içeriği hazır', () => {
    for (const p of CATALOG) {
      expect(Object.keys(p)).not.toContain('price');
      expect(p.storeIds.android).toBeTruthy();
      expect(p.storeIds.ios).toBeTruthy();
    }
    // v1.9: Akdeniz Mahallesi (yeni ürün) ve Modern Lojistik (mevcut fleet_modern kimliği; mükerrer ürün yok) tamamlandı
    expect(SELLABLE.map((p) => p.id).sort()).toEqual(['fleet_industrial', 'fleet_modern', 'founder_pack', 'remove_ads', 'theme_mediterranean']);
    // içerik hazır olmayan ürünler satışa açık değil
    expect(CATALOG.find((p) => p.id === 'region_harbor')!.available).toBe(false);
    expect(CATALOG.find((p) => p.id === 'fleet_retro')!.available).toBe(false);
    // her ürünün kendine ait hakkı var; aynı hak iki üründe satılmıyor
    const ents = CATALOG.map((p) => p.entitlement);
    expect(new Set(ents).size).toBe(ents.length);
  });
});

describe('satın alma durumları (sahte mağaza ile durum makinesi)', () => {
  it('başarılı satın alma hakkı verir', async () => {
    const { store, ent } = await setup();
    expect(await store.purchase('remove_ads')).toEqual({ status: 'success' });
    expect(ent.has('no_ads')).toBe(true);
  });

  it('iptal hak vermez', async () => {
    const { store, ent } = await setup();
    store.scenario = 'cancel';
    expect(await store.purchase('founder_pack')).toEqual({ status: 'cancelled' });
    expect(ent.has('founder')).toBe(false);
  });

  it('bekleyen işlem onaylanana kadar hak vermez, onayda tek kez verir', async () => {
    const { store, ent } = await setup();
    store.scenario = 'pending';
    expect(await store.purchase('founder_pack')).toEqual({ status: 'pending' });
    expect(ent.has('founder')).toBe(false);
    await store.completePending();
    expect(ent.has('founder')).toBe(true);
  });

  it('ağ hatası yeniden denenebilir olarak döner ve hak vermez', async () => {
    const { store, ent } = await setup();
    store.scenario = 'network_error';
    expect(await store.purchase('remove_ads')).toEqual({ status: 'error', code: 'network', retryable: true });
    expect(ent.has('no_ads')).toBe(false);
    store.scenario = 'success';
    expect((await store.purchase('remove_ads')).status).toBe('success');
  });

  it('yinelenen işlem bildirimi tek hak olarak işlenir', async () => {
    const { store, ent } = await setup();
    expect(await store.grant('fleet_industrial', 'tx-1')).toBe(true);
    expect(await store.grant('fleet_industrial', 'tx-1')).toBe(false);
    expect([...ent.active].filter((e) => e === 'fleet_industrial').length).toBe(1);
  });

  it('çift dokunma tek işlem başlatır', async () => {
    const { store } = await setup();
    const [a, b] = await Promise.all([store.purchase('remove_ads'), store.purchase('remove_ads')]);
    expect(a).toEqual(b);
  });

  it('sahip olunan ürün tekrar satın alınmaz', async () => {
    const { store } = await setup();
    await store.purchase('remove_ads');
    expect(await store.purchase('remove_ads')).toEqual({ status: 'already_owned' });
  });

  it('iade/iptal hakkı düşürür; seçili kozmetik ücretsiz varsayılana döner', async () => {
    const { store, ent } = await setup();
    await store.purchase('founder_pack');
    const pick = { ...DEFAULT_APPEARANCE, livery: 'founder_navy', facade: 'founder_brick', logo: 'compass' };
    expect(effectiveAppearance(pick, (e) => ent.has(e)).livery).toBe('founder_navy');
    await store.refund('founder');
    expect(ent.has('founder')).toBe(false);
    const eff = effectiveAppearance(pick, (e) => ent.has(e));
    expect(eff).toMatchObject({ livery: 'standard', facade: 'standard', logo: 'box', showFounderBadge: false });
  });

  it('geri yükleme: yeni kurulumda mağaza defterinden haklar geri gelir', async () => {
    const { kv, store } = await setup();
    await store.purchase('remove_ads');
    // uygulama silinip yeniden kuruldu: hak önbelleği yok, mağaza hesabı aynı
    kv.data.delete('cd.entitlements.cache');
    const store2 = new MockPurchaseService(kv, 0);
    await store2.init();
    const ent2 = new EntitlementService(new MemoryKV(), store2);
    const r = await store2.restore();
    expect(r.ok).toBe(true);
    expect(ent2.has('no_ads')).toBe(true);
  });

  it('geri yükleme çevrimdışıyken anlaşılır hata döner', async () => {
    const { store } = await setup();
    store.online = false;
    expect(await store.restore()).toEqual({ ok: false, code: 'network' });
  });

  it('sahte mağaza fiyatları test fiyatı olarak işaretlenir', async () => {
    const { store } = await setup();
    const p = await store.getProducts(['remove_ads']);
    expect(p[0].isTestPrice).toBe(true);
  });
});

/** Gerçek mağaza davranışını taklit eden en küçük servis: çevrimdışı önbellek ve uzlaştırma testleri için. */
class FakeRealStore implements PurchaseService {
  readonly kind = 'revenuecat' as const;
  readonly isRealStore = true;
  online = true;
  owned: EntitlementId[] = [];
  private cbs: ((e: VerifiedEntitlements) => void)[] = [];
  async init() {}
  async getProducts() { return []; }
  async purchase() { return { status: 'success' as const }; }
  async restore() { return { ok: true as const, entitlements: { active: this.owned, verifiedAt: Date.now(), source: 'revenuecat' as const } }; }
  async fetchEntitlements() { return this.online ? { active: [...this.owned], verifiedAt: Date.now(), source: 'revenuecat' as const } : null; }
  onEntitlements(cb: (e: VerifiedEntitlements) => void) { this.cbs.push(cb); }
}

describe('hak yetkilendirmesi (gerçek mağaza akışı)', () => {
  it('çevrimdışı açılışta daha önce doğrulanmış kalıcı haklar kullanılır', async () => {
    const kv = new MemoryKV();
    const store = new FakeRealStore();
    store.owned = ['no_ads'];
    const e1 = new EntitlementService(kv, store);
    await e1.init();
    expect(e1.source).toBe('store');
    // yeniden açılış, internet yok
    store.online = false;
    const e2 = new EntitlementService(kv, store);
    await e2.init();
    expect(e2.has('no_ads')).toBe(true);
    expect(e2.source).toBe('offline_cache');
  });

  it('bağlantı gelince mağaza sonucu önbelleğin yerine geçer (iade edilen hak düşer)', async () => {
    const kv = new MemoryKV();
    const store = new FakeRealStore();
    store.owned = ['founder'];
    await new EntitlementService(kv, store).init();
    store.online = false;
    const e = new EntitlementService(kv, store);
    await e.init();
    expect(e.has('founder')).toBe(true);
    store.owned = []; // mağaza tarafında iade
    store.online = true;
    await e.reconcile();
    expect(e.has('founder')).toBe(false);
    expect(e.source).toBe('store');
  });

  it('sahte mağaza önbelleği gerçek mağaza derlemesinde kabul edilmez', async () => {
    const kv = new MemoryKV();
    kv.data.set('cd.entitlements.cache', JSON.stringify({ active: ['no_ads', 'founder'], verifiedAt: 1, source: 'mock' }));
    const store = new FakeRealStore();
    store.online = false;
    const e = new EntitlementService(kv, store);
    await e.init();
    expect(e.has('no_ads')).toBe(false);
    expect(e.source).toBe('none');
  });

  it('elle düzenlenmiş önbellek mağaza ile uzlaştırılınca geçersiz olur', async () => {
    const kv = new MemoryKV();
    kv.data.set('cd.entitlements.cache', JSON.stringify({ active: ['no_ads'], verifiedAt: 1, source: 'revenuecat' }));
    const store = new FakeRealStore(); // mağazada sahiplik yok
    const e = new EntitlementService(kv, store);
    await e.init();
    expect(e.has('no_ads')).toBe(false);
  });
});
