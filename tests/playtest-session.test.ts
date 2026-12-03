import { describe, expect, it, vi } from 'vitest';
import { AnalyticsService } from '../src/services/AnalyticsService';

describe('local playtest summary', () => {
  it('keeps five first observations in actual order across retries and buffer rollover', () => {
    const analytics = new AnalyticsService();
    const send = vi.fn();
    analytics.consent = 'granted';
    analytics.addSink({ name: 'test', remote: true, send });
    const session = analytics.playtest;
    session.mark('districtViewed');
    session.openLine();
    session.endLine('cancelled');
    session.openLine();
    session.mark('estimateViewed');
    session.endLine('confirmed');
    session.endLine('cancelled');
    session.finishBackhaul('completed');
    session.mark('estimateViewed');
    expect(send).not.toHaveBeenCalled();
    for (let i = 0; i < 205; i++) analytics.track('level_up', { secret: 'private-name' });
    const result = session.summary('3.22.1', 'web');
    expect(Object.keys(result.milestonesMs)).toEqual(['districtViewed', 'lineOpened', 'estimateViewed', 'lineConfirmed', 'backhaulFinished']);
    expect(result).toMatchObject({ lineAttempts: 2, lineCancellations: 1, firstLineAttempt: 'cancelled', firstBackhaul: 'completed' });
    expect(JSON.stringify(result)).not.toContain('private-name');
    analytics.startPlaytestVisit();
    expect(analytics.playtest.summary('3.22.1', 'web').milestonesMs).toEqual({});
  });
  it('distinguishes pending and interrupted runs', () => {
    const session = new AnalyticsService().playtest;
    session.openLine();
    session.finishBackhaul('cancelled');
    session.finishBackhaul('completed');
    expect(session.summary('test', 'web')).toMatchObject({ firstLineAttempt: 'pending', firstBackhaul: 'cancelled' });
  });
});
