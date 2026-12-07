import { CameraIcon } from './PhotoMode';
import { DemolishDialog, UpgradeDialog } from './BuildingDialogs';
import { DailyIntro, DailyResult } from './DailyRoute';
import { FirstReceipt } from './FirstReceipt';
import { DEV_TOOLS_ALLOWED } from '../config/buildProfile';
import { useEffect, useState } from 'react';
import { Copy, FolderOpen, Gift, Home, Info, Mail, Pause, Play, RefreshCw, Save, Settings as Cog, ShieldCheck, ShoppingBag, Smartphone, Trash2, Wrench } from './icons';
import { CitiesPanel } from './MainMenu';
import { APP_CONFIG } from '../config/app.config';
import { locale, money, t, tm, type Lang } from '../i18n';
import { isNative, platform } from '../platform/platform';
import { MockAdService, type MockAdScenario } from '../services/ads/MockAdService';
import { MockPurchaseService, type MockPurchaseScenario } from '../services/purchases/MockPurchaseService';
import { sponsorAmount } from '../sim/contracts';
import { mainDepot } from '../sim/chapter';
import { buildLock } from '../sim/services';
import { upgradeInfo } from '../sim/build';
import { BUILDS } from '../config/city';
import { DEPOT } from '../config/balance';
import { useGame } from './context';
import { OfflineDialog } from './Economy36';
import { Dialog, Segmented, Slider, Toggle } from './components';
import { StoreScreen } from './Store';
import { CollectionScreen, PreviewBanner } from './Collections';
import { ImportConfirm, SaveStatus } from './Saves';

declare const __APP_VERSION__: string;
declare const __BUILD_TIME__: string;

export function Overlays() {
  const game = useGame();
  const o = game.ui.overlay;
  return (
    <>
      {o === 'pause' && <PauseMenu />}
      {o === 'settings' && <SettingsScreen />}
      {o === 'store' && <StoreScreen />}
      {o === 'privacy' && <PrivacySupport />}
      {o === 'collection' && <CollectionScreen />}
      {(o === 'cities' || o === 'saves') && game.ui.screen === 'game' && <div className="backdrop cities-backdrop" role="presentation"><CitiesPanel /></div>}
      {o === 'saves' && game.ui.screen === 'menu' && <div className="backdrop cities-backdrop" role="presentation"><CitiesPanel /></div>}
      <PreviewBanner />
      <Modals />
      <MockAdOverlay />
      {game.ui.orientationPrompt && (
        <div className="portrait-block" role="dialog" aria-modal="true" aria-labelledby="portrait-title">
          <Smartphone size={48} className="rotate-hint" aria-hidden />
          <h2 id="portrait-title">{t('portrait.title')}</h2>
          <p>{t('portrait.rotate')}</p>
          <button className="btn ghost" onClick={() => game.continuePortrait()}>{t('portrait.continue')}</button>
          <p className="small muted">{t('portrait.lockNote')}</p>
        </div>
      )}
      {game.ui.gfxLost && !game.ui.gfxFailed && <div className="gfx-lost" role="status">{t('common.gfxRestoring')}</div>}
      {game.ui.gfxFailed && (
        <div className="gfx-lost gfx-failed" role="alert" data-test="gfx-failed">
          <p>{t('common.gfxFailed')}</p>
          <button className="btn primary" onClick={() => location.reload()}>{t('common.reload')}</button>
        </div>
      )}
    </>
  );
}

function PauseMenu() {
  const game = useGame();
  return (
    <Dialog title={<><Pause size={20} aria-hidden /> {t('pause.title')}</>} onClose={() => game.resumeFromPause()} className="pause">
      <div className="menu-list">
        <button className="btn primary big" onClick={() => game.resumeFromPause()}><Play size={20} /> {t('pause.resume')}</button>
        <div className="btn-row two">
          <button className="btn big" onClick={() => game.saveNow('manual')} data-test="pause-save"><Save size={20} /> {t('pause.save')}</button>
          <button className="btn big" onClick={() => game.openSlotName('saveAs', null, `${game.ui.active?.name ?? ''} 2`)} data-test="pause-save-as"><Copy size={20} /> {t('pause.saveAs')}</button>
        </div>
        <button className="btn big" onClick={() => game.startPhoto()} data-test="pause-photo"><CameraIcon size={20} /> {t('photo.open')}</button>
        <button className="btn big" onClick={() => game.setOverlay('cities')} data-test="open-saves"><FolderOpen size={20} /> {t('pause.load')}</button>
        <button className="btn big" onClick={() => game.setOverlay('settings')}><Cog size={20} /> {t('menu.settings')}</button>
        {game.commerceEnabled && <button className="btn big" onClick={() => game.setOverlay('store')}><ShoppingBag size={20} /> {t('menu.store')}</button>}
        <button className="btn big" onClick={() => { game.resumeFromPause(); game.restartTutorial(); }}><Info size={20} /> {t('pause.tutorial')}</button>
        <button className="btn big ghost" onClick={() => game.toMainMenu()}><Home size={20} /> {t('pause.mainMenu')}</button>
      </div>
      <p className="muted small">
        <SaveStatus /> {' · '}{t('pause.offlineNote')}
      </p>
    </Dialog>
  );
}

function SettingsScreen() {
  const game = useGame();
  const s = game.settings;
  const set = game.updateSettings.bind(game);
  const back = () => game.setOverlay(game.ui.screen === 'game' ? 'pause' : 'none');
  return (
    <Dialog title={t('settings.title')} onClose={back} wide className="settings">
      <section>
        <h3>{t('settings.audio')}</h3>
        <Slider label={t('settings.music')} value={s.musicVolume} onChange={(v) => set({ musicVolume: v })} />
        <Slider label={t('settings.sfx')} value={s.sfxVolume} onChange={(v) => set({ sfxVolume: v })} />
        <Slider label={t('settings.ambience')} value={s.ambienceVolume} onChange={(v) => set({ ambienceVolume: v })} />
        <Toggle label={t('settings.haptics')} checked={s.haptics} onChange={(v) => set({ haptics: v })} />
      </section>
      <section>
        <h3>{t('settings.graphics')}</h3>
        <Segmented label={t('settings.quality')} value={s.quality} onChange={(v) => set({ quality: v })} options={[
          { value: 'low', label: t('settings.q.low') }, { value: 'medium', label: t('settings.q.medium') }, { value: 'high', label: t('settings.q.high') },
        ]} />
        <p className="hint">{t('settings.qualityHint')}</p>
        <Segmented label={t('settings.shadows')} value={s.shadows} onChange={(v) => set({ shadows: v })} options={[{ value: 'auto', label: t('settings.shadows.auto') }, { value: 'off', label: t('settings.off') }]} />
        <Segmented label={t('settings.effects')} value={s.effects} onChange={(v) => set({ effects: v })} options={[{ value: 'full', label: t('settings.effects.full') }, { value: 'reduced', label: t('settings.effects.reduced') }]} />
        <Toggle label={t('settings.dayNight')} hint={t('settings.dayNightHint')} checked={s.dayNight} onChange={(v) => set({ dayNight: v })} />
        <Toggle label={t('settings.weather')} hint={t('settings.weatherHint')} checked={s.weather} onChange={(v) => set({ weather: v })} />
        <Toggle label={t('settings.cityNews')} hint={t('settings.cityNewsHint')} checked={s.cityNews !== false} onChange={(v) => set({ cityNews: v })} />
        <Segmented label={t('settings.crowd')} value={s.cityLife ? s.crowd : 'off'} onChange={(v) => set(v === 'off' ? { cityLife: false } : { cityLife: true, crowd: v })} options={[{ value: 'off', label: t('settings.off') }, { value: 'low', label: t('settings.crowd.low') }, { value: 'normal', label: t('settings.crowd.normal') }]} />
        <p className="hint">{t('settings.gfxHint')}</p>
        <Segmented label={t('settings.fps')} value={s.fps} onChange={(v) => set({ fps: v })} options={[{ value: 30, label: '30' }, { value: 60, label: '60' }]} />
        <p className="hint">{t('settings.fpsHint')}</p>
      </section>
      <section>
        <h3>{t('settings.access')}</h3>
        <Toggle label={t('settings.reducedMotion')} hint={t('settings.reducedMotionHint')} checked={s.reducedMotion} onChange={(v) => set({ reducedMotion: v })} />
        <Segmented label={t('settings.textSize')} value={s.textSize} onChange={(v) => set({ textSize: v })} options={[
          { value: 'small', label: t('settings.ts.small') }, { value: 'normal', label: t('settings.ts.normal') }, { value: 'large', label: t('settings.ts.large') },
        ]} />
        <p className="hint">{t('settings.shakeNote')}</p>
      </section>
      <section>
        <h3>{t('settings.language')}</h3>
        <Segmented<Lang> label={t('settings.language')} value={s.lang} onChange={(v) => set({ lang: v })} options={[{ value: 'tr', label: 'Türkçe' }, { value: 'en', label: 'English' }]} />
      </section>
      <section>
        <h3>{t('settings.privacy')}</h3>
        <button className="btn" onClick={() => game.setOverlay('privacy')}><ShieldCheck size={16} /> {t('menu.privacy')}</button>
      </section>
      {!isNative && game.commerceEnabled && <DevTools />}
      <ErrorLogSection />
      <section>
        <h3>{t('settings.about')}</h3>
        <p className="small muted">{APP_CONFIG.brand.name} · {t('settings.version', { v: __APP_VERSION__ })} · {platform} · {__BUILD_TIME__.slice(0, 10)}</p>
      </section>
    </Dialog>
  );
}

/** Hata kaydı: son hatalar cihazda saklanır; kopyalanıp destek için paylaşılabilir. */
function ErrorLogSection() {
  const game = useGame();
  const [copied, setCopied] = useState(false);
  const log = game.errorLog;
  const text = log.map((e) => `${e.t} ${e.m}`).join('\n');
  return (
    <section>
      <h3>{t('settings.errors')}</h3>
      <p className="small muted">{log.length ? t('settings.errorsN', { n: log.length }) : t('settings.errorsNone')}</p>
      {log.length > 0 && <pre className="err-log">{log.slice(-5).map((e) => `${e.t.slice(5, 19).replace('T', ' ')} ${e.m}`).join('\n')}</pre>}
      {log.length > 0 && (
        <div className="btn-row">
          <button className="btn small" onClick={() => { navigator.clipboard?.writeText(text).then(() => setCopied(true), () => setCopied(false)); }}>{copied ? t('settings.copied') : t('settings.copyErrors')}</button>
          <button className="btn small" onClick={() => game.clearErrorLog()}>{t('settings.clearErrors')}</button>
        </div>
      )}
    </section>
  );
}

/** Yalnızca tarayıcı demosunda: sahte reklam ve mağaza senaryoları. Native derlemede görünmez. */
function DevTools() {
  const game = useGame();
  const ads = game.services.ads;
  const store = game.services.purchases;
  const [, force] = useState(0);
  if (!DEV_TOOLS_ALLOWED || !(ads instanceof MockAdService) || !(store instanceof MockPurchaseService)) return null;
  const rerender = () => force((x) => x + 1);
  return (
    <section className="devtools">
      <h3><Wrench size={16} aria-hidden /> {t('dev.title')}</h3>
      <p className="hint">{t('dev.note')}</p>
      <Segmented<MockAdScenario> label={t('dev.adScenario')} value={ads.scenario} onChange={(v) => { ads.setScenario(v); rerender(); }} options={[
        { value: 'normal', label: t('dev.ad.normal') }, { value: 'no_fill', label: t('dev.ad.noFill') }, { value: 'fail_show', label: t('dev.ad.fail') }, { value: 'duplicate_callback', label: t('dev.ad.dup') },
      ]} />
      <Segmented<MockPurchaseScenario> label={t('dev.purchaseScenario')} value={store.scenario} onChange={(v) => { store.scenario = v; rerender(); }} options={[
        { value: 'success', label: t('dev.p.success') }, { value: 'cancel', label: t('dev.p.cancel') }, { value: 'pending', label: t('dev.p.pending') }, { value: 'network_error', label: t('dev.p.network') },
      ]} />
      <Toggle label={t('dev.online')} checked={store.online} onChange={(v) => { store.online = v; rerender(); }} />
      <div className="btn-row">
        <button className="btn small" disabled={!store.hasPending} onClick={async () => { await store.completePending(); rerender(); }}>{t('dev.completePending')}</button>
        <button className="btn small" onClick={async () => { await store.refund('founder'); rerender(); }}>{t('dev.refundFounder')}</button>
        <button className="btn small" onClick={async () => { await store.refund('no_ads'); rerender(); }}>{t('dev.refundNoAds')}</button>
        <button className="btn small danger" onClick={async () => { await store.resetAll(); rerender(); }}>{t('dev.reset')}</button>
      </div>
      <details>
        <summary>{t('dev.analytics', { n: game.services.analytics.buffer.length })}</summary>
        <ol className="event-log">
          {game.services.analytics.buffer.slice(-30).reverse().map((e, i) => (
            <li key={i}><code>{e.event}</code> {JSON.stringify(e.params)}</li>
          ))}
        </ol>
      </details>
    </section>
  );
}

function PrivacySupport() {
  const game = useGame();
  const c = game.services.consent.state;
  const s = game.settings;
  const cfg = APP_CONFIG.support;
  const back = () => game.setOverlay(game.ui.screen === 'game' ? 'pause' : game.ui.screen === 'menu' ? 'none' : 'settings');
  return (
    <Dialog title={t('privacy.title')} onClose={back} wide className="privacy">
      <section>
        <button className="btn" data-test="export-playtest" onClick={() => {
          const summary = game.services.analytics.playtest.summary(__APP_VERSION__, platform);
          const url = URL.createObjectURL(new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' }));
          const link = document.createElement('a');
          link.href = url;
          link.download = 'Cargo-District-Test-Ozeti.json';
          document.body.append(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 60000);
        }}>{t('privacy.exportPlaytest')}</button>
      </section>
      <section>
        <h3>{t('privacy.dataTitle')}</h3>
        <ul className="plain">
          <li>{t('privacy.local')}</li>
          {game.commerceEnabled ? (
            <>
              <li>{t('privacy.ads')}</li>
              <li>{t('privacy.purchases')}</li>
            </>
          ) : <li>{t('privacy.desktop')}</li>}
          <li>{t('privacy.analytics')}</li>
          <li>{t('privacy.noPerms')}</li>
        </ul>
        {cfg.privacyPolicyUrl ? (
          <a className="btn" href={cfg.privacyPolicyUrl} target="_blank" rel="noreferrer">{t('privacy.policy')}</a>
        ) : (
          <p className="reason">{t('privacy.policyMissing')}</p>
        )}
      </section>
      {game.commerceEnabled && <section>
        <h3>{t('privacy.adChoices')}</h3>
        <p className="small">{t(`privacy.consent.${c.status}` as 'privacy.consent.unknown')}</p>
        {c.privacyOptionsRequired && <button className="btn" onClick={() => game.openAdPrivacyOptions()}>{t('privacy.adOptions')}</button>}
        {platform === 'ios' && <p className="small muted">{t(APP_CONFIG.ads.requestTrackingAuthorization ? 'privacy.attOn' : 'privacy.attOff')}</p>}
      </section>}
      <section>
        <h3>{t('privacy.analyticsTitle')}</h3>
        <Toggle
          label={t('privacy.analyticsToggle')}
          hint={game.services.analytics.hasRemoteSink ? t('privacy.analyticsRemote') : t('privacy.analyticsLocalOnly')}
          checked={s.analyticsConsent === 'granted'}
          onChange={(v) => game.updateSettings({ analyticsConsent: v ? 'granted' : 'denied' })}
        />
        <p className="small muted" data-test="crash-status">{t(`privacy.crash.${game.services.crash.status}` as 'privacy.crash.no_dsn')}</p>
      </section>
      <section>
        <h3>{t('support.title')}</h3>
        {cfg.email ? (
          <a className="btn" href={`mailto:${cfg.email}?subject=${encodeURIComponent(APP_CONFIG.brand.name)}`}><Mail size={16} /> {cfg.email}</a>
        ) : (
          <p className="reason">{t('support.missing')}</p>
        )}
        <p className="small muted">{t('support.noAccount')}</p>
      </section>
    </Dialog>
  );
}

function Modals() {
  const game = useGame();
  const m = game.ui.modal;
  if (!m) return null;
  if (m.kind === 'confirm-new') {
    return (
      <Dialog title={t('modal.newTitle')} onClose={() => game.closeModal()} actions={<>
        <button className="btn" onClick={() => game.closeModal()}>{t('common.cancel')}</button>
        <button className="btn primary" onClick={() => game.newGame(m.seed)}>{t('modal.newConfirm')}</button>
      </>}>
        <p>{t('modal.newBody')}</p>
      </Dialog>
    );
  }
  if (m.kind === 'load-error') {
    return (
      <Dialog title={t('modal.loadErrorTitle')} onClose={() => game.closeModal()} actions={<>
        <button className="btn" onClick={() => game.closeModal()}>{t('common.close')}</button>
        <button className="btn primary" onClick={() => game.newGame()}>{t('menu.new')}</button>
      </>}>
        <p>{t(`loadError.${m.error}` as 'loadError.corrupt')}</p>
      </Dialog>
    );
  }
  if (m.kind === 'bankrupt') {
    return (
      <Dialog title={t('modal.bankruptTitle')} actions={<>
        {game.ui.saveInfo.exists && <button className="btn" onClick={() => { game.closeModal(); void game.continueGame(); }}>{t('modal.loadLast')}</button>}
        <button className="btn primary" onClick={() => game.newGame()}>{t('menu.new')}</button>
      </>}>
        <p>{t('modal.bankruptBody', { n: game.sim.state.completedContracts, value: money(game.sim.companyValue()) })}</p>
      </Dialog>
    );
  }
  if (m.kind === 'rewarded') return <RewardedOffer />;
  if (m.kind === 'depotChoice') return <DepotChoice />;
  if (m.kind === 'purchase-result') {
    const r = m.result;
    const key = r.status === 'error' ? `purchase.err.${r.code}` : `purchase.${r.status}`;
    return (
      <Dialog title={t(`product.${m.product}.title` as 'product.remove_ads.title')} onClose={() => game.closeModal()} actions={<>
        {r.status === 'error' && r.retryable && <button className="btn" onClick={() => { game.closeModal(); void game.buyProduct(m.product); }}><RefreshCw size={16} /> {t('common.retry')}</button>}
        <button className="btn primary" onClick={() => game.closeModal()}>{t('common.ok')}</button>
      </>}>
        <p>{tm({ k: key })}</p>
      </Dialog>
    );
  }
  if (m.kind === 'import-confirm') return <ImportConfirm />;
  if (m.kind === 'slot-delete') {
    const name = game.ui.slots.find((x) => x.id === m.id)?.name ?? '';
    return (
      <Dialog title={t('slots.deleteTitle')} onClose={() => game.closeModal()} actions={<>
        <button className="btn" onClick={() => game.closeModal()}>{t('common.cancel')}</button>
        <button className="btn danger" onClick={() => game.deleteSlot(m.id)} data-test="slot-delete-confirm"><Trash2 size={16} aria-hidden /> {t('slots.deleteConfirm')}</button>
      </>}>
        <p>{t('slots.deleteBody', { name })}</p>
      </Dialog>
    );
  }
  if (m.kind === 'slot-name') return <SlotNameDialog mode={m.mode} id={m.id} initial={m.name} />;
  if (m.kind === 'slot-backups') {
    return (
      <Dialog title={t('slots.backupsTitle')} onClose={() => game.closeModal()} actions={<button className="btn" onClick={() => game.closeModal()}>{t('common.close')}</button>}>
        {!m.list.length && <p>{t('slots.backupsNone')}</p>}
        <ul className="backup-list">
          {m.list.map((b) => (
            <li key={b.index}>
              <span>{t('slots.backupRow', { day: b.day ?? '—', date: b.savedAt ? new Date(b.savedAt).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) : '—' })}</span>
              <button className="btn small" onClick={() => game.restoreBackup(m.id, b.index)} data-test="backup-restore">{t('slots.restore')}</button>
            </li>
          ))}
        </ul>
      </Dialog>
    );
  }
  if (m.kind === 'slot-import') {
    return (
      <Dialog title={t('slots.importTitle')} onClose={() => game.closeModal()} actions={<>
        <button className="btn" onClick={() => game.closeModal()}>{t('common.cancel')}</button>
        <button className="btn primary" onClick={() => game.confirmImport()} data-test="slot-import-confirm">{t('slots.importConfirm')}</button>
      </>}>
        <p>{t('slots.importBody', { day: m.day, cash: m.cash, date: m.savedAt ? new Date(m.savedAt).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) : '—' })}</p>
        {m.name && <p><strong>{m.name}</strong></p>}
      </Dialog>
    );
  }
  if (m.kind === 'menu-save-failed') {
    return (
      <Dialog title={t('menuSave.title')} onClose={() => game.closeModal()} actions={<>
        <button className="btn" onClick={() => game.closeModal()}>{t('menuSave.stay')}</button>
        <button className="btn danger" onClick={() => game.toMainMenu(true)} data-test="menu-leave-unsaved">{t('menuSave.leave')}</button>
        <button className="btn primary" onClick={async () => { game.closeModal(); await game.toMainMenu(); }}>{t('menuSave.retry')}</button>
      </>}>
        <p>{t('menuSave.body', { reason: t(`save.err.${m.error}` as 'save.err.write', { n: 8 }) })}</p>
      </Dialog>
    );
  }
  if (m.kind === 'demolish') return <DemolishDialog id={m.id} />;
  if (m.kind === 'upgrade') return <UpgradeDialog id={m.id} />;
  if (m.kind === 'offline') return <OfflineDialog />;
  if (m.kind === 'daily-intro') return <DailyIntro />;
  if (m.kind === 'first-receipt') return <FirstReceipt contractId={m.contractId} />;
  if (m.kind === 'daily-result') return <DailyResult result={m.result} best={m.best} record={m.record} streak={m.streak} />;
  return (
    <Dialog title={tm(m.title)} onClose={() => game.closeModal()} actions={<button className="btn primary" onClick={() => game.closeModal()}>{t('common.ok')}</button>}>
      <p>{tm(m.body)}</p>
    </Dialog>
  );
}

/**
 * Bölüm 2 depo kararı: iki seçeneğin bedeli ve sonucu yan yana. Seçim yalnızca ilgili aracı/kartı açar;
 * para, oyuncu inşaatı veya yükseltmeyi ayrıca onaylayınca kesilir.
 */
function DepotChoice() {
  const game = useGame();
  const sim = game.sim;
  const main = mainDepot(sim);
  const lock = buildLock(sim, 'depot');
  const eastEnd = { x: sim.map.bridge.x + 1, y: sim.map.bridge.y };
  const far = main ? sim.routeTiles(main.access, eastEnd) : Infinity;
  const capNext = main ? DEPOT.capacityUpgradeCost[main.capacityLevel + 1] : undefined;
  const dockNext = main ? DEPOT.dockUpgradeCost[main.dockLevel + 1] : undefined;
  const capOk = main ? upgradeInfo(sim, main.id, 'capacity') : null;
  const expandCost = (main && main.capacityLevel < 1 ? capNext ?? 0 : 0) + (main && main.dockLevel < 1 ? dockNext ?? 0 : 0);
  return (
    <Dialog title={t('depotChoice.title')} onClose={() => game.closeModal()} wide className="depot-choice">
      <p className="small">{t('depotChoice.intro', { tiles: Number.isFinite(far) ? far : '—' })}</p>
      <div className="choice-grid">
        <section className="choice">
          <h3>{t('depotChoice.east')}</h3>
          <ul className="small">
            <li>{t('depotChoice.eastCost', { cost: money(BUILDS.depot.cost), n: BUILDS.depot.materials })}</li>
            <li>{t('depotChoice.eastDaily', { amount: money(DEPOT.dailyCost) })}</li>
            <li className="pos">{t('depotChoice.eastPro')}</li>
            <li className="neg">{t('depotChoice.eastCon')}</li>
          </ul>
          {!lock.ok && <p className="reason">{tm(lock.reason)}</p>}
          <button className="btn primary" disabled={!lock.ok} onClick={() => game.chooseDepot('east')} data-test="depot-east">{t('depotChoice.eastGo')}</button>
        </section>
        <section className="choice">
          <h3>{t('depotChoice.expand')}</h3>
          <ul className="small">
            <li>{t('depotChoice.expandCost', { cost: money(expandCost) })}</li>
            <li>{t('depotChoice.expandDaily')}</li>
            <li className="pos">{t('depotChoice.expandPro')}</li>
            <li className="neg">{t('depotChoice.expandCon', { tiles: Number.isFinite(far) ? far : '—' })}</li>
          </ul>
          {capOk && !capOk.ok && capOk.reason && <p className="small muted">{tm(capOk.reason)}</p>}
          <button className="btn" onClick={() => game.chooseDepot('expand')} data-test="depot-expand">{t('depotChoice.expandGo')}</button>
        </section>
      </div>
      <p className="hint">{t('depotChoice.note')}</p>
    </Dialog>
  );
}

/** Ödülü ve isteğe bağlılığı reklamdan önce açıkça gösterir. */
function RewardedOffer() {
  const game = useGame();
  const m = game.ui.modal as Extract<NonNullable<typeof game.ui.modal>, { kind: 'rewarded' }>;
  const status = game.rewardedStatus(m.placement, m.contractId);
  const c = game.sim.contract(m.contractId ?? null);
  const reward = m.placement === 'sponsor_bonus' && c ? t('ad.reward.sponsor', { amount: money(sponsorAmount(c)) })
    : m.placement === 'offline_double' ? t('ad.reward.offline', { amount: money(game.sim.state.offline.pending * 2) })
    : t('ad.reward.refresh');
  return (
    <Dialog title={<><Gift size={20} aria-hidden /> {t('ad.offerTitle')}</>} onClose={() => game.closeModal()} actions={<>
      <button className="btn" onClick={() => game.closeModal()}>{t('ad.noThanks')}</button>
      <button className="btn primary" disabled={!status.ok} onClick={() => game.watchRewarded(m.placement, m.contractId)}>{t('ad.watch')}</button>
    </>}>
      <p className="reward-line">{reward}</p>
      <p className="small">{t('ad.optional')}</p>
      {!status.ok && <p className="reason">{tm(status.reason)}</p>}
      {game.services.ads.kind === 'mock' && <p className="hint">{t('ad.mockNote')}</p>}
    </Dialog>
  );
}

/** Tarayıcı demosunda sahte reklam. Gerçek reklam değildir ve öyle etiketlenir. */
function MockAdOverlay() {
  const game = useGame();
  const ad = game.ui.mockAd;
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!ad) return;
    setLeft(ad.seconds);
    const id = setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000);
    return () => clearInterval(id);
  }, [ad]);
  if (!ad) return null;
  return (
    <div className="mock-ad" role="dialog" aria-modal="true" aria-label={t('ad.mockTitle')}>
      <div className="mock-ad-inner">
        <span className="mock-tag">{t('ad.mockTitle')}</span>
        <p>{t(ad.kind === 'rewarded' ? 'ad.mockRewardedBody' : 'ad.mockInterstitialBody')}</p>
        <div className="mock-count">{left > 0 ? left : '✓'}</div>
        {ad.kind === 'rewarded' ? (
          <div className="btn-row center">
            <button className="btn" onClick={() => ad.resolve('closed_early')}>{t('ad.mockCloseEarly')}</button>
            <button className="btn primary" disabled={left > 0} onClick={() => ad.resolve('completed')}>{t('ad.mockClaim')}</button>
          </div>
        ) : (
          <button className="btn primary" disabled={left > 0} onClick={() => ad.resolve('completed')}>{t('common.close')}</button>
        )}
      </div>
    </div>
  );
}

/** 3.2 yuva adı: yeniden adlandır, ayrı kopya, farklı kaydet */
function SlotNameDialog({ mode, id, initial }: { mode: 'rename' | 'copy' | 'saveAs'; id: string | null; initial: string }) {
  const game = useGame();
  const [name, setName] = useState(initial.slice(0, 32));
  const ok = name.trim().length > 0;
  const go = () => {
    if (!ok) return;
    if (mode === 'rename' && id) void game.renameSlot(id, name);
    else if (mode === 'copy' && id) void game.duplicateSlot(id, name);
    else void game.saveAs(name);
  };
  return (
    <Dialog title={t(`slots.nameTitle.${mode}`)} onClose={() => game.closeModal()} actions={<>
      <button className="btn" onClick={() => game.closeModal()}>{t('common.cancel')}</button>
      <button className="btn primary" disabled={!ok} onClick={go} data-test="slot-name-ok">{t('slots.save')}</button>
    </>}>
      <label className="field" htmlFor="slot-name">{t('slots.nameLabel')}</label>
      <input id="slot-name" className="text-input" value={name} maxLength={32} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go(); }} data-test="slot-name-input" />
    </Dialog>
  );
}
