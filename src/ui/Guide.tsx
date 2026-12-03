import { foundingPhase, foundingRoadExit } from '../sim/founding';
import { deliveryIntroOn, DELIVERY_INTRO_STEPS } from '../sim/deliveryIntro';
import { vehicleArrivalSeconds } from '../sim/fleet';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TUTORIAL_STEPS } from '../game/game';
import { CHAPTER1, currentTask, taskIndex } from '../sim/chapter';
import { t, type TKey } from '../i18n';
import { useGame } from './context';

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

/** Ned (rehber) — kodla çizilmiş karakter (görsel dosyası değil). Hafif titrek çizgi SVG süzgeciyle (el çizimi hissi). */
export function Foreman({ mood = 'talk', speaking = false, size = 150 }: { mood?: 'talk' | 'happy'; speaking?: boolean; size?: number }) {
  const ink = '#3b2a1a';
  return (
    <svg className={`foreman ${speaking ? 'speaking' : ''}`} width={size} height={size * 1.15} viewBox="0 0 160 184" aria-hidden>
      <defs>
        <filter id="wobble" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="2.2" />
        </filter>
      </defs>
      <g filter="url(#wobble)" stroke={ink} strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round">
        {/* gövde: gömlek + turuncu yelek + reflektör şeritler */}
        <path d="M22 184 C24 150 44 132 80 130 C116 132 136 150 138 184 Z" fill="#5d86b5" />
        <path d="M34 184 C36 156 50 140 66 136 L74 184 Z" fill="#f08a2c" />
        <path d="M126 184 C124 156 110 140 94 136 L86 184 Z" fill="#f08a2c" />
        <path d="M38 160 L70 162 M37 172 L72 174 M122 160 L90 162 M123 172 L88 174" stroke="#f6f0d8" strokeWidth="4.5" />
        <path d="M66 136 L80 150 L94 136" fill="none" />
        {/* boyun */}
        <path d="M68 116 L68 132 C74 138 86 138 92 132 L92 116 Z" fill="#e9b48c" />
        {/* kulaklar */}
        <ellipse cx="40" cy="84" rx="8" ry="11" fill="#efbf98" />
        <ellipse cx="120" cy="84" rx="8" ry="11" fill="#efbf98" />
        {/* yüz */}
        <path d="M42 70 C42 46 58 36 80 36 C102 36 118 46 118 70 L118 92 C118 112 102 124 80 124 C58 124 42 112 42 92 Z" fill="#f2c6a0" />
        {/* yanaklar */}
        <circle cx="56" cy="96" r="7" fill="#ee9a8a" stroke="none" opacity="0.7" />
        <circle cx="104" cy="96" r="7" fill="#ee9a8a" stroke="none" opacity="0.7" />
        {/* kaşlar */}
        <path d="M54 70 C60 64 68 64 72 68 M88 68 C92 64 100 64 106 70" fill="none" strokeWidth="4.5" stroke="#6b5a4c" />
        {/* gözler */}
        {mood === 'happy'
          ? <path d="M58 82 C61 77 67 77 70 82 M90 82 C93 77 99 77 102 82" fill="none" strokeWidth="3.6" />
          : <><ellipse cx="64" cy="81" rx="4" ry="5" fill={ink} stroke="none" /><ellipse cx="96" cy="81" rx="4" ry="5" fill={ink} stroke="none" /></>}
        {/* burun */}
        <path d="M80 84 C76 92 77 97 82 97" fill="none" />
        {/* bıyık */}
        <path d="M56 104 C62 96 74 96 80 101 C86 96 98 96 104 104 C98 110 88 108 80 104 C72 108 62 110 56 104 Z" fill="#8a7461" />
        {/* ağız */}
        <path className="mouth-open" d="M72 110 C74 118 86 118 88 110 Z" fill="#8f3b32" />
        <path className="mouth-closed" d="M72 111 C76 115 84 115 88 111" fill="none" />
        {/* baret */}
        <path d="M38 62 C38 30 58 16 80 16 C102 16 122 30 122 62 Z" fill="#f4c430" />
        <path d="M30 62 L130 62 C132 70 128 72 124 72 L36 72 C32 72 28 70 30 62 Z" fill="#e8b11f" />
        <path d="M72 18 L72 60 M88 18 L88 60" fill="none" stroke="#c99512" strokeWidth="3" />
        <rect x="70" y="40" width="20" height="12" rx="2" fill="#2f9e92" />
        {/* pano */}
        <path d="M102 150 L132 146 L136 182 L106 184 Z" fill="#c8945a" />
        <path d="M108 156 L128 153 L131 178 L111 180 Z" fill="#fbf5e8" />
        <path d="M113 162 L126 160 M113 168 L125 166 M114 174 L122 173" fill="none" strokeWidth="2" />
        <rect x="113" y="143" width="12" height="7" rx="2" fill="#9aa3a8" />
      </g>
    </svg>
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
    case 'deliver': return v(quick ? 'intro318.deliver' : 'guide.deliver', '.topbar .speed', false);
    case 'upgrade': {
      if (document.querySelector('[data-test=upgrade-dock]')) return v('guide.upgrade', '[data-test=upgrade-dock]:not([disabled])', true);
      const depot = game.sim.ownedDepots()[0];
      return v('guide.upgradeDepot', undefined, true, () => (depot && game.renderer ? game.renderer.screenOf(depot.x + depot.w / 2, 0.6, depot.y + depot.h / 2) : null));
    }
    case 'goal': return v('guide.goal', '[data-test=dock-company]', true);
    default: return null;
  }
}

function rectOf(v: StepView): Rect | null {
  if (v.selector) {
    const el = document.querySelector<HTMLElement>(v.selector);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }
  if (v.world) {
    const p = v.world();
    if (!p || !Number.isFinite(p.x)) return null;
    return { x: p.x - 34, y: p.y - 34, w: 68, h: 68 };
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
      <div className="guide-stage">
        <Foreman size={190} speaking={!reduced} mood={last ? 'happy' : 'talk'} />
        <div className="guide-bubble big">
          <div className="guide-name">{t('guide.name')} <span>· {t('guide.role')}</span></div>
          <Speech text={t(lines[i])} reduced={reduced} />
          <div className="guide-actions">
            <button className="toy-link" onClick={() => game.guideSkip()} data-test="guide-skip">{t('guide.skip')}</button>
            <span className="guide-dots" aria-hidden>{lines.map((_, k) => <i key={k} className={k <= i ? 'on' : ''} />)}</span>
            <button className="toy-btn primary" onClick={() => game.guideNext()} data-test="guide-next" autoFocus>{t(last ? 'guide.start' : 'guide.next')}</button>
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
  if (!view) return null;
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
        <Foreman size={104} speaking={!reduced} />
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
