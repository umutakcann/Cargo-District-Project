import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import pkg from './package.json' with { type: 'json' };

/** Derleme profilini HTML'e işler: release-check, native projelere kopyalanan derlemenin prod olup olmadığını buradan okur. */
const profileMeta = (mode: string) => ({
  name: 'cd-build-profile',
  transformIndexHtml(html: string) {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    const p = mode === 'development' ? 'dev' : env.VITE_BUILD_PROFILE === 'prod' ? 'prod' : 'test';
    return html.replace('<head>', `<head>\n    <meta name="cd-build-profile" content="${p}" />`);
  },
});

export default defineConfig(({ mode }) => ({
  // Capacitor dosyaları yerel olarak sunar: göreli yollar gerekir
  base: './',
  server: { allowedHosts: ['terminal.local'] },
  // single: tarayıcı demosu, desktop: PC (Electron) sürümü — ikisi de tek dosyalık HTML
  plugins: mode === 'single' || mode === 'desktop' ? [react(), viteSingleFile(), profileMeta(mode)] : [react(), profileMeta(mode)],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    outDir: mode === 'single' ? 'dist-single' : mode === 'desktop' ? 'dist-desktop' : 'dist',
    chunkSizeWarningLimit: 1600,
    target: 'es2020',
  },
  test: { environment: 'node', globals: true, include: ['tests/**/*.test.ts'] },
}));
