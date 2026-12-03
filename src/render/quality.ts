export type QualityLevel = 'low' | 'medium' | 'high';

export interface QualityProfile {
  level: QualityLevel;
  shadows: 'off' | 'low' | 'high';
  shadowMapSize: number;
  pixelRatioCap: number; // devicePixelRatio üst sınırı
  renderScale: number; // ek çözünürlük ölçeği
  decorDensity: number; // 0..1 ağaç/dekor yoğunluğu
  viewDistance: { fogNear: number; fogFar: number; maxZoom: number };
  particles: number; // teslimat efektindeki parçacık sayısı
  antialias: boolean;
  labelsEveryNFrames: number;
  /** Görsel şehir hayatı üst sınırları (sivil araç, yaya, duman parçası) */
  operations: { workers: number; trucks: number };
  ambient: { cars: number; peds: number; smoke: number };
}

/**
 * Kalite profilleri. Değerler gerçek cihazlarda ölçülerek ayarlanmalıdır;
 * buradaki rakamlar hedef performans için başlangıç tahminleridir, ölçüm sonucu değildir.
 */
export const QUALITY: Record<QualityLevel, QualityProfile> = {
  low: {
    level: 'low', shadows: 'off', shadowMapSize: 0, pixelRatioCap: 1.5, renderScale: 1, decorDensity: 0.35,
    viewDistance: { fogNear: 60, fogFar: 115, maxZoom: 20 }, particles: 0, antialias: false, labelsEveryNFrames: 4,
    operations: { workers: 2, trucks: 2 },
    ambient: { cars: 10, peds: 8, smoke: 0 },
  },
  medium: {
    level: 'medium', shadows: 'low', shadowMapSize: 1024, pixelRatioCap: 2, renderScale: 1, decorDensity: 0.7,
    viewDistance: { fogNear: 80, fogFar: 150, maxZoom: 25 }, particles: 10, antialias: true, labelsEveryNFrames: 2,
    operations: { workers: 3, trucks: 3 },
    ambient: { cars: 18, peds: 18, smoke: 6 },
  },
  high: {
    level: 'high', shadows: 'high', shadowMapSize: 2048, pixelRatioCap: 2, renderScale: 1, decorDensity: 1,
    viewDistance: { fogNear: 95, fogFar: 175, maxZoom: 30 }, particles: 18, antialias: true, labelsEveryNFrames: 1,
    operations: { workers: 3, trucks: 3 },
    ambient: { cars: 28, peds: 32, smoke: 10 },
  },
};
