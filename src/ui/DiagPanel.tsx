import { DEV_TOOLS_ALLOWED } from '../config/buildProfile';
import { useEffect, useState } from 'react';
import { isNative } from '../platform/platform';
import { viewport } from '../platform/viewport';
import { useGame } from './context';

/**
 * Geliştirici teşhis paneli. Yalnızca geliştirme sunucusunda (npm run dev) veya web'de adrese
 * ?diag=1 eklenince görünür; native ve normal kullanıcı sürümünde gösterilmez.
 */
export const DIAG_ENABLED = DEV_TOOLS_ALLOWED && (import.meta.env.DEV || (!isNative && typeof location !== 'undefined' && new URLSearchParams(location.search).has('diag')));

export function DiagPanel() {
  const game = useGame();
  const [, tick] = useState(0);
  const [fps, setFps] = useState(0);
  useEffect(() => {
    let frames = 0, raf = 0, last = performance.now();
    const loop = (now: number) => {
      frames++;
      if (now - last >= 1000) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
        tick((x) => x + 1);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const v = viewport.info;
  const u = game.ui;
  const r = game.renderer?.size;
  const overlay = u.orientationPrompt ? 'orientation' : u.gfxLost ? 'gfx-lost' : u.mockAd ? 'ad' : u.modal ? `modal:${u.modal.kind}` : u.overlay !== 'none' ? u.overlay : u.panel !== 'none' ? `panel:${u.panel}` : '—';
  const so = (screen.orientation && screen.orientation.type) || '—';
  return (
    <div className="diag" aria-hidden>
      <div>vp {v.w}×{v.h} · inner {innerWidth}×{innerHeight} · dpr {devicePixelRatio}</div>
      <div>canvas {r ? `${r.w}×${r.h} → ${r.bw}×${r.bh}` : '—'}{r?.retries ? ` (retry ${r.retries})` : ''}</div>
      <div>orient {v.orientation}{v.phone ? ' · phone' : ''} · screen {so} · measure #{v.count} {v.reason}</div>
      <div>overlay {overlay} · screen {u.screen} · boot {u.bootPhase}</div>
      <div>fps {fps} · sim {game.simRunning ? 'running' : 'stopped'}</div>
      <div className="diag-err">error {u.lastError ?? '—'}</div>
    </div>
  );
}
