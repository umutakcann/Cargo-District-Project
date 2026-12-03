import { useRef, useState } from 'react';
import { CircleAlert, CircleCheck, Download, HardDrive, Loader2, Undo2, Upload } from './icons';
import { money, t } from '../i18n';
import { useGame } from './context';
import { Dialog } from './components';

/** Kayıt durumu (oyuncunun anlayacağı dille). Bulut kaydı YOK: kayıt yalnızca bu cihazda tutulur. */
export function SaveStatus({ compact = false }: { compact?: boolean }) {
  const game = useGame();
  const u = game.ui;
  const time = u.lastSaved ? u.lastSaved.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : null;
  if (u.saveError) {
    return (
      <span className="save-status bad" role="status" data-test="save-status">
        <CircleAlert size={14} aria-hidden /> {t('hud.saveFailed')}
        <button className="btn small" onClick={() => game.saveNow()}>{t('common.retry')}</button>
      </span>
    );
  }
  if (u.saving) return <span className="save-status" role="status" data-test="save-status"><Loader2 size={14} className="spin" aria-hidden /> {t('save.saving')}</span>;
  if (compact) return time ? <span className="save-status ok" role="status" data-test="save-status" title={t('save.deviceOnly')}><CircleCheck size={14} aria-hidden /> {time}</span> : null;
  return (
    <span className="save-status ok" role="status" data-test="save-status">
      <HardDrive size={14} aria-hidden /> {time ? t('save.savedDevice', { time }) : t('pause.notSaved')}
    </span>
  );
}

/** Kayıt ve yedek ekranı: durum, dışa aktar, içe aktar (doğrulama + önceki şehrin yedeği), içe aktarmayı geri al. */
export function SavesScreen() {
  const game = useGame();
  const file = useRef<HTMLInputElement>(null);
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState(false);
  const back = () => game.setOverlay(game.ui.screen === 'game' ? 'pause' : 'none');
  const readFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try { game.previewImport(await f.text()); } finally { setBusy(false); if (file.current) file.current.value = ''; }
  };
  return (
    <Dialog title={<><HardDrive size={20} aria-hidden /> {t('save.title')}</>} onClose={back} wide className="saves">
      <p><SaveStatus /></p>
      <ul className="small save-facts">
        <li>{t('save.fact.auto')}</li>
        <li>{t('save.fact.backup')}</li>
        <li>{t('save.fact.noCloud')}</li>
        <li>{t('save.fact.purchases')}</li>
      </ul>
      <h3>{t('save.export')}</h3>
      <p className="small muted">{t('save.exportHint')}</p>
      <button className="btn" disabled={game.ui.screen !== 'game' && !game.ui.saveInfo.exists} onClick={() => game.exportSave()} data-test="save-export"><Download size={16} aria-hidden /> {t('save.exportBtn')}</button>
      {game.lastExport && game.ui.screen === 'game' && (
        <details className="export-text"><summary className="small">{t('save.showText')}</summary><textarea readOnly value={game.lastExport} rows={3} onFocus={(e) => e.currentTarget.select()} /></details>
      )}
      <h3>{t('save.import')}</h3>
      <p className="small muted">{t('save.importHint')}</p>
      <div className="btn-row">
        <button className="btn" onClick={() => file.current?.click()} disabled={busy} data-test="save-import-file"><Upload size={16} aria-hidden /> {t('save.importFile')}</button>
        <input ref={file} type="file" accept=".json,.cdsave,application/json,text/plain" hidden onChange={(e) => readFile(e.target.files?.[0])} data-test="save-import-input" />
      </div>
      <label className="small" htmlFor="import-paste">{t('save.importPaste')}</label>
      <textarea id="import-paste" rows={3} value={paste} onChange={(e) => setPaste(e.target.value)} data-test="save-import-text" />
      <button className="btn" disabled={!paste.trim()} onClick={() => game.previewImport(paste)} data-test="save-import-check">{t('save.importCheck')}</button>
      {game.ui.preImport && (
        <p><button className="btn ghost" onClick={() => game.undoImport()} data-test="save-import-undo"><Undo2 size={16} aria-hidden /> {t('save.importUndo')}</button></p>
      )}
    </Dialog>
  );
}

/** İçe aktarma onayı: dosyanın özeti ve mevcut şehrin yedekleneceği açıkça yazılır. */
export function ImportConfirm() {
  const game = useGame();
  const m = game.ui.modal;
  if (m?.kind !== 'import-confirm') return null;
  const c = m.check;
  return (
    <Dialog title={t('save.importTitle')} onClose={() => game.closeModal()} actions={<>
      <button className="btn" onClick={() => game.closeModal()}>{t('common.cancel')}</button>
      <button className="btn primary" onClick={() => game.confirmImport()} data-test="save-import-confirm">{t('save.importConfirm')}</button>
    </>}>
      <p>{t('save.importSummary', { date: c.savedAt ? new Date(c.savedAt).toLocaleString() : '—', day: c.day, cash: money(c.cash), v: c.version })}</p>
      {c.migratedFrom && <p className="small">{t('save.importMigrated', { v: c.migratedFrom })}</p>}
      <p className="small">{t('save.importBackupNote')}</p>
    </Dialog>
  );
}
