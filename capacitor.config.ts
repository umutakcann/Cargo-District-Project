import type { CapacitorConfig } from '@capacitor/cli';

/**
 * appId/appName yayın öncesi değiştirilmeli (src/config/app.config.ts ile aynı tutulmalı).
 * Not: Bundle ID / paket adı mağazaya ilk yüklemeden sonra değiştirilemez.
 */
const config: CapacitorConfig = {
  appId: 'com.example.cargodistrict',
  appName: 'Cargo District',
  webDir: 'dist',
  backgroundColor: '#112228',
  android: {
    // Yayın derlemesinde WebView hata ayıklaması kapalı
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: 'never',
    backgroundColor: '#112228',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false, // oyun hazır olunca kod gizler
      backgroundColor: '#112228',
      showSpinner: false,
    },
    SystemBars: {
      insetsHandling: 'css',
      style: 'DARK',
      hidden: true, // oyun tam ekran
    },
  },
};

export default config;
