import { useEffect, useRef } from 'react';
import { CircleAlert, CircleCheck, Info, MessageCircle, Paintbrush, Trash2, Undo2, X } from './icons';
import { isEdited, styleOf } from '../sim/cityEdits';
import { t, tm } from '../i18n';
import { useGame } from './context';

/**
 * v2.0 şehir haberleri katmanı: balonlar haritada kaynak binanın üstünde durur (konum her karede doğrudan DOM'a
 * yazılır). Gerçek durum balonları kırık beyaz kart (simge + tür etiketi), atmosfer yorumları kesik çizgili koyu balon.
 * Dokununca ilgili binaya odaklanılır ve bina seçilir. İnşa önizlemesi / pencere açıkken gizlidir (oyun mantığı).
 */
export function NewsLayer() {
  const game = useGame();
  const ref = useRef<HTMLDivElement>(null);
  const blocked = game.newsBlocked();
  const sel = game.ui.selection?.type === 'building' ? game.ui.selection.id : null;
  const list = game.settings?.cityNews === false ? [] : game.news.visible({ blocked, selected: sel });
  useEffect(() => {
    let raf = 0;
    const place = () => {
      raf = requestAnimationFrame(place);
      const root = ref.current, r = game.renderer;
      if (!root || !r) return;
      // balonlar birbirinin üstüne binmez (sonraki yukarı kayar) ve ekran içinde kalır (üst çubuk/yan kenarlar)
      const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
      const W = window.innerWidth;
      // arayüz öğelerinin altına düşen balon gizlenir (görev kartı, ray, kamera düğmeleri, bildirimler, kartlar)
      const ui = Array.from(document.querySelectorAll('.objective, .dock, .cam-ctrl, .toast, .event-card, .coach, .sheet, .follow-badge')).map((e) => e.getBoundingClientRect());
      for (const el of Array.from(root.children) as HTMLElement[]) {
        const b = game.news.bubbles.find((x) => String(x.id) === el.dataset.id);
        if (!b) continue;
        const p = r.screenOf(b.x, b.y, b.z);
        const w = el.offsetWidth, h = el.offsetHeight;
        let x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, p.x)), y = Math.max(h + 64, p.y);
        for (let k = 0; k < 4; k++) {
          const hit = placed.find((q) => x - w / 2 < q.x1 + 4 && x + w / 2 > q.x0 - 4 && y - h < q.y1 + 4 && y > q.y0 - 4);
          if (!hit) break;
          y = hit.y0 - 6;
        }
        const covered = ui.some((q) => q.width > 0 && x - w / 2 < q.right && x + w / 2 > q.left && y - h < q.bottom && y > q.top);
        el.style.visibility = covered ? 'hidden' : '';
        if (!covered) placed.push({ x0: x - w / 2, x1: x + w / 2, y0: y - h, y1: y });
        el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      }
    };
    place();
    return () => cancelAnimationFrame(raf);
  }, [game]);
  return (
    <div className="news-layer" ref={ref} aria-live="polite">
      {list.map((b) => {
        const Icon = b.kind === 'mood' ? MessageCircle : b.tone === 'warn' ? CircleAlert : b.tone === 'done' ? CircleCheck : Info;
        return (
          <button
            key={b.id}
            data-id={b.id}
            data-test={`news-${b.kind}`}
            className={`news-bubble ${b.kind} ${b.tone}`}
            style={{ transform: 'translate(-9999px, -9999px)' }}
            onClick={() => {
              game.news.bubbles = game.news.bubbles.filter((x) => x.id !== b.id);
              game.selectAndFocus({ type: 'building', id: b.src });
            }}
          >
            <Icon size={15} aria-hidden />
            <span>
              <span className="nb-kind">{t(b.kind === 'mood' ? 'news.kindMood' : 'news.kindNeed')}</span>
              {tm(b.text)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Yaya kartı: dokunulan yayanın üstünde kısa atmosfer + mahalle bilgisi; 6 sn sonra ya da boş alana dokununca kapanır. */
export function PedCard() {
  const game = useGame();
  const ref = useRef<HTMLDivElement>(null);
  const c = game.ui.pedCard;
  useEffect(() => {
    if (!c) return;
    let raf = 0;
    const place = () => {
      raf = requestAnimationFrame(place);
      const el = ref.current, r = game.renderer;
      if (!el || !r) return;
      if (performance.now() > c.until) { game.ui.pedCard = null; game.bump(); return; }
      const pos = r.pedInfo(c.slot) ?? { x: c.x, z: c.z };
      const p = r.screenOf(pos.x, 0.5, pos.z);
      const w = el.offsetWidth, h = el.offsetHeight;
      const x = Math.max(w / 2 + 8, Math.min(window.innerWidth - w / 2 - 8, p.x));
      const y = Math.max(h + 60, p.y - 10);
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    };
    place();
    return () => cancelAnimationFrame(raf);
  }, [c, game]);
  if (!c) return null;
  return (
    <div className="ped-card" ref={ref} role="status" data-test="ped-card" style={{ transform: 'translate(-9999px, -9999px)' }}>
      <div className="card-row between">
        <b>{tm(c.title)}</b>
        <button className="icon-btn" style={{ minHeight: 32, minWidth: 32 }} aria-label={t('common.close')} onClick={() => { game.ui.pedCard = null; game.bump(); }}><X size={16} /></button>
      </div>
      {c.lines.map((l, i) => <span key={i}>{tm(l)}</span>)}
      <span className="pc-note">{tm(c.note)}</span>
    </div>
  );
}

/** 3.11 nesne kartı: şehirde dokunulan her şey (ağaç, ev, lamba, bank …) — görünümü değiştir, kaldır, geri getir.
 *  Nesnenin üstünde durur; boş alana dokununca ya da × ile kapanır. Yalnız görüntü değişir. */
export function ObjectCard() {
  const game = useGame();
  const ref = useRef<HTMLDivElement>(null);
  const c = game.ui.objCard;
  const idx = c ? Number(c.key.slice(2)) : -1;
  const d = c ? game.sim.map.decor[idx] : undefined;
  useEffect(() => {
    if (!c || !d) return;
    let raf = 0;
    const place = () => {
      raf = requestAnimationFrame(place);
      const el = ref.current, r = game.renderer;
      if (!el || !r) return;
      const p = r.screenOf(d.x, Math.max(0.3, d.height) + 0.2, d.y);
      const w = el.offsetWidth, h = el.offsetHeight;
      const x = Math.max(w / 2 + 8, Math.min(window.innerWidth - w / 2 - 8, p.x));
      const y = Math.max(h + 60, p.y - 10);
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    };
    place();
    return () => cancelAnimationFrame(raf);
  }, [c, d, game]);
  if (!c || !d) return null;
  const e = game.sim.state.cityEdits;
  const st = styleOf(e, c.key);
  const name = t(`obj.kind.${d.kind}`);
  return (
    <div className="ped-card obj-card" ref={ref} role="dialog" aria-label={name} data-test="obj-card" style={{ transform: 'translate(-9999px, -9999px)' }}>
      <div className="card-row between">
        <b>{c.removed ? t('obj.removed', { name }) : name}</b>
        <button className="icon-btn" style={{ minHeight: 32, minWidth: 32 }} aria-label={t('common.close')} onClick={() => game.closeObject()}><X size={16} /></button>
      </div>
      {!c.removed && <span className="pc-note">{st === 0 ? t('obj.original') : t('obj.styleN', { n: st + 1 })}</span>}
      <div className="obj-actions">
        {!c.removed && <button className="btn small primary" data-test="obj-restyle" onClick={() => game.restyleObject()}><Paintbrush size={15} /> {t('obj.restyle')}</button>}
        {!c.removed && <button className="btn small" data-test="obj-remove" onClick={() => game.removeCityObject()}><Trash2 size={15} /> {t('obj.remove')}</button>}
        {(c.removed || isEdited(e, c.key)) && <button className="btn small" data-test="obj-restore" onClick={() => game.restoreCityObject()}><Undo2 size={15} /> {t('obj.restore')}</button>}
      </div>
    </div>
  );
}
