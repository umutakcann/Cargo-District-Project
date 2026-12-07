import { useEffect } from 'react';
import { Download, Moon, Sun, Undo2, Upload, X } from './icons';
import { t, tm } from '../i18n';
import { useGame } from './context';
import { isNative } from '../platform/platform';
import { PHOTO_FRAMES, type PhotoFrame } from '../render/photoFrame';

/** Fotoğraf makinesi simgesi (özgün çizim; simge kütüphanesinde yok). */
export function CameraIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 8h3l1.6-2.2h6.8L17 8h3v11H4z" />
      <circle cx="12" cy="13.2" r="3.4" />
    </svg>
  );
}

/** Saat seçenekleri (oyun saati, 0–24). null = oyunun kendi saati. */
export const PHOTO_HOURS: { id: string; hour: number | null }[] = [
  { id: 'now', hour: null }, { id: 'morning', hour: 7 }, { id: 'noon', hour: 12 }, { id: 'evening', hour: 19.5 }, { id: 'night', hour: 22 },
];
const FRAME_KEY: Record<PhotoFrame, 'photo.frameNone' | 'photo.framePolaroid' | 'photo.framePostcard'> = {
  none: 'photo.frameNone', polaroid: 'photo.framePolaroid', postcard: 'photo.framePostcard',
};

/** SOS-1 (3.36.0) fotoğraf modu: arayüz gizli; üstte çıkış, altta saat + çerçeve + deklanşör. Çekimden sonra önizleme. */
export function PhotoMode() {
  const game = useGame();
  const p = game.ui.photo;
  useEffect(() => {
    if (!p) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); game.back(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [!!p, game]);
  if (!p) return null;
  if (p.shot) return <PhotoPreview />;
  return (
    <div className="photo-mode" data-test="photo-mode">
      <div className="pm-top">
        <span className="pm-hint" role="status">{p.note ? tm(p.note) : t('photo.hint')}</span>
        <button className="icon-btn pm-close" onClick={() => game.endPhoto()} aria-label={t('photo.close')} data-test="photo-close"><X size={22} /></button>
      </div>
      <div className="pm-bar">
        <div className="pm-row" role="radiogroup" aria-label={t('photo.time')}>
          {PHOTO_HOURS.map((h) => (
            <button key={h.id} className={`pm-chip ${p.hour === h.hour ? 'on' : ''}`} role="radio" aria-checked={p.hour === h.hour}
              onClick={() => game.setPhotoHour(h.hour)} data-test={`photo-hour-${h.id}`}>
              {h.hour === null ? null : h.hour >= 19 ? <Moon size={14} aria-hidden /> : <Sun size={14} aria-hidden />}
              {t(`photo.${h.id}` as 'photo.now')}
            </button>
          ))}
        </div>
        <div className="pm-row" role="radiogroup" aria-label={t('photo.frame')}>
          {PHOTO_FRAMES.map((f) => (
            <button key={f} className={`pm-chip ${p.frame === f ? 'on' : ''}`} role="radio" aria-checked={p.frame === f}
              onClick={() => game.setPhotoFrame(f)} data-test={`photo-frame-${f}`}>{t(FRAME_KEY[f])}</button>
          ))}
        </div>
        <button className="pm-shutter" onClick={() => void game.takePhoto()} disabled={p.busy} aria-label={t('photo.shoot')} data-test="photo-shoot">
          <CameraIcon size={28} />
        </button>
      </div>
    </div>
  );
}

function PhotoPreview() {
  const game = useGame();
  const p = game.ui.photo!;
  const shot = p.shot!;
  return (
    <div className="backdrop photo-preview-bg" role="presentation">
      <div className="dialog photo-preview" role="dialog" aria-modal="true" aria-label={t('photo.previewTitle')} data-test="photo-preview">
        <header className="dialog-head">
          <h2>{t('photo.previewTitle')}</h2>
          <button className="icon-btn" onClick={() => game.discardPhoto()} aria-label={t('photo.again')}><X size={20} /></button>
        </header>
        <div className="dialog-body">
          <img src={shot.url} width={shot.w} height={shot.h} alt={tm({ k: 'photo.caption', p: { day: game.sim.state.day } })} data-test="photo-img" />
          <p className="small muted" role="status" data-test="photo-note">{p.note ? tm(p.note) : isNative ? t('photo.holdHint') : `${shot.w}×${shot.h} PNG`}</p>
        </div>
        <footer className="dialog-actions">
          <button className="btn" onClick={() => game.discardPhoto()} data-test="photo-again"><Undo2 size={16} aria-hidden /> {t('photo.again')}</button>
          {!isNative && <button className="btn" onClick={() => game.savePhoto()} data-test="photo-save"><Download size={16} aria-hidden /> {t('photo.save')}</button>}
          <button className="btn primary" onClick={() => void game.sharePhoto()} data-test="photo-share"><Upload size={16} aria-hidden /> {t('photo.share')}</button>
        </footer>
      </div>
    </div>
  );
}
