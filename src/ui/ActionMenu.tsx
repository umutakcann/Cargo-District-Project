import { useEffect, useRef, useState, type ReactElement } from 'react';
import { ArrowBigUpDash, Info, Move, RotateCw, Truck, X, MoreHorizontal } from './icons';
import { money, t, tm } from '../i18n';
import { cityInteractionBlocked } from '../game/uiBlocking';
import { useGame } from './context';
import { buildingActions, type ActionId } from '../game/actions';
import type { Msg } from '../sim/types';
import { selectionStatus, splitActions } from '../game/selectionCard';


/** Buldozer simgesi (özgün çizim; simge kütüphanesinde yok). */
export function Bulldozer({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 6v9l3-1" />
      <rect x="7" y="9" width="10" height="5" rx="1" />
      <path d="M10 9V5h5l2 4" />
      <rect x="6" y="15" width="13" height="4" rx="2" />
      <circle cx="9" cy="17" r="0.6" fill="currentColor" />
      <circle cx="16" cy="17" r="0.6" fill="currentColor" />
    </svg>
  );
}

const ICON: Record<ActionId, (s: number) => ReactElement> = {
  interior: (s) => <Truck size={s} aria-hidden />,
  info: (s) => <Info size={s} aria-hidden />,
  upgrade: (s) => <ArrowBigUpDash size={s} aria-hidden />,
  move: (s) => <Move size={s} aria-hidden />,
  rotate: (s) => <RotateCw size={s} aria-hidden />,
  remove: (s) => <Bulldozer size={s} />,
  haul: (s) => <Truck size={s} aria-hidden />,
};

/**
 * v2.0 binaya dokununca açılan işlem menüsü (haritada, binanın yanında).
 * - Ekran dışına taşmaz; üst çubuk, sol dok, sağ kamera düğmeleri ve alt kenar boşlukları korunur.
 * - Binanın üstünü kapatmaz: önce binanın üstüne, sığmazsa altına, o da olmazsa yanına yerleşir.
 * - Konum her karede doğrudan DOM'a yazılır (React yeniden çizimi yok); boş alana dokununca seçim kalkar ve menü kapanır.
 * - Pasif işlem dokunulunca nedeni menünün altında yazar (yalnızca renk değil: simge + metin).
 */
export function ActionMenu() {
  const game = useGame();
  const sel = game.ui.selection;
  const ref = useRef<HTMLDivElement>(null);
  const [why, setWhy] = useState<{ id: ActionId; reason: Msg } | null>(null);
  const [more, setMore] = useState(false);
  const b = sel?.type === 'building' ? game.sim.building(sel.id) : undefined;
  const wide = typeof window !== 'undefined' && window.innerWidth >= 1000;
  const visible = !!b && game.ui.mode === 'select' && !cityInteractionBlocked(game.ui) && (!game.ui.infoOpen || wide);
  const acts = b ? buildingActions(game.sim, b) : [];
  const id = b?.id;
  useEffect(() => { setWhy(null); setMore(false); }, [id]);
  useEffect(() => {
    if (!visible || !id) return;
    let raf = 0;
    const place = () => {
      raf = requestAnimationFrame(place);
      const el = ref.current;
      // UI-2: dar/dikey ekranda kart alt kenara yerleşir (CSS); haritada gezinmez, başparmak bölgesinde kalır
      if (el && window.innerWidth < 700) { el.style.transform = ''; el.style.opacity = '1'; return; }
      const r = game.renderer?.buildingScreenRect(id);
      if (!el || !r) return;
      const vw = window.innerWidth, vh = window.innerHeight;
      const mw = el.offsetWidth, mh = el.offsetHeight;
      // korunan kenarlar: üst çubuk + görev çipi, sol dok, sağ kamera düğmeleri, alt kenar (güvenli alan dahil)
      const top = 112, left = vw < 700 ? 84 : 104, right = vw - (vw < 700 ? 76 : 92), bottom = vh - 12;
      const infoW = game.ui.infoOpen ? Math.min(420, vw * 0.4) : 0;
      const maxX = right - infoW;
      const clampX = (v: number) => Math.max(left, Math.min(maxX - mw, v));
      const clampY = (v: number) => Math.max(top, Math.min(bottom - mh, v));
      // eski yerleşim (binanın üstü → altı → yanı) ilk aday olarak kalır
      let x0 = (r.x0 + r.x1) / 2 - mw / 2;
      let y0 = r.y0 - mh - 10;
      if (y0 < top) y0 = r.y1 + 10;
      if (y0 + mh > bottom) {
        y0 = (r.y0 + r.y1) / 2 - mh / 2;
        x0 = r.x1 + 10 + mw <= maxX ? r.x1 + 10 : r.x0 - 10 - mw;
      }
      // 3.11 engeller: seçili binanın adı/çipi + rehber balonu / öğretici kutusu. Menü ve "neden kapalı" açıklaması bunlara binmez.
      const obs = Array.from(document.querySelectorAll<HTMLElement>('.world-overlay [data-pri]'))
        .filter((n) => Number(n.dataset.pri) >= 1000 && n.style.display !== 'none')
        .concat(Array.from(document.querySelectorAll<HTMLElement>('.coach, .guide-bubble, .guide-coach')))
        .map((n) => n.getBoundingClientRect()).filter((q) => q.width > 0);
      const lab = obs.slice(0, 2).reduce((m, q) => Math.min(m, q.top), r.y0);
      const midY = (r.y0 + r.y1) / 2 - mh / 2, cx = (r.x0 + r.x1) / 2 - mw / 2;
      const cands: [number, number][] = [
        [x0, y0], [cx, lab - mh - 6], [cx, r.y1 + 10], [r.x1 + 10, midY], [r.x0 - 10 - mw, midY], [r.x1 + 10, top], [r.x0 - 10 - mw, top],
        ...obs.flatMap((q): [number, number][] => [[q.left - 10 - mw, q.top - mh - 8], [q.right + 10, q.top - mh - 8], [cx, q.top - mh - 8]]),
      ];
      const free = (px: number, py: number) => !obs.some((q) => px < q.right + 4 && px + mw > q.left - 4 && py < q.bottom + 4 && py + mh > q.top - 4);
      let x = clampX(x0), y = clampY(y0);
      for (const [cxv, cyv] of cands) {
        const px = clampX(cxv), py = clampY(cyv);
        if (free(px, py)) { x = px; y = py; break; }
      }
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      el.style.opacity = '1';
    };
    place();
    return () => cancelAnimationFrame(raf);
  }, [visible, id, game]);
  if (!visible || !b) return null;
  const { primary, secondary } = splitActions(acts);
  const label = (a: (typeof acts)[number]) => t(`actions.${a.id}` as 'actions.info');
  const tap = (a: (typeof acts)[number]) => {
    if (a.reason) { setWhy({ id: a.id, reason: a.reason }); game.sfx('tap'); return; }
    setWhy(null); setMore(false);
    game.runAction(b.id, a.id);
  };
  return (
    <div className="action-menu sel-card" ref={ref} role="toolbar" aria-label={t('actions.title', { name: tm(b.name) })} data-test="action-menu" style={{ opacity: 0 }}>
      <div className="sc-head">
        <div className="sc-title">
          <b className="sc-name" data-test="sel-name">{tm(b.name)}</b>
          <span className="sc-status" data-test="sel-status">{tm(selectionStatus(game.sim, b))}</span>
        </div>
        {secondary.length > 0 && (
          <button className={`sc-icon ${more ? 'is-on' : ''}`} aria-expanded={more} aria-label={t('sel.more')} title={t('sel.more')} data-test="act-more"
            onClick={() => { setMore(!more); setWhy(null); game.sfx('tap'); }}><MoreHorizontal size={20} aria-hidden /></button>
        )}
        <button className="sc-icon" aria-label={t('common.close')} title={t('common.close')} data-test="sel-close" onClick={() => game.select(null)}><X size={20} aria-hidden /></button>
      </div>
      <div className="am-row">
        {primary.map((a) => (
          <button
            key={a.id}
            className={`am-btn am-${a.id} ${a.reason ? 'is-off' : ''} ${a.highlight ? 'is-hot' : ''} ${a.id === 'info' && game.ui.infoOpen ? 'is-on' : ''}`}
            aria-disabled={!!a.reason}
            aria-label={a.reason ? `${label(a)} — ${tm(a.reason)}` : label(a)}
            data-test={`act-${a.id}`}
            onClick={() => tap(a)}
          >
            <span className="am-ico">{ICON[a.id](20)}</span>
            <span className="am-lbl">{label(a)}</span>
            {a.highlight && <span className="am-dot" aria-hidden />}
          </button>
        ))}
      </div>
      {more && (
        <ul className="sc-more" data-test="sel-more">
          {secondary.map((a) => (
            <li key={a.id}>
              <button className={`sc-row am-${a.id} ${a.reason ? 'is-off' : ''}`} aria-disabled={!!a.reason} data-test={`act-${a.id}`} onClick={() => tap(a)}>
                <span className="am-ico">{ICON[a.id](18)}</span>
                <span className="sc-row-txt"><b>{label(a)}</b>{a.reason ? <small>{tm(a.reason)}</small> : a.cost ? <small>{a.id === 'remove' ? t('sel.refund', { m: money(a.cost) }) : money(a.cost)}</small> : null}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {why && <p className="am-why" role="status" data-test="action-why">{t(`actions.${why.id}` as 'actions.info')}: {tm(why.reason)}</p>}
    </div>
  );
}
