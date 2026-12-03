import { DEFAULT_APPEARANCE, type Appearance } from '../config/cosmetics';
import { detectLang, type Lang } from '../i18n';
import type { KV } from '../platform/storage';
import { deviceTier } from '../platform/platform';
import type { QualityLevel } from '../render/quality';

export interface Settings {
  musicVolume: number; // 0..1
  sfxVolume: number;
  ambienceVolume: number; // 3.0 çevre sesi 0..1
  quality: QualityLevel;
  fps: 30 | 60;
  haptics: boolean;
  lang: Lang;
  reducedMotion: boolean;
  textSize: 'small' | 'normal' | 'large';
  analyticsConsent: 'unset' | 'granted' | 'denied';
  appearance: Appearance;
  companyName: string;
  /** Şehir hayatı: sivil trafik, yayalar, duman (yalnızca görsel) */
  cityLife: boolean;
  /** v1.7 ayrıntılı grafik: gölge (kalite profiline göre / kapalı), efektler (tam / azaltılmış), sivil yoğunluğu */
  shadows: 'auto' | 'off';
  effects: 'full' | 'reduced';
  crowd: 'low' | 'normal';
  /** v1.9 hava efektleri (bulut, yağmur; yalnızca görsel) */
  weather: boolean;
  /** v1.9 gece-gündüz döngüsü (kapalıyken sabit gündüz ışığı; yalnızca görsel) */
  dayNight: boolean;
  /** v2.0 şehir yorumları (konuşma baloncukları); durum çipleri bundan bağımsızdır */
  cityNews: boolean;
}

const KEY = 'cd.settings';

export function defaultSettings(): Settings {
  const tier = deviceTier();
  return {
    musicVolume: 0.45,
    sfxVolume: 0.8,
    ambienceVolume: 0.6,
    quality: tier,
    fps: tier === 'high' ? 60 : 30,
    haptics: true,
    lang: detectLang(),
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    textSize: 'normal',
    analyticsConsent: 'unset',
    appearance: { ...DEFAULT_APPEARANCE },
    companyName: '',
    cityLife: true,
    shadows: 'auto',
    effects: 'full',
    crowd: tier === 'low' ? 'low' : 'normal',
    weather: true,
    dayNight: true,
    cityNews: true,
  };
}

export class SettingsService {
  value: Settings = defaultSettings();
  constructor(private kv: KV) {}

  async load() {
    try {
      const raw = await this.kv.get(KEY);
      if (raw) {
        const s = JSON.parse(raw) as Partial<Settings>;
        this.value = { ...this.value, ...s, appearance: { ...this.value.appearance, ...(s.appearance ?? {}) } };
      }
    } catch {
      /* varsayılanlar */
    }
    return this.value;
  }

  async update(patch: Partial<Settings>) {
    this.value = { ...this.value, ...patch };
    try {
      await this.kv.set(KEY, JSON.stringify(this.value));
    } catch {
      /* ayar yazılamazsa oturum boyunca bellekte kalır */
    }
    return this.value;
  }
}
