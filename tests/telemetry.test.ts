import { describe, expect, it, vi } from 'vitest';
import { CrashReporter, parseDsn, scrubStack } from '../src/services/CrashReporter';
import { HttpAnalyticsSink, REMOTE_EVENTS } from '../src/services/HttpAnalyticsSink';
import { AnalyticsService } from '../src/services/AnalyticsService';

const ctx = { version: '1.9.0', profile: 'test', platform: 'android', lang: 'tr' };
const DSN = 'https://abc123@o1.ingest.example.invalid/42';

describe('hata raporlama', () => {
  it('DSN yoksa veya izin yoksa hiçbir şey gönderilmez; durum açıkça raporlanır', () => {
    const f = vi.fn(() => Promise.resolve(new Response()));
    const a = new CrashReporter(undefined, ctx, f as unknown as typeof fetch);
    a.consent = 'granted';
    expect(a.status).toBe('no_dsn');
    expect(a.report(new Error('x'), 'game')).toBeNull();
    const b = new CrashReporter(DSN, ctx, f as unknown as typeof fetch);
    expect(b.status).toBe('no_consent');
    expect(b.report(new Error('x'), 'game')).toBeNull();
    b.consent = 'denied';
    expect(b.report(new Error('x'), 'game')).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
  it('izinle gönderir; aynı hata 60 sn içinde bir kez; kişisel veri ve yol temizlenir', () => {
    const f = vi.fn((_u: string, _o: RequestInit) => Promise.resolve(new Response()));
    const r = new CrashReporter(DSN, ctx, f as unknown as typeof fetch);
    r.consent = 'granted';
    const err = new Error('save failed for ali@example.com');
    err.stack = 'Error: x\n    at save (https://localhost/assets/index-abc.js?v=1:10:20)\n    at file:///data/user/0/com.x/files/app.js:5:6';
    r.report(err, 'game');
    r.report(err, 'game');
    expect(f).toHaveBeenCalledTimes(1);
    const [url, opts] = f.mock.calls[0];
    expect(url).toBe('https://o1.ingest.example.invalid/api/42/envelope/?sentry_key=abc123&sentry_version=7');
    const body = String(opts.body);
    expect(body).not.toContain('ali@example.com');
    expect(body).not.toContain('/data/user');
    expect(body).not.toContain('localhost/assets');
    expect(body).toContain('cargo-district@1.9.0');
    for (const banned of ['cash', 'save', 'company', 'purchase', 'token', 'idfa', 'gaid']) expect(body.toLowerCase().includes(`"${banned}"`)).toBe(false);
  });
  it('DSN ayrıştırma ve yığın temizleme', () => {
    expect(parseDsn('https://ab12@h.example/1')).toEqual({ key: 'ab12', host: 'h.example', project: '1' });
    expect(parseDsn('http://k@h/1')).toBeNull();
    expect(scrubStack('E\n at f (https://a.b/c/d.js?q=secret:1:2)')).toEqual(['E', 'at f d.js:1:2']);
  });
});

describe('uzak analitik (isteğe bağlı)', () => {
  it('yalnızca izinle ve yalnızca izinli olaylar; parametreler kısaltılır', async () => {
    const f = vi.fn((_u: string, _o: RequestInit) => Promise.resolve(new Response()));
    const a = new AnalyticsService();
    const sink = new HttpAnalyticsSink('https://e.invalid/c', { version: '1.9.0', platform: 'web' }, f as unknown as typeof fetch);
    a.addSink(sink);
    a.track('tutorial_started');
    sink.flush();
    expect(f).not.toHaveBeenCalled(); // izin yok
    a.consent = 'granted';
    a.track('day_end', { x: 1 }); // izinli listede değil
    a.track('purchase_completed', { product: 'remove_ads', note: 'x'.repeat(100) });
    sink.flush();
    expect(f).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(f.mock.calls[0][1].body));
    expect(body.events.map((e: { e: string }) => e.e)).toEqual(['purchase_completed']);
    expect(body.events[0].p.note.length).toBe(40);
    expect(REMOTE_EVENTS).toEqual(expect.arrayContaining(['tutorial_started', 'tutorial_completed', 'first_road_built', 'first_building_placed', 'first_delivery_completed', 'chapter_completed', 'save_error', 'ad_failed', 'purchase_completed', 'purchase_failed', 'purchase_pending', 'purchase_restored']));
  });
});
