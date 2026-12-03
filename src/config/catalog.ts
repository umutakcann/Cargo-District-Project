import data from './products.json';

export type EntitlementId = 'no_ads' | 'founder' | 'fleet_industrial' | 'fleet_modern' | 'fleet_retro' | 'region_harbor' | 'theme_mediterranean';
export type ProductId = 'remove_ads' | 'founder_pack' | 'fleet_industrial' | 'fleet_modern' | 'fleet_retro' | 'region_harbor' | 'theme_mediterranean';

export interface CatalogProduct {
  id: ProductId;
  type: 'non_consumable';
  entitlement: EntitlementId;
  storeIds: { android: string; ios: string };
  /** false: içerik hazır değil, mağazada satışa açılmaz. */
  available: boolean;
  grants: EntitlementId[];
}

export const CATALOG = data.products as CatalogProduct[];
export const SELLABLE = CATALOG.filter((p) => p.available);
export const productById = (id: ProductId) => CATALOG.find((p) => p.id === id)!;
