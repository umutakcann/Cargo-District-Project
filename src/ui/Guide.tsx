import { foundingPhase, foundingRoadExit } from '../sim/founding';
import { deliveryIntroOn, DELIVERY_INTRO_STEPS } from '../sim/deliveryIntro';
import { vehicleArrivalSeconds } from '../sim/fleet';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TUTORIAL_STEPS } from '../game/game';
import { CHAPTER1, currentTask, taskIndex } from '../sim/chapter';
import { t, type TKey } from '../i18n';
import { useGame } from './context';
import artieBust from '../assets/narrator/artie-bust.webp';
import artieHalf from '../assets/narrator/artie-half.webp';
import commsCity from '../assets/narrator/comms-city.webp';
import { pendingNews } from '../sim/narratorNews';

/**
 * 3.8 Rehber karakterli öğretici: Ned (depo şefi; 3.11 öncesi adı Necmi Usta).
 *
 * - Yeni şehirde önce kısa tanışma (3 konuşma balonu; oyun bu sırada durur).
 * - Sonra mevcut 8 adımlık öğretici (game.ts TUTORIAL_STEPS; ilerleme kuralları değişmedi) karakterin ağzından anlatılır.
 * - Eylem adımlarında ekran kararır, yalnız dokunulacak öğe açık kalır (çevresinde nabız atan halka + el çizimi ok).
 *   Hedef bulunamazsa ekran kilitlenmez (yalnız balon görünür) → öğretici hiçbir durumda oyunu kilitlemez.
 * - Kaydırma/bekleme adımlarında (harita gezme, teslimatı bekleme) ekran kararmaz.
 * - "Öğreticiyi geç" her an görünür. Hareketi azalt açıksa yazı animasyonu ve nabız yok.
 */

/**
 * 3.31 · Anlatıcı: Artie Sterling (lojistik koordinatörü). Önceki kodla çizilmiş Ned'in yerini alır.
 * Görseller küçük WebP (büst 192 px ≈ 8 KB, bel üstü 336 px ≈ 17 KB, arka plan ≈ 2 KB); tek dosya HTML'e gömülür.
 * Konuşurken ağız animasyonu yok (fotoğraf gerçekçi görsel): telsiz sinyali yanıp söner.
 */
export function Narrator({ speaking = false, size = 64 }: { speaking?: boolean; size?: number }) {
  return (
    <div className={`narrator ${speaking ? 'speaking' : ''}`} style={{ width: size, height: size }} aria-hidden>
      <img src={artieBust} alt="" width={size} height={size} decoding="async" draggable={false} />
      <i className="narrator-signal" />
    </div>
  );
}

/** Karakter balonu: daktilo gibi yazılır (hareketi azaltta hemen tam metin). */
function Speech({ text, reduced }: { text: string; reduced: boolean }) {
  const [n, setN] = useState(reduced ? text.length : 0);
  useEffect(() => {
    if (reduced) { setN(text.length); return; }
    setN(0);
    let i = 0;
    const id = window.setInterval(() => { i += 2; setN(Math.min(text.length, i)); if (i >= text.length) window.clearInterval(id); }, 22);
    return () => window.clearInterval(id);
  }, [text, reduced]);
  return <p className="guide-text" aria-live="polite">{text.slice(0, n)}<span className="guide-rest" aria-hidden>{text.slice(n)}</span></p>;
}

type Rect = { x: number; y: number; w: number; h: number };
interface StepView { top?: boolean; text: string; selector?: string; world?: () => { x: number; y: number } | null; block: boolean; count?: string }

/** Rehber açık mı: Bölüm 1 sürerken (oyuncu kapatmadıysa) veya eski sözleşme öğreticisi yeniden başlatıldıysa. */
export function guideOn(game: ReturnType<typeof useGame>) {
  const s = game.sim.state;
  if (foundingPhase(game.sim) && !s.chapter.flags.includes('guideOff')) return 'founding' as const;
  if (s.tutorial.active && !s.tutorial.completed) return 'tutorial' as const;
  if (!s.chapter.completed && !s.chapter.flags.includes('guideOff') && currentTask(game.sim)?.chapter === 'ch1') return 'chapter' as const;
  return null;
}

function foundingView(game: ReturnType<typeof useGame>): StepView {
  const phase = foundingPhase(game.sim);
  const tool = game.ui.tool;
  const building = phase === 'depot';
  const using = building ? tool?.kind === 'place' : tool?.kind === 'road';
  const exit = foundingRoadExit(game.sim);
  return { text: t(building ? 'found319.depot' : 'found319.roads'), block: false,
    count: t('tut.step', { n: building ? 1 : 2, total: 2 }), top: using,
    selector: using ? (building ? '[data-test=confirm-place]' : '[data-test=confirm-road]') : '[data-test=founding-focus]',
    world: !building && !using && exit ? () => game.renderer?.screenOf(exit.x + .5, .2, exit.y + .5) ?? null : undefined };
}

/** Bölüm 1 görevi → Ned’in sözü ve hedef. "Göster" aşamasında ekran kararır (yalnız Göster açık);
 *  araç/yerleştirme aşamasında harita kullanılacağı için kararmaz, onay düğmesi halkayla gösterilir. */
function chapterView(game: ReturnType<typeof useGame>): StepView | null {
  const task = currentTask(game.sim);
  if (!task || task.chapter !== 'ch1') return null;
  const u = game.ui;
  const count = t('ch1.short', { n: taskIndex(task) + 1, total: CHAPTER1.length });
  const tool = u.tool as { kind?: string; a?: unknown; b?: unknown } | null;
  const goBtn = document.querySelector('[data-test=chapter-go]');
  const doing = (selector?: string): StepView => ({ text: t(`guide.ch1.${task.id}.do` as TKey), selector, block: false, count, top: true });
  // araç açıkken: işin içindeyiz → yönlendirme, kararma yok
  if (u.mode === 'build' || tool) {
    if (tool?.kind === 'road') return doing(tool.a && tool.b ? '[data-test=confirm-road]' : undefined);
    if (tool?.kind === 'place') return doing('[data-test=confirm-place]');
    if (tool?.kind === 'line') return doing('[data-test=confirm-line]');
    return doing();
  }
  if (u.selection) {
    if (document.querySelector('[data-test=act-haul]:not([disabled])') && (task.id === 'haul' || task.id === 'bridgeSupply')) return { text: t(`guide.ch1.${task.id}.do` as TKey), selector: '[data-test=act-haul]', block: true, count };
    return { text: t(`guide.ch1.${task.id}.do` as TKey), block: false, count };
  }
  if (task.id === 'houseDone' || task.id === 'bridgeDone') return { text: t(`guide.ch1.${task.id}.go` as TKey), selector: '.topbar .speed', block: false, count };
  if (goBtn && u.panel === 'none') return { text: t(`guide.ch1.${task.id}.go` as TKey), selector: '[data-test=chapter-go]', block: true, count };
  return { text: t(`guide.ch1.${task.id}.go` as TKey), block: false, count };
}

/** Eski 8 adımlı sözleşme öğreticisi (duraklatma menüsünden yeniden başlatılınca). */
function tutorialView(game: ReturnType<typeof useGame>): StepView | null {
  const tu = game.sim.state.tutorial;
  const quick = deliveryIntroOn(game.sim.state);
  const steps = quick ? DELIVERY_INTRO_STEPS : TUTORIAL_STEPS;
  const step = steps[tu.step];
  const u = game.ui;
  const count = t('tut.step', { n: tu.step + 1, total: steps.length });
  const v = (key: TKey, selector: string | undefined, block: boolean, world?: StepView['world']): StepView => ({ text: t(key), selector, block, world, count });
  switch (step) {
    case 'pan': return v('guide.pan', undefined, false);
    case 'openContracts': return v('guide.openContracts', '[data-test=dock-contracts]', true);
    case 'accept':
      if (u.panel !== 'contracts') return v('guide.openContracts', '[data-test=dock-contracts]', true);
      if (!document.querySelector('[data-test=tab-open][aria-selected=true]')) return v('intro318.acceptTab', '[data-test=tab-open]', true);
      return v('guide.accept', '[data-test=contract-accept]:not([disabled])', true);
    case 'assign': {
      const seconds = Math.min(...game.sim.state.vehicles.map(v => vehicleArrivalSeconds(game.sim, v)));
      if (Number.isFinite(seconds) && seconds > 0) return { text: t('intro318.arriving', { s: seconds }), block: false, count };
      if (u.panel !== 'contracts') return v('guide.openContracts', '[data-test=dock-contracts]', true);
      const onActive = !!document.querySelector('[data-test=tab-active][aria-selected=true]');
      return onActive ? v('guide.assign', '[data-test=assign-btn]:not([disabled])', true) : v('guide.assignTab', '[data-test=tab-active]', true);
    }
    case 'follow':
      if (u.panel === 'contracts' && document.querySelector('[data-test=follow-btn]')) return v('guide.follow', '[data-test=follow-btn]', true);
      return v('guide.followMap', undefined, false);
    // 3.35.1: hız düğmesi yalnız oyun duraklatılmışken ve metin bunu söylerken gösterilir (önceden minibüsü anlatan
    // metinle birlikte işlevsiz bir ok hız düğmesini gösteriyordu — telefonda gözlendi)
    case 'deliver': return u.paused ? v('guide.resumePaused', '.topbar .speed', false) : v(quick ? 'intro318.deliver' : 'guide.deliver', undefined, false);
    case 'upgrade': {
      if (document.querySelector('[data-test=upgrade-dock]')) return v('guide.upgrade', '[data-test=upgrade-dock]:not([disabled])', true);
      const depot = game.sim.ownedDepots()[0];
      return v('guide.upgradeDepot', undefined, true, () => (depot && game.renderer ? game.renderer.screenOf(depot.x + depot.w / 2, 0.6, depot.y + depot.h / 2) : null));
    }
    case 'goal': return v('guide.goal', '[data-test=dock-company]', true);
    default: return null;
  }
}

/**
 * 3.35.1: hedef gerçekten görünüyor mu? Merkezi ekran dışındaysa ya da oyunun başka bir öğesinin (seçim kartı, panel,
 * üst çubuk) altında kalıyorsa halka ve ok çizilmez — önceden ok balonun arkasındaki görünmez bir noktayı gösteriyordu (telefonda gözlendi).
 * Dünya hedefi için noktadaki öğe harita tuvali olmalı; düğme hedefi için düğmenin kendisi (ya da içi).
 */
function targetVisible(r: Rect, el: HTMLElement | null) {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  if (cx < 8 || cy < 8 || cx > window.innerWidth - 8 || cy > window.innerHeight - 8) return false;
  if (typeof document.elementsFromPoint !== 'function') return true;
  // rehberin kendi katmanı (balon, karartma, halka) sayılmaz: balon hedefe göre yerleşir, kendisi hedefi "gizlemiş" sayılmaz
  const hit = document.elementsFromPoint(cx, cy).find((e) => !e.closest('.guide'));
  if (!hit) return true;
  // harita üstü etiketler (bina adı çipi vb.) hedefi gizlemez
  return el ? el === hit || el.contains(hit) || hit.contains(el) : hit.tagName === 'CANVAS' || !!hit.closest('.world-overlay');
}

function rectOf(v: StepView): Rect | null {
  if (v.selector) {
    const el = document.querySelector<HTMLElement>(v.selector);
    if (!el) return null;
    // 3.35.1: balonun kendi düğmesine (ör. "İlk yolu çiz") halka/ok çizilmez: haritadan balona dönen ok bir şey göstermiyordu
    if (el.closest('.guide-coach')) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    const rr = { x: r.left, y: r.top, w: r.width, h: r.height };
    return targetVisible(rr, el) ? rr : null;
  }
  if (v.world) {
    const p = v.world();
    if (!p || !Number.isFinite(p.x)) return null;
    const rr = { x: p.x - 34, y: p.y - 34, w: 68, h: 68 };
    return targetVisible(rr, null) ? rr : null;
  }
  return null;
}

/** Tanışma: oyun açılınca üç balon, sonra öğretici adımları. */
function GuideIntro() {
  const game = useGame();
  const i = game.ui.guideIntro ?? 0;
  const lines: TKey[] = game.sim.state.layout === 6 && foundingPhase(game.sim) === 'depot' ? ['found319.hello', 'found319.tour', 'found319.start'] : deliveryIntroOn(game.sim.state) ? ['intro318.hello', 'intro318.business', 'intro318.start'] : ['guide.intro1', 'guide.intro2', 'guide.intro3'];
  const reduced = !!game.settings?.reducedMotion;
  const last = i >= lines.length - 1;
  return (
    <div className="guide guide-intro" role="dialog" aria-modal aria-label={t('guide.aria')} data-test="guide-intro">
      <div className="guide-dim full" />
      <div className={`comms-card ${reduced ? '' : 'speaking'}`}>
        <div className="comms-head">{t('guide.comms')}</div>
        <div className="comms-body">
          <div className="comms-portrait" style={{ backgroundImage: `url(${commsCity})` }}>
            <img src={artieHalf} alt="" decoding="async" draggable={false} />
          </div>
          <div className="comms-talk">
            <div className="comms-id"><Narrator size={44} speaking={!reduced} /><div><strong>{t('guide.name')}</strong><small>{t('guide.role')}</small></div></div>
            <Speech text={t(lines[i])} reduced={reduced} />
            <div className="guide-actions">
              <button className="toy-link" onClick={() => game.guideSkip()} data-test="guide-skip">{t('guide.skip')}</button>
              <span className="guide-dots" aria-hidden>{lines.map((_, k) => <i key={k} className={k <= i ? 'on' : ''} />)}</span>
              <button className="toy-btn primary" onClick={() => game.guideNext()} data-test="guide-next" autoFocus>{t(last ? 'guide.start' : 'guide.next')}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GuideCoach() {
  const game = useGame();
  const [rect, setRect] = useState<Rect | null>(null);
  const [nudge, setNudge] = useState(0);
  const viewRef = useRef<StepView | null>(null);
  const mode = guideOn(game);
  const news = pendingNews(game.sim);
  const active = !!mode;
  const drawingRoad = game.ui.tool?.kind === 'road';
  const hidden = drawingRoad || !active || !!game.ui.modal || game.ui.overlay !== 'none' || game.sim.state.buildTutorial.active || game.ui.cards.length > 0 || !!game.ui.operations;
  const view = !hidden && game.ui.guideIntro == null ? (mode === 'founding' ? foundingView(game) : mode === 'tutorial' ? tutorialView(game) : chapterView(game)) : null;
  viewRef.current = view;

  // hedefin ekran konumu her karede izlenir (panel kayması, kamera hareketi); yalnız değişince yeniden çizilir
  useLayoutEffect(() => {
    if (!view) { setRect(null); return; }
    let raf = 0, last = '';
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const v = viewRef.current; if (!v) return;
      const r = rectOf(v);
      const sig = r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)},${Math.round(r.h)}` : '-';
      if (sig !== last) { last = sig; setRect(r); }
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [view?.text, view?.selector, !!view]);

  // hedef panel içinde görünmüyorsa görünür alana kaydır
  useEffect(() => {
    if (!view?.selector) return;
    const el = document.querySelector<HTMLElement>(view.selector);
    el?.scrollIntoView?.({ block: 'nearest', behavior: game.settings?.reducedMotion ? 'auto' : 'smooth' });
  }, [view?.text, view?.selector]);

  if (!drawingRoad && active && game.ui.guideIntro != null && !game.ui.modal && game.ui.cards.length === 0) return <GuideIntro />;
  // 3.31: yeni öğe haberi (kuruluş/öğretici dışında; panel, kart, işlem ekranı veya yol çizimi açıkken beklemede)
  if (news && mode !== 'founding' && mode !== 'tutorial' && !drawingRoad && !game.ui.modal && game.ui.overlay === 'none' && game.ui.cards.length === 0 && !game.ui.operations && game.ui.panel === 'none' && !game.sim.state.buildTutorial.active) return <NewsCard id={news.id} text={t(news.text as TKey)} action={news.action} />;
  if (!view) return null;
  // 3.33: tarla aracında bölüm görevinin yol/inşa talimatı tarla kartını örtmesin (görev kartı üstte görünmeye devam eder)
  if (game.ui.tool?.kind === 'field') return null;
  const reduced = !!game.settings?.reducedMotion;
  const W = window.innerWidth, H = window.innerHeight;
  const pad = 6;
  const hole = rect ? { x: rect.x - pad, y: rect.y - pad, w: rect.w + pad * 2, h: rect.h + pad * 2 } : null;
  const blocking = view.block && !!hole;
  // karakter hedefin karşı tarafında durur
  let leftSide = hole ? hole.x + hole.w / 2 > W * 0.5 : false;
  // 3.24: balon hedefin üstüne binmez (önceden sağdaki balonun "Öğreticiyi geç" bağlantısı "Ata" düğmesini örtüyordu).
  // Hedefin iki yanındaki boşluk ölçülür; balon daha geniş tarafa ve o boşluğa sığacak genişlikte yerleşir.
  let coachMax: number | undefined;
  let forceTop = false;
  if (hole && !view.top && mode !== 'founding') {
    const rail = 84, rightGap = W - (hole.x + hole.w) - 66 - 12, leftGap = hole.x - rail - 12;
    leftSide = leftGap > rightGap;
    coachMax = Math.max(leftGap, rightGap);
    if (coachMax < 250) { forceTop = hole.y > H * 0.45; coachMax = undefined; }
  }
  // 3.25: hedefsiz balon açık bir panelin (ör. Sözleşmeler) üstüne binmez; panelin sağındaki boşluğa daralır.
  const sheet = !hole && mode !== 'founding' && game.ui.panel !== 'none' ? document.querySelector('.sheet')?.getBoundingClientRect() : null;
  if (sheet && sheet.right < W * 0.75) { leftSide = false; coachMax = Math.max(200, W - sheet.right - 66 - 12); }
  // 3.26: hedefsiz balon inşa/arazi kartıyla aynı yarıda durmaz (kart üstteyse balon alta, alttaysa üste).
  const bar = !hole && mode !== 'founding' ? document.querySelector('.build-bar')?.getBoundingClientRect() : null;
  let barSide: 'top' | 'bottom' | null = null;
  if (bar && bar.height > 0) barSide = bar.top + bar.height / 2 < H / 2 ? 'bottom' : 'top';
  // kart ekranın yarısından uzunsa iki yarı da dolu: balon gizlenir, yalnız ustabaşı köşede kalır (kart kapanınca döner)
  const tucked = !!bar && bar.height > H * 0.55 && !blocking;
  const blocked = () => setNudge((n) => n + 1);
  return (
    <div className={`guide ${mode === 'founding' ? 'corner' : barSide ? (barSide === 'top' ? 'top on-right' : 'on-right') : view.top || forceTop ? 'top on-right' : leftSide ? 'on-left' : 'on-right'} ${reduced ? 'still' : ''} ${blocking ? 'blocking' : ''} ${tucked ? 'tucked' : ''}`} aria-label={t('guide.aria')} data-test="guide">
      {blocking && hole && (
        <>
          <div className="guide-dim" style={{ left: 0, top: 0, width: W, height: Math.max(0, hole.y) }} onPointerDown={blocked} />
          <div className="guide-dim" style={{ left: 0, top: hole.y + hole.h, width: W, height: Math.max(0, H - hole.y - hole.h) }} onPointerDown={blocked} />
          <div className="guide-dim" style={{ left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.h }} onPointerDown={blocked} />
          <div className="guide-dim" style={{ left: hole.x + hole.w, top: hole.y, width: Math.max(0, W - hole.x - hole.w), height: hole.h }} onPointerDown={blocked} />
        </>
      )}
      {hole && <div className="guide-ring" style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h }} aria-hidden />}
      {hole && <GuideArrow hole={hole} leftSide={leftSide} />}
      <div className={`guide-coach ${nudge ? 'nudge' : ''}`} key={nudge} style={coachMax ? { maxWidth: coachMax } : undefined}>
        <Narrator size={60} speaking={!reduced} />
        <div className="guide-bubble">
          <div className="guide-name">{t('guide.name')} {view.count && <span>· {view.count}</span>}</div>
          <Speech text={nudge && blocking ? t('guide.blocked') : view.text} reduced={reduced} />
          <div className="guide-actions">
            <button className="toy-link" onClick={() => game.guideSkip()} data-test="guide-skip">{t('guide.skip')}</button>
            {mode === 'founding' && <button className="toy-btn primary" data-test="founding-focus" onClick={() => game.focusFounding()}>{t(foundingPhase(game.sim) === 'depot' ? 'found319.place' : 'found319.draw')}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 3.31 · Artie'nin kısa haberi: köşede, oyunu durdurmaz; "Göster" ilgili işlem ekranını açar. */
function NewsCard({ id, text, action }: { id: string; text: string; action: import('../sim/narratorNews').NewsAction }) {
  const game = useGame();
  const reduced = !!game.settings?.reducedMotion;
  return (
    <div className={`guide corner news ${reduced ? 'still' : ''}`} aria-label={t('guide.aria')} data-test="narrator-news">
      <div className="guide-coach">
        <Narrator size={60} speaking={!reduced} />
        <div className="guide-bubble">
          <div className="guide-name">{t('guide.name')} <span>· {t('news.kicker')}</span></div>
          <Speech text={text} reduced={reduced} />
          <div className="guide-actions">
            <button className="toy-link" data-test="news-close" onClick={() => game.newsDone(id)}>{t('news.ok')}</button>
            {action && <button className="toy-btn primary" data-test="news-go" onClick={() => game.newsDone(id, action)}>{t('news.show')}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** El çizimi kavisli ok: karakter tarafından hedefe. */
function GuideArrow({ hole, leftSide }: { hole: Rect; leftSide: boolean }) {
  const cx = hole.x + hole.w / 2, cy = hole.y + hole.h / 2;
  // okun ucu hedefin kenarına, başlangıcı 90 px dışarıda (ekranın ortasına doğru)
  const dirX = cx > window.innerWidth / 2 ? -1 : 1;
  const dirY = cy > window.innerHeight / 2 ? -1 : 1;
  const tipX = cx + dirX * (hole.w / 2 + 4), tipY = cy + dirY * Math.min(hole.h / 2, 18);
  const sx = tipX + dirX * 86, sy = tipY + dirY * 54;
  const mx = (sx + tipX) / 2 + dirY * 22 * (leftSide ? 1 : -1), my = (sy + tipY) / 2 - dirX * 10;
  const ang = Math.atan2(tipY - my, tipX - mx);
  const a1 = ang + Math.PI - 0.5, a2 = ang + Math.PI + 0.5;
  return (
    <svg className="guide-arrow" aria-hidden>
      <path d={`M${sx} ${sy} Q${mx} ${my} ${tipX} ${tipY}`} />
      <path d={`M${tipX + Math.cos(a1) * 14} ${tipY + Math.sin(a1) * 14} L${tipX} ${tipY} L${tipX + Math.cos(a2) * 14} ${tipY + Math.sin(a2) * 14}`} />
    </svg>
  );
}
