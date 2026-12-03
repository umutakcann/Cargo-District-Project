type Milestone = 'districtViewed' | 'lineOpened' | 'lineConfirmed' | 'estimateViewed' | 'backhaulFinished';
type Outcome = 'cancelled' | 'confirmed';

/** One city visit. Only first observations and counters are retained in memory. */
export class PlaytestSession {
  private start = performance.now();
  private times = new Map<Milestone, number>();
  private pending = false;
  private attempts = 0;
  private cancellations = 0;
  private firstAttempt: Outcome | null = null;
  private firstBackhaul: 'completed' | 'cancelled' | null = null;

  mark(event: Milestone) {
    if (!this.times.has(event)) this.times.set(event, Math.round(performance.now() - this.start));
  }
  openLine() {
    this.endLine('cancelled');
    this.mark('lineOpened');
    this.attempts++;
    this.pending = true;
  }
  endLine(outcome: Outcome) {
    if (!this.pending) return;
    this.pending = false;
    this.firstAttempt ??= outcome;
    if (outcome === 'confirmed') this.mark('lineConfirmed');
    else this.cancellations++;
  }
  finishBackhaul(outcome: 'completed' | 'cancelled') {
    this.firstBackhaul ??= outcome;
    this.mark('backhaulFinished');
  }
  summary(version: string, platform: string) {
    return { version, platform, milestonesMs: Object.fromEntries(this.times), lineAttempts: this.attempts,
      lineCancellations: this.cancellations, firstLineAttempt: this.firstAttempt ?? (this.pending ? 'pending' : null),
      firstBackhaul: this.firstBackhaul };
  }
}
