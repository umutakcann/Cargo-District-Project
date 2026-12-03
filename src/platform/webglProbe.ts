/**
 * 2.8: grafik başlatma teşhisi. Oyunu başlatmadan önce/başarısız olduktan sonra tarayıcının WebGL durumunu ayırt eder;
 * oyuncuya "neden" ve "ne yapabilirim" söylenir (sonsuz yükleme veya tek satırlık genel hata yerine).
 */
export type GfxFailure = 'no-api' | 'blocked' | 'renderer';
export interface GfxProbe { ok: boolean; kind: GfxFailure | null; detail: string }

export function probeWebGL(doc: Document = document): GfxProbe {
  const w = doc.defaultView as (Window & { WebGLRenderingContext?: unknown }) | null;
  if (!w || typeof w.WebGLRenderingContext === 'undefined') return { ok: false, kind: 'no-api', detail: 'WebGLRenderingContext yok' };
  try {
    const c = doc.createElement('canvas');
    const gl = (c.getContext('webgl2') ?? c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return { ok: false, kind: 'blocked', detail: 'getContext(webgl2/webgl) null' };
    const lose = gl.getExtension('WEBGL_lose_context');
    lose?.loseContext(); // deneme bağlamını hemen bırak (mobilde bağlam sayısı sınırlı)
    return { ok: true, kind: null, detail: '' };
  } catch (e) {
    return { ok: false, kind: 'blocked', detail: String((e as Error)?.message ?? e) };
  }
}

/** mount() hatasını sınıflandırır: tarayıcı WebGL veriyorsa sorun renderer kurulumundadır. */
export function classifyGfxError(err: unknown, probe: GfxProbe = probeWebGL()): { kind: GfxFailure; detail: string } {
  const msg = String((err as Error)?.message ?? err ?? '');
  if (!probe.ok && probe.kind) return { kind: probe.kind, detail: [probe.detail, msg].filter(Boolean).join(' · ') };
  return { kind: 'renderer', detail: msg || 'bilinmeyen hata' };
}
