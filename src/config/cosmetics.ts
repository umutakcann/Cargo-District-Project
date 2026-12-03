import type { EntitlementId } from './catalog';

/**
 * Kozmetik içerikler. Yalnızca görünümü değiştirir; araç kapasitesi, hızı, maliyeti
 * veya herhangi bir oyun değeri üzerinde etkisi yoktur.
 * `requires: null` ücretsiz içeriktir.
 */
export interface Livery {
  id: string;
  requires: EntitlementId | null;
  body: number; // kasa / dorse
  cab: number; // kabin
  accent: number; // şerit
  trim: number; // şasi, tampon
  pattern: 'stripe' | 'band' | 'chevron' | 'split';
  /** v1.9 farklı araç gövdesi (yalnızca görsel). 'modern': aerodinamik kabin, yan etek, çatı spoyleri, LED şerit. */
  model?: 'modern';
  /** v1.9 şerit rengi şirket renginden alınır */
  accentFromCompany?: boolean;
  /** Türe özel renk (standart görünümde araç türleri uzaktan renkle de ayırt edilir). */
  perType?: Partial<Record<'van' | 'medium' | 'truck', Partial<Pick<Livery, 'body' | 'cab' | 'accent'>>>>;
}

export const LIVERIES: Livery[] = [
  {
    id: 'standard', requires: null, body: 0xf2f2ec, cab: 0xf2f2ec, accent: 0x2e7d6b, trim: 0x4b5258, pattern: 'stripe',
    perType: { medium: { cab: 0xe6b422, body: 0xeeeeea, accent: 0xe6b422 }, truck: { cab: 0xc8493a, body: 0xb3b9bd, accent: 0x2f5f8f } },
  },
  { id: 'citrus', requires: null, body: 0xf4f6ee, cab: 0x8cc63f, accent: 0x3b7d23, trim: 0x3e4448, pattern: 'band' },
  { id: 'harbor', requires: null, body: 0xe9eef2, cab: 0x2f5f8f, accent: 0x2f5f8f, trim: 0x3a4046, pattern: 'stripe' },
  // Kurucu paketi
  { id: 'founder_navy', requires: 'founder', body: 0x1d2b45, cab: 0x1d2b45, accent: 0xd4a72c, trim: 0x101828, pattern: 'split' },
  { id: 'founder_ivory', requires: 'founder', body: 0xf3ead8, cab: 0x7a1f2b, accent: 0xb8892f, trim: 0x3a2a24, pattern: 'band' },
  // Endüstriyel filo paketi
  { id: 'industrial_safety', requires: 'fleet_industrial', body: 0x8d969b, cab: 0xf2b705, accent: 0x1b1b1b, trim: 0x2a2d30, pattern: 'chevron' },
  { id: 'industrial_oxide', requires: 'fleet_industrial', body: 0x5a5f63, cab: 0xc4572a, accent: 0xe9e4d4, trim: 0x2a2d30, pattern: 'chevron' },
  // v1.9 Modern Lojistik (fleet_modern): üç araç sınıfı için ayrı gövde tasarımı + iki renk düzeni
  { id: 'modern_graphite', requires: 'fleet_modern', body: 0xeef1f3, cab: 0x2b3036, accent: 0x2e7d6b, trim: 0x1b1e22, pattern: 'split', model: 'modern', accentFromCompany: true },
  { id: 'modern_arctic', requires: 'fleet_modern', body: 0xf7f8f8, cab: 0xf7f8f8, accent: 0x2e7d6b, trim: 0x30363c, pattern: 'band', model: 'modern', accentFromCompany: true },
];

export interface DepotFacade {
  id: string;
  requires: EntitlementId | null;
  wall: number;
  roof: number;
  sign: number;
  door: number;
  trim: number;
}

export const FACADES: DepotFacade[] = [
  { id: 'standard', requires: null, wall: 0xd9d6cc, roof: 0x9aa3a8, sign: 0xe2b33a, door: 0x3b4146, trim: 0xe2b33a },
  { id: 'founder_brick', requires: 'founder', wall: 0x9c4a36, roof: 0x2b3442, sign: 0xd4a72c, door: 0x1d2b45, trim: 0xf3ead8 },
];

export interface CompanyLogo {
  id: string;
  requires: EntitlementId | null;
  shape: 'box' | 'compass' | 'hex' | 'arrow';
}

export const LOGOS: CompanyLogo[] = [
  { id: 'box', requires: null, shape: 'box' },
  { id: 'compass', requires: 'founder', shape: 'compass' },
  { id: 'hex', requires: 'founder', shape: 'hex' },
  { id: 'arrow', requires: 'founder', shape: 'arrow' },
];

export interface Appearance {
  livery: string;
  facade: string;
  logo: string;
  showFounderBadge: boolean;
  /** v1.9 şirket rengi indeksi (COMPANY_COLORS), ücretsiz */
  companyColor?: number;
}

export const DEFAULT_APPEARANCE: Appearance = { livery: 'standard', facade: 'standard', logo: 'box', showFounderBadge: true, companyColor: 0 };

/** Hak kaybedilirse (iade, iptal) seçili kozmetik ücretsiz varsayılana döner. */
export function effectiveAppearance(a: Appearance, has: (e: EntitlementId) => boolean): Appearance {
  const ok = (req: EntitlementId | null) => req === null || has(req);
  const liv = LIVERIES.find((l) => l.id === a.livery);
  const fac = FACADES.find((f) => f.id === a.facade);
  const logo = LOGOS.find((l) => l.id === a.logo);
  return {
    livery: liv && ok(liv.requires) ? liv.id : DEFAULT_APPEARANCE.livery,
    facade: fac && ok(fac.requires) ? fac.id : DEFAULT_APPEARANCE.facade,
    logo: logo && ok(logo.requires) ? logo.id : DEFAULT_APPEARANCE.logo,
    showFounderBadge: a.showFounderBadge && has('founder'),
    companyColor: Number.isInteger(a.companyColor) && a.companyColor! >= 0 && a.companyColor! < 6 ? a.companyColor : 0,
  };
}

export const liveryById = (id: string) => LIVERIES.find((l) => l.id === id) ?? LIVERIES[0];
export const facadeById = (id: string) => FACADES.find((f) => f.id === id) ?? FACADES[0];
export const logoById = (id: string) => LOGOS.find((l) => l.id === id) ?? LOGOS[0];

// ---------------------------------------------------------------- v1.9 koleksiyonlar

/** Şirket rengi (ücretsiz seçim): Modern Lojistik tabelası, şeridi ve rampa işaretleri buna uyar. */
export const COMPANY_COLORS = [0x2e7d6b, 0x2f6f9f, 0xd94f3d, 0xe2a400, 0x7a4f8a, 0x1d2b45] as const;

/**
 * Bina temaları (yalnızca görsel; kapasite, vergi, nüfus, hız etkisi YOK).
 *  - med    : Akdeniz Mahallesi — konut (3 cephe × 3 kademe) ve market görünümü. Hak: theme_mediterranean.
 *  - modern : Modern Lojistik — oyuncu depoları (seviyeye göre cephe, işaretli rampa, park alanı, şirket tabelası). Hak: fleet_modern.
 */
export interface BuildingTheme { id: 'med' | 'modern'; requires: EntitlementId; kinds: ('house' | 'market' | 'depot')[] }
export const BUILDING_THEMES: BuildingTheme[] = [
  { id: 'med', requires: 'theme_mediterranean', kinds: ['house', 'market'] },
  { id: 'modern', requires: 'fleet_modern', kinds: ['depot'] },
];
export const themeById = (id: string | undefined | null) => BUILDING_THEMES.find((t) => t.id === id) ?? null;

/** Yerleştirilebilir dekor. Ücretsiz olanlar herkese açıktır; paket dekoru hak gerektirir. Kaldırmak hakkı etkilemez. */
export interface DecorItem { id: string; requires: EntitlementId | null; size: 1 | 2 }
export const DECOR_ITEMS: DecorItem[] = [
  { id: 'tree', requires: null, size: 1 },
  { id: 'bench', requires: null, size: 1 },
  { id: 'med_pots', requires: 'theme_mediterranean', size: 1 },
  { id: 'med_olive', requires: 'theme_mediterranean', size: 1 },
  { id: 'med_bench', requires: 'theme_mediterranean', size: 1 },
  { id: 'med_lamp', requires: 'theme_mediterranean', size: 1 },
  { id: 'med_plaza', requires: 'theme_mediterranean', size: 2 },
];
export const decorById = (id: string) => DECOR_ITEMS.find((d) => d.id === id) ?? null;
export const MAX_DECOR = 160;
