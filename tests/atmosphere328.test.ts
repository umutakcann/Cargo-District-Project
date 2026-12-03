import { afterEach, expect, it, vi } from 'vitest';
import { AudioEngine } from '../src/audio/AudioEngine';

/** Sahte Web Audio: her düğüm her çağrıyı kabul eder; bağlam oluşturma ve suspend/resume sayılır. */
function fakeAudio() {
  const made: FakeCtx[] = [];
  const node = (): unknown => { const cache = new Map<PropertyKey, unknown>(); return new Proxy(function () {}, {
    get: (_t, k) => { if (!cache.has(k)) cache.set(k, make(k)); return cache.get(k); },
    set: () => true, apply: () => node(),
  }); };
  const make = (k: PropertyKey): unknown => k === 'gain' || k === 'frequency' || k === 'detune' || k === 'Q' || k === 'playbackRate' || k === 'pan' || k === 'offset'
      ? { value: 0, setValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn() }
      : k === 'getChannelData' ? () => new Float32Array(8) : (..._a: unknown[]) => node();
  class FakeCtx {
    state = 'running'; currentTime = 0; sampleRate = 44100; destination = node();
    suspend = vi.fn(async () => { this.state = 'suspended'; });
    resume = vi.fn(async () => { this.state = 'running'; });
    constructor() { made.push(this); }
    createGain() { return node(); } createOscillator() { return node(); } createBufferSource() { return node(); }
    createBiquadFilter() { return node(); } createStereoPanner() { return node(); } createDynamicsCompressor() { return node(); }
    createBuffer() { return node(); } createConvolver() { return node(); } createWaveShaper() { return node(); }
    close() { return Promise.resolve(); }
  }
  const intervals: number[] = [];
  vi.stubGlobal('window', { AudioContext: FakeCtx, setInterval: (_f: unknown, ms: number) => { intervals.push(ms); return intervals.length; }, clearInterval: vi.fn(), setTimeout: () => 0 });
  vi.stubGlobal('atob', (s: string) => Buffer.from(s, 'base64').toString('binary'));
  return { made, intervals };
}
afterEach(() => vi.unstubAllGlobals());

it('audio starts once: a second unlock (e.g. returning from background) does not create a second context or music loop', () => {
  const { made, intervals } = fakeAudio(), a = new AudioEngine();
  a.unlock(); a.unlock(); a.unlock();
  expect(made).toHaveLength(1); expect(intervals.filter(ms => ms === 500)).toHaveLength(1);
});

it('suspend reasons stack: background + ad both have to clear before sound resumes', () => {
  const { made } = fakeAudio(), a = new AudioEngine(); a.unlock(); const c = made[0];
  a.suspend('background'); a.suspend('ad'); expect(c.state).toBe('suspended');
  a.resume('background'); expect(c.resume).not.toHaveBeenCalled();
  a.resume('ad'); expect(c.resume).toHaveBeenCalledTimes(1); expect(c.state).toBe('running');
  a.resume('ad'); expect(c.resume).toHaveBeenCalledTimes(1);
});

it('muting applies at once (volume targets are set when the setting changes, not on the next bar)', () => {
  fakeAudio(); const a = new AudioEngine(); a.unlock();
  const eng = a as unknown as { music: { gain: { setTargetAtTime: ReturnType<typeof vi.fn> } }; sfx: { gain: { setTargetAtTime: ReturnType<typeof vi.fn> } } };
  const m = eng.music.gain.setTargetAtTime, s = eng.sfx.gain.setTargetAtTime; m.mockClear(); s.mockClear();
  a.setVolumes(0, 0, 0);
  expect(m).toHaveBeenCalledWith(0, expect.any(Number), expect.any(Number)); expect(s).toHaveBeenCalledWith(0, expect.any(Number), expect.any(Number));
});
