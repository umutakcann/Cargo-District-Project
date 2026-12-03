import { useRef, useState } from 'react';
import { DailyMenuButton } from './DailyRoute';
import { Building2, ChevronDown, Copy, Download, FileText, HardDrive, History, Languages, MoreHorizontal, Pencil, Play, Plus, RefreshCw, Settings, ShieldCheck, ShoppingBag, Trash2, Upload, Volume2, VolumeX, X } from './icons';
import { APP_CONFIG } from '../config/app.config';
import { locale, money, t, type Lang } from '../i18n';
import { useGame } from './context';
import { isDesktopApp } from '../platform/platform';
import type { SlotMeta } from '../services/SlotStore';

/** Dil seçici: her dil kendi adıyla (kasıtlı, çevrilmez) */
const LANGS: [Lang, string][] = [['tr', 'Türkçe'], ['en', 'English']];

/** Oyun süresi: "3 sa 12 dk" / "12 dk" */
export function playTime(ms: number) {
  const m = Math.floor((ms || 0) / 60000), h = Math.floor(m / 60);
  return h ? t('time.hm', { h, m: m % 60 }) : t('time.m', { m });
}
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) : '—');

/** 3.11 marka işareti: liman silüeti — kuleler, vinç, konteynerler ve dalga (giriş ekranı referans 5). Tek renk çizgi, CSS rengi. */
function BrandMark() {
  return (
    <svg className="brand-skyline" viewBox="0 0 180 96" aria-hidden fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M14 70 V42 H30 V70 M30 70 V26 H46 V70 M46 70 V36 H60 V70" />
      <path d="M35 34 H41 M35 44 H41 M35 54 H41 M19 50 H25 M19 60 H25 M51 44 H55 M51 54 H55" strokeWidth="3.5" />
      <path d="M80 70 V14 M80 14 L136 20 M80 22 L104 14 M96 17 V32 M96 32 h-6 v8 h12 v-8 z" />
      <path d="M118 70 V48 H160 V70 M132 48 V70 M146 48 V70" strokeWidth="4" />
      <path d="M6 80 H174 M10 89 C24 84 36 94 52 89 C68 84 80 94 96 89 C112 84 124 94 140 89 C152 85 162 92 172 89" />
    </svg>
  );
}

export function MainMenu() {
  const game = useGame();
  const u = game.ui;
  const has = u.slots.length > 0;
  const last = u.slots.find((s) => s.id === u.lastPlayed) ?? u.slots[0];
  const founder = game.appearance().showFounderBadge;
  const citiesOpen = u.overlay === 'cities';
  const muted = (game.settings?.musicVolume ?? 1) === 0 && (game.settings?.sfxVolume ?? 1) === 0;
  return (
    <div className={`main-menu v32 night ${citiesOpen ? 'with-cities' : ''}`}>
      <div className="mm-shade" aria-hidden />
      <nav className="mm-left" aria-label={t('pause.mainMenu')}>
        <div className="mm-brand">
          <BrandMark />
          <h1 lang="en" aria-label={APP_CONFIG.brand.name}><span className="w1">{APP_CONFIG.brand.name.split(' ')[0]}</span> <span className="w2">{APP_CONFIG.brand.name.split(' ').slice(1).join(' ')}</span>{founder && <span className="founder-badge big" title={t('cos.founderBadge')}>★</span>}</h1>
          <p className="mm-tag">{t('menu.tagline')}</p>
        </div>
        <div className="mm-list">
          {has && (
            <button className="mm-btn primary" onClick={() => game.continueGame()} data-test="menu-continue">
              <Play size={22} aria-hidden />
              <span className="btn-stack">{t('menu.continue')}{last && <small>{last.name} · {when(last.savedAt)}</small>}</span>
            </button>
          )}
          <button className={`mm-btn ${u.slotsStatus === 'empty' ? 'primary' : ''}`} onClick={() => game.requestNewGame()} data-test="menu-new"><Building2 size={22} aria-hidden /> {t('menu.new')}</button>
          <DailyMenuButton />
          <button className={`mm-btn ${citiesOpen ? 'selected' : ''}`} aria-pressed={citiesOpen} onClick={() => game.setOverlay(citiesOpen ? 'none' : 'cities')} data-test="menu-cities"><FileText size={22} aria-hidden /> {t('menu.cities')}</button>
          <button className="mm-btn" onClick={() => game.setOverlay('settings')} data-test="menu-settings"><Settings size={22} aria-hidden /> {t('menu.settings')}</button>
        </div>
        {u.slotsStatus === 'unreadable' && (
          <p className="mm-alert" role="alert">{t('slots.unreadable')} <button className="btn small" onClick={() => game.refreshSlots()}><RefreshCw size={14} aria-hidden /> {t('slots.retry')}</button></p>
        )}
        <div className="mm-foot">
          <button className="icon-btn" aria-label={muted ? t('menu.unmute') : t('menu.mute')} onClick={() => game.toggleMuteAll()}>{muted ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>
          <span className="mm-sep" aria-hidden />
          <label className="mm-lang"><Languages size={18} aria-hidden />
            <select value={game.settings?.lang ?? 'tr'} onChange={(e) => game.updateSettings({ lang: e.target.value as Lang })} aria-label="Dil / Language">
              {LANGS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select><ChevronDown size={14} aria-hidden />
          </label>
          {game.commerceEnabled && <button className="icon-btn" aria-label={t('menu.store')} onClick={() => game.setOverlay('store')}><ShoppingBag size={20} /></button>}
          <button className="icon-btn" aria-label={t('menu.privacy')} onClick={() => game.setOverlay('privacy')}><ShieldCheck size={20} /></button>
        </div>
        {isDesktopApp && <p className="hint">{t('menu.desktopEdition')}</p>}
      </nav>
      {citiesOpen && <CitiesPanel />}
    </div>
  );
}

/** Kayıtlı Şehirler: kartlar + işlemler. Ana menüde sağ panel, telefonda tam ekran; oyun içinde de aynı bileşen. */
export function CitiesPanel() {
  const game = useGame();
  const u = game.ui;
  const [sel, setSel] = useState<string | null>(u.active?.id ?? u.lastPlayed ?? u.slots[0]?.id ?? null);
  const [more, setMore] = useState<string | null>(null);
  const [paste, setPaste] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const selected = u.slots.find((s) => s.id === sel) ?? null;
  const close = () => game.setOverlay(u.screen === 'game' ? 'pause' : 'none');
  const readFile = async (f: File | undefined) => {
    if (!f) return;
    try { game.previewImport(await f.text()); } finally { if (file.current) file.current.value = ''; }
  };
  return (
    <section className="cities-panel" role="dialog" aria-modal={u.screen === 'game'} aria-labelledby="cities-title" data-test="cities-panel">
      <header className="cp-head">
        <h2 id="cities-title">{t('slots.title')}</h2>
        <button className="icon-btn" onClick={close} aria-label={t('common.close')}><X size={20} /></button>
      </header>
      <div className="cp-scroll">
        {u.slotsStatus === 'unreadable' && <p className="cp-note bad" role="alert">{t('slots.unreadable')} <button className="btn small" onClick={() => game.refreshSlots()}>{t('slots.retry')}</button></p>}
        {u.slotsStatus !== 'unreadable' && !u.slots.length && <p className="cp-note">{t('slots.empty')}</p>}
        <ul className="slot-list">
          {u.slots.map((s) => (
            <SlotCard key={s.id} s={s} selected={s.id === sel} active={u.screen === 'game' && u.active?.id === s.id} thumb={u.thumbs[s.id]} onSelect={() => setSel(s.id)} moreOpen={more === s.id} onMore={() => setMore(more === s.id ? null : s.id)} />
          ))}
          <li>
            <button className="slot-new" onClick={() => game.requestNewGame()} data-test="slot-new"><Plus size={20} aria-hidden /> {t('slots.newSlot')}</button>
          </li>
        </ul>
        <div className="cp-actions">
          <button className="btn primary big" disabled={!selected || (u.screen === 'game' && u.active?.id === selected.id)} onClick={() => selected && game.continueGame(selected.id)} data-test="slot-load"><Play size={20} aria-hidden /> {t('slots.loadSelected')}</button>
          <div className="btn-row two">
            <button className="btn big" disabled={!selected} onClick={() => selected && game.exportSlot(selected.id)} data-test="slot-export"><Upload size={18} aria-hidden /> {t('slots.export')}</button>
            <button className="btn big" onClick={() => file.current?.click()} data-test="slot-import" title={t('slots.import')}><Download size={18} aria-hidden /> {t('slots.importShort')}</button>
          </div>
          <input ref={file} type="file" accept=".json,.cdsave,application/json,text/plain" hidden onChange={(e) => readFile(e.target.files?.[0])} data-test="slot-import-input" />
          {game.lastExport && (
            <details className="export-text"><summary className="small">{t('slots.exportHelp')}</summary><textarea readOnly value={game.lastExport} rows={3} onFocus={(e) => e.currentTarget.select()} /></details>
          )}
          <details className="paste-import">
            <summary className="small">{t('slots.pasteLabel')}</summary>
            <textarea id="slot-paste" rows={3} value={paste} onChange={(e) => setPaste(e.target.value)} data-test="slot-paste" />
            <button className="btn" disabled={!paste.trim()} onClick={() => game.previewImport(paste)} data-test="slot-paste-check">{t('slots.check')}</button>
          </details>
        </div>
      </div>
      <footer className="cp-foot"><HardDrive size={16} aria-hidden /> {t('slots.deviceOnly')}<span className="small muted"> · {t('slots.persistNote')}</span></footer>
    </section>
  );
}

function SlotCard({ s, selected, active, thumb, onSelect, moreOpen, onMore }: { s: SlotMeta; selected: boolean; active: boolean; thumb?: string; onSelect: () => void; moreOpen: boolean; onMore: () => void }) {
  const game = useGame();
  return (
    <li className={`slot-card ${selected ? 'selected' : ''}`} data-test="slot-card" data-slot={s.id}>
      <button className="slot-main" onClick={onSelect} aria-pressed={selected} onDoubleClick={() => game.continueGame(s.id)}>
        <span className="slot-thumb" aria-hidden>{thumb ? <img src={thumb} alt="" /> : <Building2 size={28} />}</span>
        <span className="slot-text">
          <strong className="slot-name">{s.name}{active && <em className="slot-active"> · {t('slots.active')}</em>}</strong>
          <span className="slot-stats">{t('slots.level', { n: s.level })} · {t('slots.pop', { n: s.population.toLocaleString(locale()) })} · {money(s.cash)}</span>
          <span className="slot-meta">{when(s.savedAt)} · {t('slots.playtime', { t: playTime(s.playMs) })}</span>
        </span>
        <span className={`slot-tag ${s.kind}`}>{s.kind === 'auto' ? t('slots.auto') : t('slots.manual')}</span>
      </button>
      <button className="icon-btn slot-more" aria-label={`${t('slots.more')}: ${s.name}`} aria-expanded={moreOpen} onClick={onMore}><MoreHorizontal size={20} /></button>
      {moreOpen && (
        <div className="slot-menu" role="menu">
          <button role="menuitem" onClick={() => game.openSlotName('rename', s.id, s.name)}><Pencil size={16} aria-hidden /> {t('slots.rename')}</button>
          <button role="menuitem" onClick={() => game.openSlotName('copy', s.id, `${s.name} 2`)}><Copy size={16} aria-hidden /> {t('slots.copy')}</button>
          <button role="menuitem" onClick={() => game.openBackups(s.id)}><History size={16} aria-hidden /> {t('slots.backups')}</button>
          <button role="menuitem" onClick={() => game.exportSlot(s.id)}><Upload size={16} aria-hidden /> {t('slots.export')}</button>
          <button role="menuitem" className="danger" onClick={() => game.askDeleteSlot(s.id)} data-test="slot-delete"><Trash2 size={16} aria-hidden /> {t('slots.delete')}</button>
        </div>
      )}
    </li>
  );
}
