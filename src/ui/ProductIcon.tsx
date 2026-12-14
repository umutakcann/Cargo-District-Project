import { PRODUCTS, type ProductId } from '../config/balance';
import type { CropId } from '../sim/fields';
import { SYMBOL_ICONS } from './symbolIcons.generated';

/**
 * IKON-1 (3.39.0): ürün ve mahsul sembolü — renk + ayrı siluet (renk körlüğünde de ayırt edilir).
 * Ana ikon setiyle aynı ızgara ve çizgi (24×24, 1.9). Renk ürün paletinden (config/balance PRODUCTS).
 */
const PRODUCT_SYMBOL: Record<ProductId, string> = {
  raw_food: 'ProductRawFood', processed_food: 'ProductProcessedFood', goods: 'ProductGoods', materials: 'ProductMaterials',
};
const CROP_SYMBOL: Record<CropId, string> = { wheat: 'CropWheat', corn: 'CropCorn', sunflower: 'CropSunflower', olive: 'CropOlive' };

function Symbol({ name, size, color, className }: { name: string; size: number; color?: string; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color ?? 'currentColor'}
      strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className={`hand-icon sym ${className ?? ''}`} aria-hidden data-symbol={name}>
      <path d={SYMBOL_ICONS[name]} />
    </svg>
  );
}

export function ProductIcon({ product, size = 16 }: { product: ProductId; size?: number }) {
  return <Symbol name={PRODUCT_SYMBOL[product]} size={size} color={PRODUCTS[product].color} className="product-icon" />;
}

export function CropIcon({ crop, size = 16 }: { crop: CropId; size?: number }) {
  return <Symbol name={CROP_SYMBOL[crop]} size={size} className="crop-icon" />;
}

export const PRODUCT_SYMBOLS = PRODUCT_SYMBOL;
export const CROP_SYMBOLS = CROP_SYMBOL;
