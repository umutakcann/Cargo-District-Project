import { useEffect, useRef, type ReactNode } from 'react';
import { X } from './icons';
import { t, tm, type TKey } from '../i18n';
import type { Msg } from '../sim/types';
import { useGame } from './context';

/** Mesajı (sim'den gelen) metne çevirir. */
export function M({ m }: { m: Msg }) {
  return <>{tm(m)}</>;
}

export function Bar({ value, max, reserved = 0, color, label }: { value: number; max: number; reserved?: number; color?: string; label?: string }) {
  const p = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const r = Math.min(p, (reserved / Math.max(1, max)) * 100);
  return (
    <span className="bar" role="progressbar" aria-valuenow={Math.floor(value)} aria-valuemax={max} aria-label={label}>
      <span className="bar-fill" style={{ width: `${p}%`, background: color }} />
      {r > 0 && <span className="bar-reserved" style={{ width: `${r}%` }} />}
    </span>
  );
}

/** Sol kenardan açılan kaydırılabilir panel. */
export function Sheet({ title, onClose, children, side = 'left', tabs, className = '' }: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  side?: 'left' | 'right';
  tabs?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`sheet sheet-${side} ${className}`} aria-label={typeof title === 'string' ? title : undefined}>
      <header className="sheet-head">
        <h2>{title}</h2>
        <button className="icon-btn" onClick={onClose} aria-label={t('common.close')}><X size={20} /></button>
      </header>
      {tabs}
      <div className="sheet-scroll">{children}</div>
    </section>
  );
}

/** Ortada açılan pencere. İçerik taşarsa pencere içinde kayar. */
export function Dialog({ title, children, actions, onClose, wide = false, className = '' }: {
  title: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  onClose?: () => void;
  wide?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('button, [href], input, select')?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="backdrop" role="presentation">
      <div className={`dialog ${wide ? 'wide' : ''} ${className}`} role="dialog" aria-modal="true" ref={ref}>
        <header className="dialog-head">
          <h2>{title}</h2>
          {onClose && <button className="icon-btn" onClick={onClose} aria-label={t('common.close')}><X size={20} /></button>}
        </header>
        <div className="dialog-body">{children}</div>
        {actions && <footer className="dialog-actions">{actions}</footer>}
      </div>
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; count?: number }[] }) {
  return (
    <div className="tabs" role="tablist">
      {items.map((it) => (
        <button key={it.id} role="tab" data-test={`tab-${it.id}`} aria-selected={value === it.id} className={`tab ${value === it.id ? 'active' : ''}`} onClick={() => onChange(it.id)}>
          {it.label}
          {it.count !== undefined && <span className="tab-count">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Pasif düğmenin nedenini de gösteren düğme. */
export function ActionButton({ label, onClick, disabledReason, variant = '', small = false, icon, dataTest }: {
  dataTest?: string;
  label: ReactNode;
  onClick: () => void;
  disabledReason?: Msg | null;
  variant?: '' | 'primary' | 'danger' | 'ghost';
  small?: boolean;
  icon?: ReactNode;
}) {
  const game = useGame();
  return (
    <div className="action">
      <button
        className={`btn ${variant} ${small ? 'small' : ''}`}
        data-test={dataTest}
        disabled={!!disabledReason}
        onClick={() => {
          game.sfx('tap');
          onClick();
        }}
      >
        {icon}
        {label}
      </button>
      {disabledReason && <p className="reason">{tm(disabledReason)}</p>}
    </div>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="toggle-row">
      <span>
        <span className="toggle-label">{label}</span>
        {hint && <span className="hint">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch" aria-hidden />
    </label>
  );
}

export function Segmented<T extends string | number>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg-row" role="radiogroup" aria-label={label}>
      <span className="seg-label">{label}</span>
      <div className="segmented">
        {options.map((o) => (
          <button key={String(o.value)} role="radio" aria-checked={value === o.value} className={value === o.value ? 'active' : ''} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="slider-row">
      <span className="seg-label">{label}</span>
      <input type="range" min={0} max={100} step={5} value={Math.round(value * 100)} onChange={(e) => onChange(Number(e.target.value) / 100)} />
      <span className="slider-val">{Math.round(value * 100)}</span>
    </label>
  );
}

export const T = ({ k, p }: { k: TKey; p?: Parameters<typeof t>[1] }) => <>{t(k, p)}</>;
