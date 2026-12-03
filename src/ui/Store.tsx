import noAdsArt from '../assets/coast/pack-0.webp';
import founderArt from '../assets/coast/pack-1.webp';
import fleetArt from '../assets/coast/pack-2.webp';
import { useEffect } from 'react';
import { BadgeCheck, FlaskConical, Loader2, RotateCcw } from './icons';
import { SELLABLE, type ProductId } from '../config/catalog';
import { t } from '../i18n';
import { depotPreview, disposePreviewRenderer, vehiclePreview } from '../render/preview';
import { useGame } from './context';
import { Dialog } from './components';
import { LogoIcon } from './LogoIcon';
import { CollectionFacts, CollectionPreview } from './Collections';
import { COLLECTIONS } from '../game/cosmetics';

/** Mağaza: fiyatlar mağazanın yerelleştirilmiş fiyat metninden gelir; kodda fiyat yoktur. */
export function StoreScreen() {
  const game = useGame();
  useEffect(() => () => disposePreviewRenderer(), []);
  const svc = game.services.purchases;
  const products = game.ui.storeProducts;
  const back = () => game.setOverlay(game.ui.screen === 'game' ? 'pause' : 'none');
  return (
    <Dialog title={t('store.title')} onClose={back} wide className="store">
      {!svc.isRealStore && (
        <p className="test-banner" role="note">
          <FlaskConical size={16} aria-hidden /> {svc.kind === 'mock' ? t('store.mockBanner') : t('store.notConfigured')}
        </p>
      )}
      <div className="store-grid">
        {SELLABLE.map((p) => {
          const info = products?.find((x) => x.id === p.id);
          return <ProductCard key={p.id} id={p.id} price={info?.priceString ?? null} test={info?.isTestPrice ?? false} loading={!products} />;
        })}
      </div>
      <section className="store-terms">
        <h3>{t('store.termsTitle')}</h3>
        <ul>
          <li>{t('store.terms.oneTime')}</li>
          <li>{t('store.terms.cosmetic')}</li>
          <li>{t('store.terms.account')}</li>
          <li>{t('store.terms.restore')}</li>
        </ul>
        <button className="btn ghost" onClick={() => game.openCollection(null)} data-test="open-collection">{t('collection.title')}</button>
        <button className="btn ghost" onClick={() => game.restorePurchases()} disabled={!!game.ui.storeBusy}>
          {game.ui.storeBusy === 'restore' ? <Loader2 size={16} className="spin" /> : <RotateCcw size={16} />} {t('store.restore')}
        </button>
      </section>
    </Dialog>
  );
}

function ProductCard({ id, price, test, loading }: { id: ProductId; price: string | null; test: boolean; loading: boolean }) {
  const game = useGame();
  const cover = id === 'remove_ads' ? noAdsArt : id === 'founder_pack' ? founderArt : id === 'fleet_industrial' ? fleetArt : null;
  const owned = game.owns(id);
  const busy = game.ui.storeBusy === id;
  const items = PRODUCT_ITEMS[id] ?? [];
  let label: string;
  if (owned) label = t('store.owned');
  else if (loading) label = t('store.loadingPrice');
  else if (!price) label = t('store.priceUnavailable');
  else label = test ? t('store.buyTest') : t('store.buy', { price });
  return (
    <article className={`product ${owned ? 'owned' : ''}`}>
      {cover ? <img className="coast-cover" src={cover} alt="" /> : <div className="product-preview">{previewFor(id)}</div>}
      <div className="product-body">
        <h3>{t(`product.${id}.title` as 'product.remove_ads.title')}</h3>
        <p className="small">{t(`product.${id}.desc` as 'product.remove_ads.desc')}</p>
        <details><summary>{t('store.contents')}</summary>{cover && <div className="product-preview">{previewFor(id)}</div>}<ul className="product-items">
          {items.map((k) => <li key={k}>{t(k)}</li>)}
        </ul>
        {COLLECTIONS[id] && <CollectionFacts id={id} />}</details>
        <button data-test={`buy-${id}`} className={`btn ${owned ? '' : 'primary'} full`} disabled={owned || busy || loading || !price || !!game.ui.storeBusy} onClick={() => game.buyProduct(id)}>
          {busy ? <Loader2 size={16} className="spin" /> : owned ? <BadgeCheck size={16} /> : null} {label}
        </button>
        {test && !owned && <p className="hint">{t('store.testPriceNote')}</p>}
      </div>
    </article>
  );
}

const PRODUCT_ITEMS: Partial<Record<ProductId, Parameters<typeof t>[0][]>> = {
  theme_mediterranean: ['product.theme_mediterranean.i1', 'product.theme_mediterranean.i2', 'product.theme_mediterranean.i3', 'product.theme_mediterranean.i4', 'product.theme_mediterranean.i5'],
  fleet_modern: ['product.fleet_modern.i1', 'product.fleet_modern.i2', 'product.fleet_modern.i3', 'product.fleet_modern.i4', 'product.fleet_modern.i5', 'product.fleet_modern.i6'],
  remove_ads: ['product.remove_ads.i1', 'product.remove_ads.i2', 'product.remove_ads.i3'],
  founder_pack: ['product.founder_pack.i1', 'product.founder_pack.i2', 'product.founder_pack.i3', 'product.founder_pack.i4'],
  fleet_industrial: ['product.fleet_industrial.i1', 'product.fleet_industrial.i2', 'product.fleet_industrial.i3'],
};

function previewFor(id: ProductId) {
  if (COLLECTIONS[id]) return <CollectionPreview id={id} />;
  if (id === 'remove_ads') return <div className="noads-art" aria-hidden><span>AD</span></div>;
  if (id === 'founder_pack') {
    return (
      <div className="preview-stack">
        <img src={vehiclePreview('founder_navy', 'compass')} alt={t('store.previewAlt.founderTrucks')} />
        <img src={depotPreview('founder_brick', 'compass')} alt={t('store.previewAlt.founderDepot')} />
        <div className="logo-row" aria-hidden>
          <LogoIcon shape="compass" size={28} bg={0x1d2b45} />
          <LogoIcon shape="hex" size={28} bg={0x1d2b45} />
          <LogoIcon shape="arrow" size={28} bg={0x1d2b45} />
          <span className="founder-badge big">★</span>
        </div>
      </div>
    );
  }
  return (
    <div className="preview-stack">
      <img src={vehiclePreview('industrial_safety', 'box')} alt={t('store.previewAlt.industrial')} />
      <img src={vehiclePreview('industrial_oxide', 'box')} alt={t('store.previewAlt.industrial2')} />
    </div>
  );
}
