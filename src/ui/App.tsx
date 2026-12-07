import { PhotoMode } from './PhotoMode';
import { WelcomeChip } from './Residents';
import { useEffect, useRef, useState } from 'react';
import { cityInteractionBlocked } from '../game/uiBlocking';
import { Game } from '../game/game';
import { GameContext, useGame } from './context';
import { BuildTutorial, BuildUI } from './BuildUI';
import { CameraControls, Dock, EventCards, FollowBadge, ObjectiveChip, Toasts, TopBar } from './Hud';
import { GuideCoach } from './Guide';
import { ContractsPanel } from './ContractsPanel';
import { FleetPanel } from './FleetPanel';
import { CompanyPanel } from './CompanyPanel';
import { InfoPanel } from './InfoPanel';
import { Operations } from './Operations';
import { ActionMenu } from './ActionMenu';
import { NewsLayer, ObjectCard, PedCard } from './CityLayer';
import { MainMenu } from './MainMenu';
import { Overlays } from './Overlays';
import { t } from '../i18n';
import { SplashScreen } from '@capacitor/splash-screen';
import { isNative } from '../platform/platform';
import { DIAG_ENABLED, DiagPanel } from './DiagPanel';
import { DEV_TOOLS_ALLOWED } from '../config/buildProfile';
import { classifyGfxError, type GfxFailure } from '../platform/webglProbe';

/** 2.8: açılış ekranında görünen aşama (index.html'deki statik açılış katmanına yazılır) */
function showBootPhase(phase: string) {
  const splash = document.getElementById('boot-splash');
  if (!splash) return;
  let el = document.getElementById('boot-phase');
  if (!el) { el = document.createElement('small'); el.id = 'boot-phase'; el.setAttribute('role', 'status'); splash.firstElementChild?.appendChild(el); }
  el.textContent = t(`boot.phase.${phase}` as never);
}

/** 2.8: grafik başlatılamadı — neden, kaydın güvende olduğu, yeniden dene ve düşük grafikle dene */
function FatalScreen({ game, kind, detail }: { game: Game; kind: GfxFailure; detail: string }) {
  const [busy, setBusy] = useState(false);
  const low = async () => {
    setBusy(true);
    try { await game.services.settings.update({ quality: 'low', shadows: 'off', effects: 'reduced' }); } catch { /* ayar yazılamadı: yine de yeniden dene */ }
    location.reload();
  };
  return (
    <div className="fatal" role="alert" data-test="fatal" data-kind={kind}>
      <div className="fatal-card">
        <h2>{t('boot.fail.title')}</h2>
        <p>{t(`boot.fail.${kind}` as never)}</p>
        <p className="small">{t('boot.fail.saveSafe')}</p>
        <div className="fatal-actions">
          <button className="btn primary big" data-test="fatal-retry" onClick={() => location.reload()} disabled={busy}>{t('boot.fail.retry')}</button>
          {kind !== 'no-api' && <button className="btn big" data-test="fatal-low" onClick={low} disabled={busy}>{t('boot.fail.low')}</button>}
        </div>
        <details><summary>{t('boot.fail.detail')}</summary><code>{detail}</code></details>
      </div>
    </div>
  );
}

function Hud() {
  const game = useGame();
  const u = game.ui;
  const scale = game.settings ? { small: 0.9, normal: 1, large: 1.15 }[game.settings.textSize] : 1;
  return (
    <div
      className={`hud screen-${u.screen} ${u.panel !== 'none' ? 'panel-open' : ''} ${u.selection && u.infoOpen ? 'info-open' : ''} ${game.settings?.reducedMotion ? 'reduced-motion' : ''}`}
      style={{ ['--ui-scale' as string]: scale }}
    >
      {u.screen === 'boot' && <div className="boot">{t('common.loading')}</div>}
      {u.screen === 'menu' && <MainMenu />}
      {u.screen === 'game' && (
        <>
          <div className="city-hud" style={{display:u.operations||u.photo?'none':undefined}} inert={cityInteractionBlocked(u)}>
          <TopBar />
          <ObjectiveChip />
          <WelcomeChip />
          <FollowBadge />
          {u.panel === 'contracts' && <ContractsPanel />}
          {u.panel === 'fleet' && <FleetPanel />}
          {u.panel === 'company' && <CompanyPanel />}
          <NewsLayer />
          <InfoPanel />
          <ActionMenu />
          <PedCard />
          <ObjectCard />
          <GuideCoach />
          <CameraControls />
          <BuildUI />
          <BuildTutorial />
          <Dock />
          <Toasts />
          </div>
          {u.operations && <Operations />}
          {u.photo && <PhotoMode />}
          <EventCards />
        </>
      )}
      {u.screen !== 'boot' && <Overlays />}
    </div>
  );
}

export function App() {
  const ref = useRef<HTMLDivElement>(null);
  const [game] = useState(() => {
    const g = new Game();
    // Otomatik tarayıcı testleri için: yalnızca ?debug=1 ile açıldığında erişilebilir
    if (DEV_TOOLS_ALLOWED && new URLSearchParams(location.search).has('debug')) (window as unknown as { __cd: Game }).__cd = g;
    return g;
  });
  const [error, setError] = useState<{ kind: GfxFailure; detail: string } | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    // Yakalanmamış hatalar teşhis paneline yazılır (oyunu durdurmaz)
    const onErr = (e: ErrorEvent) => game.noteError(e.error ?? e.message);
    const onRej = (e: PromiseRejectionEvent) => game.noteError(e.reason);
    window.addEventListener('error', onErr);
    window.addEventListener('unhandledrejection', onRej);
    game.onBootPhase = showBootPhase;
    showBootPhase(game.ui.bootPhase);
    const finish = () => {
      setReady(true);
      document.getElementById('boot-splash')?.remove();
      if (isNative) void SplashScreen.hide().catch(() => undefined);
    };
    game
      .boot()
      .catch((e) => game.noteError(e)) // açılış adımı başarısız olsa da menüye ulaşılır
      .then(() => {
        if (cancelled || !ref.current) return;
        try {
          game.mount(ref.current);
        } catch (e) {
          console.error(e);
          game.noteError(e);
          game.setBootPhase('failed');
          setError(classifyGfxError(e));
        }
        finish();
      });
    return () => {
      cancelled = true;
      window.removeEventListener('error', onErr);
      window.removeEventListener('unhandledrejection', onRej);
      game.unmount();
    };
  }, [game]);
  return (
    <GameContext.Provider value={game}>
      <div className="app">
        <div className="viewport" ref={ref} />
        {error ? <FatalScreen game={game} kind={error.kind} detail={error.detail} /> : ready && <Hud />}
        {DIAG_ENABLED && ready && <DiagPanel />}
      </div>
    </GameContext.Provider>
  );
}
