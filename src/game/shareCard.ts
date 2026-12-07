import { num, t } from '../i18n';
import type { DailyScore } from './dailyRoute';

/**
 * SOS-1 (3.36.0) "Günün Rotası" paylaşım metni: sonuçları açık etmeyen (spoiler-free) emoji özeti.
 * - Şehrin düzeni, rota ya da teklif ayrıntısı YOK; yalnız tarih, teslimat/başarısız sayısı (emoji), puan ve seri.
 * - URL, kullanıcı adı ya da cihaz bilgisi YOK (kişisel veri sızmaz).
 * - Emoji sırası en çok SHARE_MAX_ICONS; fazlası "+n" ile yazılır (mesaj uygulamalarında tek satır kalsın).
 */
export const SHARE_MAX_ICONS = 10;

export interface DailyShareInput { key: string; result: DailyScore; streak: number; record: boolean }

export function iconRow(icon: string, n: number): string {
  const k = Math.max(0, Math.floor(n));
  if (k === 0) return '';
  const shown = Math.min(k, SHARE_MAX_ICONS);
  return icon.repeat(shown) + (k > shown ? ` +${k - shown}` : '');
}

/** Paylaşılacak metin (geçerli dilde). Satırlar: başlık · teslimat · başarısız (varsa) · puan/seri · etiket. */
export function dailyShareText({ key, result, streak, record }: DailyShareInput): string {
  const lines = [t('share.dailyHead', { date: key })];
  lines.push(result.deliveries > 0 ? iconRow('📦', result.deliveries) : t('share.noDelivery'));
  if (result.failed > 0) lines.push(iconRow('❌', result.failed));
  const tail = [t('share.score', { score: num(result.score) })];
  if (record) tail.push('⭐ ' + t('share.record'));
  if (streak > 0) tail.push('🔥 ' + t('daily.streak', { n: streak }));
  lines.push(tail.join(' · '));
  lines.push('#CargoDistrict');
  return lines.join('\n');
}
