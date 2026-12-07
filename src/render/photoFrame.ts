/**
 * SOS-1 (3.36.0) fotoğraf modu çerçeveleri. Yerleşim saf fonksiyon (test edilebilir); çizim 2B tuvalde.
 * Görünüm oyunun kendi paleti: krem #FFF5DC, lacivert #102C40, turkuaz #48E0CE. Başka bir oyunun görünümü kopyalanmadı.
 */
export type PhotoFrame = 'none' | 'polaroid' | 'postcard';
export const PHOTO_FRAMES: PhotoFrame[] = ['none', 'polaroid', 'postcard'];
/** Çıktının uzun kenarı en çok bu kadar piksel (paylaşım uygulamaları ve bellek için). */
export const PHOTO_MAX_EDGE = 2048;

export const PAL = { cream: '#FFF5DC', navy: '#102C40', teal: '#48E0CE' } as const;

export interface Rect { x: number; y: number; w: number; h: number }
export interface PhotoLayout { w: number; h: number; image: Rect; caption: Rect | null }

/** Kaynak görüntü boyutundan (w×h) çerçeveli tuval yerleşimi. Uzun kenar PHOTO_MAX_EDGE'i aşmaz. */
export function photoLayout(srcW: number, srcH: number, frame: PhotoFrame): PhotoLayout {
  const sw = Math.max(1, Math.round(srcW)), sh = Math.max(1, Math.round(srcH));
  if (frame === 'none') {
    const k = Math.min(1, PHOTO_MAX_EDGE / Math.max(sw, sh));
    const w = Math.round(sw * k), h = Math.round(sh * k);
    return { w, h, image: { x: 0, y: 0, w, h }, caption: null };
  }
  // önce ölçeksiz yerleşim, sonra tümü birlikte küçültülür
  const m = Math.min(sw, sh);
  const pad = Math.round(m * (frame === 'polaroid' ? 0.045 : 0.035));
  const strip = frame === 'polaroid' ? Math.round(m * 0.17) : Math.round(m * 0.12);
  const W = sw + pad * 2, H = sh + pad * 2 + (frame === 'polaroid' ? strip - pad : strip);
  const k = Math.min(1, PHOTO_MAX_EDGE / Math.max(W, H));
  const r = (v: number) => Math.round(v * k);
  const image = { x: r(pad), y: r(pad), w: r(sw), h: r(sh) };
  const capY = image.y + image.h;
  return { w: r(W), h: r(H), image, caption: { x: image.x, y: capY, w: image.w, h: r(H) - capY } };
}

/** Kaynak tuvali (oyunun çizim tamponu) çerçeveyle yeni tuvale çizer. */
export function composePhoto(src: CanvasImageSource & { width: number; height: number }, frame: PhotoFrame, caption: string, doc: Document = document): HTMLCanvasElement {
  const L = photoLayout(src.width, src.height, frame);
  const c = doc.createElement('canvas');
  c.width = L.w; c.height = L.h;
  const g = c.getContext('2d');
  if (!g) throw new Error('2d context');
  if (frame !== 'none') { g.fillStyle = frame === 'polaroid' ? '#FFFDF6' : PAL.cream; g.fillRect(0, 0, L.w, L.h); }
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, src.width, src.height, L.image.x, L.image.y, L.image.w, L.image.h);
  const cap = L.caption;
  if (frame === 'polaroid' && cap) {
    g.fillStyle = PAL.navy;
    g.font = `800 ${Math.round(cap.h * 0.42)}px 'Baloo 2', system-ui, sans-serif`;
    g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(caption, L.w / 2, cap.y + cap.h * 0.52, cap.w * 0.92);
  } else if (frame === 'postcard' && cap) {
    // ince turkuaz çizgi + sol altta başlık, sağda pul kutusu
    const lw = Math.max(2, Math.round(cap.h * 0.05));
    g.fillStyle = PAL.teal; g.fillRect(L.image.x, cap.y + lw, L.image.w, lw);
    g.fillStyle = PAL.navy;
    g.font = `800 ${Math.round(cap.h * 0.42)}px 'Baloo 2', system-ui, sans-serif`;
    g.textBaseline = 'middle'; g.textAlign = 'left';
    const stamp = Math.round(cap.h * 0.62);
    g.fillText(caption, L.image.x, cap.y + cap.h * 0.58, L.image.w - stamp * 1.6);
    g.strokeStyle = PAL.navy; g.lineWidth = Math.max(2, lw * 0.6); g.setLineDash([lw * 1.5, lw]);
    g.strokeRect(L.image.x + L.image.w - stamp, cap.y + (cap.h - stamp) / 2 + lw, stamp, stamp * 0.82);
    g.setLineDash([]);
  }
  return c;
}
