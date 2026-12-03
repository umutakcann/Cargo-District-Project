import { useEffect, useRef } from 'react';
import { drawLogo } from '../render/models';

/** Şirket logosunu arayüzde 3D dünyadakiyle aynı çizim koduyla gösterir. */
export function LogoIcon({ shape, size = 32, bg = 0x2e7d6b }: { shape: 'box' | 'compass' | 'hex' | 'arrow'; size?: number; bg?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.height = size * dpr;
    drawLogo(c.getContext('2d')!, shape, size * dpr, bg);
  }, [shape, size, bg]);
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden />;
}
