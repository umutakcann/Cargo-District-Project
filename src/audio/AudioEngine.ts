import sfxData from '../assets/audio/sfx.json';

/**
 * 3.0: arayüz/geri bildirim efektleri Kenney (CC0) kayıtlarıdır (src/assets/audio/sfx.json, ham 16 bit PCM — her tarayıcıda
 * çözümsüz çalar); kayıt yoksa eski sentez sesleri yedektir. Çevre sesi kameranın baktığı yere göre değişir (deniz kıyısı,
 * yeşil alan kuşları, gece cırcır böcekleri); müzik 3 akor dizisi ve gündüz/gece dokusuyla üretken.
 * Ses: müzik ve çevre Web Audio ile kodla üretilir.
 * - Müzik: yumuşak akor dokusu ve seyrek arpej (ayrı ses düzeyi).
 * - Efekt: dokunma, onay, kasa, hata, seviye; çevre: hafif şehir uğultusu ve hareket eden
 *   araç sayısına bağlı motor sesi (efekt düzeyine bağlı).
 * Arka plana geçişte ve reklam sırasında AudioContext askıya alınır.
 */
export type Sfx = 'tap' | 'confirm' | 'cash' | 'error' | 'level' | 'build' | 'open' | 'drop';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private ambient!: GainNode;
  private engine!: GainNode;
  private musicTimer: number | null = null;
  private nextBar = 0;
  private bar = 0;
  private musicVol = 0.45;
  private sfxVol = 0.8;
  private suspendedBy = new Set<string>();
  private started = false;
  private ambienceVol = 0.6;
  private scape!: GainNode;
  private sea!: GainNode;
  private buffers = new Map<Sfx, AudioBuffer>();
  private scene = { sea: 0, green: 0, night: 0, near: 0 };
  private nextBird = 0;
  private nextCricket = 0;
  /** Son çalınan efektler (test/teşhis): ad + kayıt mı sentez mi */
  readonly played: { s: Sfx; sample: boolean }[] = [];

  /** Tarayıcılar sesi ilk kullanıcı etkileşimine kadar başlatmaz. */
  unlock() {
    if (this.started) return;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      return;
    }
    this.started = true;
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(c.destination);
    this.music = c.createGain();
    this.sfx = c.createGain();
    this.ambient = c.createGain();
    this.engine = c.createGain();
    this.music.connect(this.master);
    this.sfx.connect(this.master);
    this.ambient.connect(this.sfx);
    this.engine.connect(this.sfx);
    this.ambient.gain.value = 0.05;
    this.engine.gain.value = 0;
    this.scape = c.createGain();
    this.scape.connect(this.master);
    this.sea = c.createGain();
    this.sea.gain.value = 0;
    this.sea.connect(this.scape);
    this.loadSamples();
    this.applyVolumes();
    this.startAmbient();
    this.startSea();
    this.startMusic();
    if (this.suspendedBy.size) void c.suspend();
  }

  setVolumes(music: number, sfx: number, ambience = this.ambienceVol) {
    this.musicVol = music;
    this.sfxVol = sfx;
    this.ambienceVol = ambience;
    this.applyVolumes();
  }
  /** Kayıtlar ham PCM'den doğrudan AudioBuffer'a yazılır (decodeAudioData/biçim desteği gerekmez). */
  private loadSamples() {
    const c = this.ctx!;
    try {
      const data = sfxData as { rate: number; clips: Record<string, { samples: number; pcm: string }> };
      for (const [name, clip] of Object.entries(data.clips)) {
        const bin = atob(clip.pcm), n = clip.samples, buf = c.createBuffer(1, n, data.rate), ch = buf.getChannelData(0);
        for (let i = 0; i < n; i++) { const v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8); ch[i] = (v > 32767 ? v - 65536 : v) / 32768; }
        this.buffers.set(name as Sfx, buf);
      }
    } catch (e) {
      console.warn('ses kayıtları yüklenemedi; sentez seslere dönülüyor', e);
      this.buffers.clear();
    }
  }
  /**
   * Çevre sahnesi (oyun her karede verir): sea = kıyıya yakınlık, green = kamera çevresinde yeşil alan oranı,
   * night = gece düzeyi, near = yakınlaştırma (0 uzak … 1 en yakın). Deniz sesi sürekli; kuş/cırcır seyrek olaylar.
   */
  setScene(sea: number, green: number, night: number, near: number) {
    this.scene = { sea, green, night, near };
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const t = c.currentTime;
    this.sea.gain.setTargetAtTime(0.5 * sea * (0.45 + 0.55 * near), t, 0.6);
    if (this.ambienceVol <= 0) return;
    const day = 1 - night, g = green * (0.4 + 0.6 * near);
    if (t >= this.nextBird) {
      if (day > 0.4 && g > 0.15) this.bird(t, g * day);
      this.nextBird = t + 2.5 + Math.random() * 6 / Math.max(0.2, g);
    }
    if (t >= this.nextCricket) {
      if (night > 0.5 && g > 0.1) this.cricket(t, g * night);
      this.nextCricket = t + 0.9 + Math.random() * 1.6;
    }
  }
  private applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(this.musicVol * 0.35, t, 0.1);
    this.sfx.gain.setTargetAtTime(this.sfxVol * 0.6, t, 0.05);
    this.scape.gain.setTargetAtTime(this.ambienceVol * 0.6, t, 0.1);
  }

  /** Askıya alma nedenleri birikir (arka plan + reklam); hepsi kalkınca devam eder. */
  suspend(reason: string) {
    this.suspendedBy.add(reason);
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }
  resume(reason: string) {
    this.suspendedBy.delete(reason);
    if (this.ctx && !this.suspendedBy.size && this.ctx.state !== 'running') void this.ctx.resume();
  }

  /** Hareket eden araç sayısına göre motor uğultusu (0 = sessiz). */
  setTraffic(moving: number) {
    if (!this.ctx) return;
    const target = Math.min(0.12, moving * 0.025);
    this.engine.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }

  private nextWarehouse = 0;
  /** Gentle synthesized handling sound only while a real truck is being loaded/unloaded in the open depot. */
  warehouse(active: boolean) {
    const c=this.ctx;
    if(!c||c.state!=='running'||!active||this.sfxVol<=0)return;
    const now=c.currentTime;if(now<this.nextWarehouse)return;
    this.tone(72,now,.28,'triangle',.035);
    this.noise(now,.12,850,.022);
    this.tone(510,now+.15,.065,'sine',.022);
    this.nextWarehouse=now+1.8;
  }

  private nextHit = 0;
  /**
   * v1.9 inşaat sesi: çekiç vuruşu ve kısa matkap; yoğunluk 0..1 (kameraya uzaklık ve yakınlaştırmaya göre oyun verir).
   * Efekt ses düzeyine bağlıdır (efekt 0 → sessiz) ve arka planda/reklamda askıya alınır. Tümü kodla üretilir.
   */
  construction(intensity: number) {
    const c = this.ctx;
    if (!c || c.state !== 'running' || intensity <= 0.02 || this.sfxVol <= 0) return;
    const t = c.currentTime;
    if (t < this.nextHit) return;
    const v = 0.05 + 0.2 * Math.min(1, intensity);
    if (Math.random() < 0.82) {
      this.tone(180 + Math.random() * 90, t, 0.05, 'square', v * 0.6);
      this.noise(t, 0.03, 2600, v * 0.7);
    } else {
      this.tone(118, t, 0.22, 'sawtooth', v * 0.25);
    }
    this.nextHit = t + 0.32 + Math.random() * 0.55 + (1 - intensity) * 0.6;
  }

  play(s: Sfx) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const t = c.currentTime;
    const buf = this.buffers.get(s);
    this.played.push({ s, sample: !!buf }); if (this.played.length > 20) this.played.shift();
    if (buf) {
      const src = c.createBufferSource();
      src.buffer = buf;
      // aynı tık art arda makine gibi duyulmasın: ±%4 ton farkı
      if (s === 'tap' || s === 'drop' || s === 'build') src.playbackRate.value = 0.96 + Math.random() * 0.08;
      src.connect(this.sfx);
      src.start(t);
      if (s === 'build') this.tone(90, t, 0.16, 'sine', 0.2); // kayda gövde (alçak vuruş)
      return;
    }
    switch (s) {
      case 'tap': return this.tone(880, t, 0.04, 'sine', 0.18);
      case 'open': return this.tone(520, t, 0.06, 'triangle', 0.15);
      case 'confirm':
        this.tone(660, t, 0.08, 'triangle', 0.22);
        return this.tone(990, t + 0.07, 0.12, 'triangle', 0.2);
      case 'cash':
        [784, 988, 1319].forEach((f, i) => this.tone(f, t + i * 0.06, 0.18, 'triangle', 0.22));
        return this.noise(t, 0.05, 6000, 0.08);
      case 'error':
        this.tone(196, t, 0.16, 'square', 0.12);
        return this.tone(165, t + 0.12, 0.2, 'square', 0.1);
      case 'level':
        return [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.09, 0.3, 'triangle', 0.22));
      case 'build':
        this.tone(110, t, 0.18, 'sine', 0.35);
        return this.noise(t, 0.12, 900, 0.18);
      case 'drop':
        // ölçülü teslimat sesi: kısa, yumuşak "tok" (palet bırakma)
        this.tone(220, t, 0.07, 'sine', 0.12);
        return this.noise(t, 0.04, 1400, 0.05);
    }
  }

  private tone(freq: number, at: number, dur: number, type: OscillatorType, vol: number, dest: AudioNode = this.sfx) {
    const c = this.ctx!;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(dest);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  private noiseBuffer: AudioBuffer | null = null;
  private getNoise() {
    if (this.noiseBuffer) return this.noiseBuffer;
    const c = this.ctx!;
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // kahverengi gürültü
      d[i] = last * 3.5;
    }
    return (this.noiseBuffer = b);
  }

  private whiteBuffer: AudioBuffer | null = null;
  private getWhite() {
    if (this.whiteBuffer) return this.whiteBuffer;
    const c = this.ctx!, b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0);
    let p = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; p = 0.97 * p + 0.03 * w; d[i] = w * 0.35 + p * 2.2; } // beyaz + biraz alçak
    return (this.whiteBuffer = b);
  }

  private noise(at: number, dur: number, cutoff: number, vol: number) {
    const c = this.ctx!;
    const src = c.createBufferSource();
    src.buffer = this.getNoise();
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(at);
    src.stop(at + dur + 0.05);
  }

  /** Deniz: süzülmüş gürültü, iki yavaş dalga salınımıyla kabarıp çekilir (düzenli tekrar duyulmasın: 0,07 ve 0,113 Hz). */
  private startSea() {
    const c = this.ctx!;
    const src = c.createBufferSource();
    src.buffer = this.getWhite();
    src.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 650; bp.Q.value = 0.5;
    const swell = c.createGain();
    swell.gain.value = 0.55;
    for (const [f, a] of [[0.07, 0.3], [0.113, 0.15]] as const) {
      const lfo = c.createOscillator(); lfo.frequency.value = f;
      const lg = c.createGain(); lg.gain.value = a;
      lfo.connect(lg).connect(swell.gain); lfo.start();
    }
    const lfoF = c.createOscillator(); lfoF.frequency.value = 0.07;
    const lfoFg = c.createGain(); lfoFg.gain.value = 220;
    lfoF.connect(lfoFg).connect(bp.frequency); lfoF.start();
    src.connect(bp).connect(swell).connect(this.sea);
    src.start();
  }
  /** Kuş cıvıltısı: 2–4 hızlı frekans kayması (sentez; kayıt değil) */
  private bird(at: number, k: number) {
    const c = this.ctx!, n = 2 + Math.floor(Math.random() * 3), base = 2600 + Math.random() * 1600;
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(), g = c.createGain(), t = at + i * (0.09 + Math.random() * 0.05);
      o.type = 'sine';
      o.frequency.setValueAtTime(base, t);
      o.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.3), t + 0.05);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.035 * Math.min(1, k + 0.3), t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      o.connect(g).connect(this.scape);
      o.start(t); o.stop(t + 0.1);
    }
  }
  /** Gece cırcır böceği: 4,4 kHz kısa darbe dizisi */
  private cricket(at: number, k: number) {
    const c = this.ctx!;
    for (let i = 0; i < 3; i++) {
      const o = c.createOscillator(), g = c.createGain(), t = at + i * 0.045;
      o.frequency.value = 4400 + Math.random() * 120;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.012 * Math.min(1, k + 0.2), t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      o.connect(g).connect(this.scape);
      o.start(t); o.stop(t + 0.04);
    }
  }

  private startAmbient() {
    const c = this.ctx!;
    // şehir uğultusu
    const src = c.createBufferSource();
    src.buffer = this.getNoise();
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 380;
    src.connect(f).connect(this.ambient);
    src.start();
    // motor: alçak testere dalgası, alçak geçiren süzgeç ve yavaş titreşim
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 48;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.7;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 3;
    lfo.connect(lfoGain).connect(o.frequency);
    const ef = c.createBiquadFilter();
    ef.type = 'lowpass';
    ef.frequency.value = 220;
    o.connect(ef).connect(this.engine);
    o.start();
    lfo.start();
  }

  // 3.0 üretken müzik: üç akor dizisi (8 ölçüde bir değişir), bas, yumuşak akor, pentatonik melodi, gündüz hafif tempo
  private static PROGS = [
    [[261.63, 329.63, 392.0, 493.88], [220.0, 261.63, 329.63, 392.0], [174.61, 220.0, 261.63, 329.63], [196.0, 246.94, 293.66, 329.63]],
    [[174.61, 220.0, 261.63, 329.63], [196.0, 246.94, 293.66, 349.23], [164.81, 196.0, 246.94, 293.66], [220.0, 261.63, 329.63, 392.0]],
    [[220.0, 261.63, 329.63, 392.0], [146.83, 174.61, 220.0, 261.63], [196.0, 246.94, 293.66, 349.23], [261.63, 329.63, 392.0, 493.88]],
  ];
  private startMusic() {
    const c = this.ctx!;
    this.nextBar = c.currentTime + 0.2;
    const schedule = () => {
      if (!this.ctx) return;
      while (this.nextBar < this.ctx.currentTime + 1.5) {
        this.playBar(this.nextBar, this.bar);
        this.nextBar += 4;
        this.bar++;
      }
    };
    schedule();
    this.musicTimer = window.setInterval(schedule, 500);
  }

  private playBar(at: number, n: number) {
    const prog = AudioEngine.PROGS[Math.floor(n / 8) % 3], chord = prog[n % 4], c = this.ctx!;
    const night = this.scene.night, BAR = 4, beat = BAR / 4;
    // akor dokusu
    for (const f of chord) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = f / 2;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.05 * (1 - night * 0.3), at + 1.2);
      g.gain.exponentialRampToValueAtTime(0.0001, at + BAR + 0.2);
      o.connect(g).connect(this.music); o.start(at); o.stop(at + BAR + 0.3);
    }
    // bas: 1. ve 3. vuruş
    for (const k of [0, 2]) this.tone(chord[0] / 4, at + k * beat, 0.9, 'sine', 0.09, this.music);
    // melodi: akorun pentatonik notalarından seyrek, ölçü başına 2–5 nota (gece daha az)
    const scale = [chord[0], chord[1], chord[2], chord[0] * 2, chord[1] * 2];
    const notes = Math.max(1, Math.round((2 + Math.random() * 3) * (1 - night * 0.5)));
    for (let i = 0; i < notes; i++) {
      const slot = Math.floor(Math.random() * 8);
      this.tone(scale[Math.floor(Math.random() * scale.length)] * 2, at + slot * (beat / 2), 0.45, 'sine', 0.04, this.music);
    }
    // gündüz: yumuşak tempo (kapalı hi-hat benzeri kısa gürültü, ara vuruşlarda)
    if (night < 0.5 && n % 8 >= 2) for (let k = 0; k < 4; k++) this.musicTick(at + k * beat + beat / 2);
  }
  private musicTick(at: number) {
    const c = this.ctx!, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.getWhite(); f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(0.025, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    src.connect(f).connect(g).connect(this.music); src.start(at); src.stop(at + 0.06);
  }

  dispose() {
    if (this.musicTimer !== null) clearInterval(this.musicTimer);
    void this.ctx?.close();
    this.ctx = null;
  }
}
