import { useEffect, useState } from 'react';
import { Eye, Moon, Paintbrush, RotateCcw, Sun, Truck, Undo2, Wand2 } from './icons';
import { COMPANY_COLORS, DECOR_ITEMS, liveryById } from '../config/cosmetics';
import type { ProductId } from '../config/catalog';
import { t } from '../i18n';
import { decorPreview, fleetPreview, medPreview, modernPreview } from '../render/preview';
import { COLLECTIONS, eligible } from '../game/cosmetics';
import { useGame } from './context';
import { Dialog, Toggle } from './components';

/** Mağaza kartındaki koleksiyon önizlemesi: oyun modelleriyle çizilmiş gerçek görüntü; gece aydınlatması oyunda olduğu için gece görünümü de sunulur. */
export function CollectionPreview({ id }: { id: ProductId }) {
  const game = useGame();
  const [night, setNight] = useState(false);
  const a = game.appearance();
  const company = COMPANY_COLORS[a.companyColor ?? 0];
  const make = () => (id === 'theme_mediterranean' ? medPreview(night) : modernPreview(company, a.logo, night));
  // 3.2: gece/gündüz görüntüsü düğme olayından sonra (bir sonraki görevde) çizilir: dokunma hemen yanıtlanır,
  // yavaş cihazda çizim sürerken önceki görüntü ekranda kalır
  const [src, setSrc] = useState<string>(() => make());
  useEffect(() => { const h = window.setTimeout(() => setSrc(make()), 0); return () => window.clearTimeout(h); }, [night, company, a.logo]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="collection-preview">
      <img src={src} alt={t(id === 'theme_mediterranean' ? 'store.previewAlt.med' : 'store.previewAlt.modern')} data-test={`preview-${id}`} />
      <div className="seg-mini" role="group" aria-label={t('store.dayNight')}>
        <button className={`btn small ${night ? '' : 'primary'}`} aria-pressed={!night} onClick={() => setNight(false)}><Sun size={14} aria-hidden /> {t('store.day')}</button>
        <button className={`btn small ${night ? 'primary' : ''}`} aria-pressed={night} onClick={() => setNight(true)}><Moon size={14} aria-hidden /> {t('store.night')}</button>
      </div>
    </div>
  );
}

/** Koleksiyon kartı ayrıntıları: içerik, uygulanabilir binalar/araçlar, gereken ilerleme, kalıcılık ve "Şehrimde dene". */
export function CollectionFacts({ id }: { id: ProductId }) {
  const game = useGame();
  const c = COLLECTIONS[id]!;
  const can = (c.theme && eligible(game.cos, c.theme).length > 0) || (c.liveries.length > 0 && game.sim.state.vehicles.length > 0);
  return (
    <>
      <p className="small"><strong>{t('store.appliesTo')}</strong> {t(`product.${id}.applies` as 'product.theme_mediterranean.applies')}</p>
      <p className="small"><strong>{t('store.requires')}</strong> {t(`product.${id}.requires` as 'product.theme_mediterranean.requires')}</p>
      <p className="small muted">{t('store.permanent')}</p>
      {game.ui.screen === 'game' && !game.owns(id) && (
        <button className="btn full" onClick={() => game.startPreview(id)} disabled={!can} data-test={`try-${id}`}>
          <Eye size={16} aria-hidden /> {t('store.tryInCity')}
        </button>
      )}
      {game.ui.screen === 'game' && !can && !game.owns(id) && <p className="hint">{t('look.previewNeedsBuilding')}</p>}
      {game.owns(id) && <button className="btn primary full" onClick={() => game.openCollection(id)} data-test={`apply-${id}`}><Wand2 size={16} aria-hidden /> {t('collection.apply')}</button>}
    </>
  );
}

/** "Şehrimde dene" şeridi: önizleme kayda geçmez; gündüz/gece, satın al, çık. */
export function PreviewBanner() {
  const game = useGame();
  const pv = game.ui.lookPreview;
  if (!pv) return null;
  const info = game.ui.storeProducts?.find((p) => p.id === pv.product);
  const owned = game.owns(pv.product);
  return (
    <div className="preview-banner" role="status" data-test="preview-banner">
      <span className="pb-text"><Eye size={16} aria-hidden /> <strong>{t(`product.${pv.product}.title` as 'product.theme_mediterranean.title')}</strong> · {t('look.previewNote')}</span>
      <span className="pb-actions">
        <button className="btn small" onClick={() => game.setPreviewNight(!pv.night)} aria-pressed={pv.night}>{pv.night ? <Sun size={14} aria-hidden /> : <Moon size={14} aria-hidden />} {pv.night ? t('store.day') : t('store.night')}</button>
        {!owned && info?.priceString && <button className="btn small primary" onClick={() => game.buyProduct(pv.product)} disabled={!!game.ui.storeBusy}>{info.isTestPrice ? t('store.buyTest') : t('store.buy', { price: info.priceString })}</button>}
        <button className="btn small" onClick={() => game.endPreview(true)} data-test="preview-exit"><Undo2 size={14} aria-hidden /> {t('look.previewExit')}</button>
      </span>
    </div>
  );
}

/** Koleksiyon: sahip olunan paketler ve uygulama seçenekleri. Görünüm değiştirmek ücretsizdir. */
export function CollectionScreen() {
  const game = useGame();
  const focus = game.ui.collectionFocus;
  const owned = (Object.keys(COLLECTIONS) as ProductId[]).filter((id) => game.owns(id));
  const close = () => { game.ui.collectionNote = null; game.setOverlay(game.ui.screen === 'game' ? 'none' : 'none'); };
  return (
    <Dialog title={<><Paintbrush size={20} aria-hidden /> {t('collection.title')}</>} onClose={close} wide className="collection">
      {game.ui.collectionNote && <p className="ok-banner" role="status">{t(game.ui.collectionNote.k as 'collection.thanks')}</p>}
      <p className="small muted">{t('collection.intro')}</p>
      <CompanyColor />
      {!owned.length && <p>{t('collection.none')}</p>}
      {owned.sort((a, b) => (a === focus ? -1 : b === focus ? 1 : 0)).map((id) => <OwnedPack key={id} id={id} />)}
      <p className="hint">{t('collection.storeNote', { src: t(`ent.source.${game.services.entitlements.source}` as 'ent.source.store') })}</p>
    </Dialog>
  );
}

function CompanyColor() {
  const game = useGame();
  const a = game.settings.appearance;
  return (
    <div className="company-color" role="group" aria-label={t('look.companyColor')}>
      <span className="small strong">{t('look.companyColor')}</span>
      {COMPANY_COLORS.map((c, i) => (
        <button key={c} className={`color-dot ${(a.companyColor ?? 0) === i ? 'selected' : ''}`} style={{ background: `#${c.toString(16).padStart(6, '0')}` }} aria-pressed={(a.companyColor ?? 0) === i} aria-label={t('look.colorN', { n: i + 1 })} onClick={() => game.updateSettings({ appearance: { ...a, companyColor: i } })} />
      ))}
    </div>
  );
}

function OwnedPack({ id }: { id: ProductId }) {
  const game = useGame();
  const c = COLLECTIONS[id]!;
  const looks = game.sim.state.looks;
  const a = game.appearance();
  const inGame = game.ui.screen === 'game';
  const n = c.theme ? eligible(game.cos, c.theme).length : 0;
  const applied = c.theme ? Object.values(looks.buildings).filter((x) => x === c.theme).length : 0;
  const auto = c.theme ? c.kinds.every((k) => looks.defaults[k] === c.theme) : false;
  return (
    <section className="owned-pack" data-test={`owned-${id}`}>
      <h3>{t(`product.${id}.title` as 'product.theme_mediterranean.title')}</h3>
      {c.theme && (
        <>
          <p className="small">{t('collection.themeStatus', { applied, n })}</p>
          {inGame && (
            <div className="btn-row">
              <button className="btn primary" disabled={!n} onClick={() => game.applyTheme(c.theme!, { kind: 'all' })} data-test={`apply-all-${id}`}><Wand2 size={16} aria-hidden /> {t('collection.applyAll', { n })}</button>
              <button className="btn" disabled={!applied} onClick={() => game.applyTheme(c.theme!, { kind: 'free' })} data-test={`revert-${id}`}><RotateCcw size={16} aria-hidden /> {t('collection.revertAll')}</button>
            </div>
          )}
          {inGame && <Toggle label={t('collection.autoNew')} hint={t('collection.autoNewHint')} checked={auto} onChange={(v) => game.setThemeDefault(c.theme!, v)} />}
          <p className="hint">{t('collection.oneHint')}</p>
        </>
      )}
      {c.liveries.length > 0 && (
        <>
          <h4>{t('collection.fleet')}</h4>
          <div className="livery-row">
            {c.liveries.map((lv) => (
              <figure key={lv} className="livery-fig">
                <img src={fleetPreview(lv, COMPANY_COLORS[a.companyColor ?? 0], a.logo)} alt={t(`livery.${lv}` as 'livery.standard')} />
                <figcaption>{t(`livery.${lv}` as 'livery.standard')}</figcaption>
                {inGame && <button className="btn small" disabled={!game.sim.state.vehicles.length} onClick={() => game.applyLivery(lv, { kind: 'fleet' })} data-test={`fleet-${lv}`}><Truck size={14} aria-hidden /> {t('collection.applyFleet')}</button>}
              </figure>
            ))}
          </div>
          {inGame && <button className="btn small" onClick={() => game.applyLivery(null, { kind: 'fleet' })}><RotateCcw size={14} aria-hidden /> {t('collection.fleetRevert', { name: t(`livery.${liveryById(a.livery).id}` as 'livery.standard') })}</button>}
          <p className="hint">{t('collection.vehicleHint')}</p>
        </>
      )}
      {c.decor.length > 0 && (
        <>
          <h4>{t('collection.decor')}</h4>
          <div className="decor-row">
            {c.decor.map((d) => (
              <button key={d} className="decor-pick" disabled={!inGame} onClick={() => { game.setOverlay('none'); game.startDecor(d); }} data-test={`decor-${d}`}>
                <img src={decorPreview(d)} alt="" />
                <span>{t(`decor.${d}` as 'decor.tree')}</span>
              </button>
            ))}
          </div>
          <p className="hint">{t('collection.decorHint')}</p>
        </>
      )}
    </section>
  );
}
export { DECOR_ITEMS };
