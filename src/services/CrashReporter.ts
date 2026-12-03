/**
 * v1.9 Uzak hata raporlama (isteğe bağlı). Sentry uyumlu "envelope" uç noktasına doğrudan HTTPS ile gönderir;
 * ek SDK veya native bağımlılık gerektirmez.
 *
 * ETKİN OLMA KOŞULLARI (hepsi gerekli):
 *  1. Derlemede VITE_CRASH_DSN tanımlı (DSN gizli anahtar değildir; istemcide bulunması tasarım gereğidir).
 *  2. Oyuncu Ayarlar → Gizlilik'te "tanılama ve kullanım verisi" iznini verdi (analyticsConsent = granted).
 * Aksi halde hiçbir şey cihaz dışına çıkmaz; hatalar yalnızca cihazdaki yerel hata kaydında tutulur.
 *
 * GÖNDERİLEN ALANLAR (docs/TELEMETRY.md ile birebir): hata türü ve mesajı (300 karakter), yığın izi (en çok 12 satır,
 * dosya yolları ve sorgu dizgileri temizlenir), uygulama sürümü, derleme profili, platform (web/android/ios/desktop),
 * dil, oyun ekranı (menu/game), oturum kimliği (açılışta rastgele; saklanmaz), zaman.
 * GÖNDERİLMEYENLER: kayıt dosyası, şirket adı, satın alma/ödeme bilgisi, reklam kimliği, cihaz kimliği, konum, e-posta.
 * Not: Her HTTPS isteğinde olduğu gibi sunucu IP adresini görebilir; sağlayıcı ayarında IP saklama kapatılmalıdır.
 */
export interface CrashContext { version: string; profile: string; platform: string; lang: string }

export interface CrashEvent { type: string; message: string; stack: string[]; screen: string; at: string }

export function parseDsn(dsn: string | null | undefined) {
  if (!dsn) return null;
  const m = dsn.match(/^https:\/\/([a-f0-9]+)@([^/]+)\/(\d+)$/i);
  return m ? { key: m[1], host: m[2], project: m[3] } : null;
}

/** Yığın izinden kişisel/gereksiz bilgi temizlenir: yalnızca dosya adı:satır:sütun ve işlev adı kalır. */
export function scrubStack(stack: string | undefined): string[] {
  if (!stack) return [];
  return stack.split('\n').slice(0, 13).map((l) => l.replace(/\(?(?:https?|file|capacitor):\/\/[^)\s]*\/([^/)\s?#]+)(?:\?[^)\s:]*)?(:\d+:\d+)?\)?/g, '$1$2').replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/g, '<email>').trim()).filter(Boolean).slice(0, 12);
}

export function toEvent(e: unknown, screen: string): CrashEvent {
  const err = e instanceof Error ? e : null;
  const message = (err ? err.message : String(e)).replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/g, '<email>').slice(0, 300);
  return { type: err?.name ?? 'Error', message, stack: scrubStack(err?.stack), screen, at: new Date().toISOString() };
}

export class CrashReporter {
  readonly dsn: ReturnType<typeof parseDsn>;
  readonly session = Math.random().toString(16).slice(2, 14);
  consent: 'unset' | 'granted' | 'denied' = 'unset';
  sent = 0;
  private recent = new Map<string, number>();
  constructor(dsn: string | null | undefined, private ctx: CrashContext, private fetcher: typeof fetch | null = typeof fetch === 'function' ? fetch.bind(globalThis) : null) {
    this.dsn = parseDsn(dsn);
  }
  /** Uzak raporlama gerçekten etkin mi (DSN + izin) */
  get active() { return !!this.dsn && this.consent === 'granted' && !!this.fetcher; }
  /** Teslim raporu / ayarlar için durum */
  get status(): 'no_dsn' | 'no_consent' | 'active' { return !this.dsn ? 'no_dsn' : this.consent !== 'granted' ? 'no_consent' : 'active'; }

  /** Rapor: aynı hata 60 sn içinde tekrar gönderilmez; oturum başına en çok 20. Başarısızlık oyunu etkilemez. */
  report(e: unknown, screen: string): CrashEvent | null {
    const ev = toEvent(e, screen);
    if (!this.active || this.sent >= 20) return null;
    const key = `${ev.type}|${ev.message}`;
    const now = Date.now();
    if ((this.recent.get(key) ?? 0) > now - 60_000) return null;
    this.recent.set(key, now);
    this.sent++;
    const id = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    const payload = {
      event_id: id, timestamp: ev.at, platform: 'javascript', level: 'error',
      release: `cargo-district@${this.ctx.version}`, environment: this.ctx.profile,
      tags: { platform: this.ctx.platform, lang: this.ctx.lang, screen: ev.screen, session: this.session },
      exception: { values: [{ type: ev.type, value: ev.message, stacktrace: { frames: ev.stack.slice().reverse().map((f) => ({ function: f })) } }] },
    };
    const body = `${JSON.stringify({ event_id: id, sent_at: ev.at })}\n${JSON.stringify({ type: 'event' })}\n${JSON.stringify(payload)}`;
    const d = this.dsn!;
    void this.fetcher!(`https://${d.host}/api/${d.project}/envelope/?sentry_key=${d.key}&sentry_version=7`, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/x-sentry-envelope' } }).catch(() => undefined);
    return ev;
  }
}
