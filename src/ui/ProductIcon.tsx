import type { ProductId } from '../config/balance';
import type { CropId } from '../sim/fields';
import rawFood from '../assets/items/raw_food.webp';
import processedFood from '../assets/items/processed_food.webp';
import goods from '../assets/items/goods.webp';
import materials from '../assets/items/materials.webp';
import wheat from '../assets/items/wheat.webp';
import corn from '../assets/items/corn.webp';
import sunflower from '../assets/items/sunflower.webp';
import olive from '../assets/items/olive.webp';

/**
 * 3.40.0 TASARIM-1: ürün ve mahsul ikonu — Design Pack V1 öğe görselleri (art/design-pack-v1/assets/items, 512 px kaynak).
 * Oyunda 128 px WebP (tools/design-pack.py). Her ürünün ayrı silueti var; renk körlüğünde de ayırt edilir.
 * Metnin yanında süs olarak durur (alt="" + aria-hidden); ürün adı her zaman yazıyla da verilir.
 */
export const PRODUCT_ART: Record<ProductId, string> = { raw_food: rawFood, processed_food: processedFood, goods, materials };
export const CROP_ART: Record<CropId, string> = { wheat, corn, sunflower, olive };

function Art({ src, size, kind, id }: { src: string; size: number; kind: string; id: string }) {
  return <img src={src} width={size} height={size} alt="" aria-hidden className={`item-icon ${kind}-icon`} data-item={id} draggable={false} />;
}

export function ProductIcon({ product, size = 18 }: { product: ProductId; size?: number }) {
  return <Art src={PRODUCT_ART[product]} size={size} kind="product" id={product} />;
}

export function CropIcon({ crop, size = 18 }: { crop: CropId; size?: number }) {
  return <Art src={CROP_ART[crop]} size={size} kind="crop" id={crop} />;
}
