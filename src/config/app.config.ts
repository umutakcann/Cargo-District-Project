/**
 * Ürün ve dağıtım yapılandırması. Marka ve kimlikler buradan değiştirilir.
 *
 * GÜVENLİK: Buraya yalnızca istemcide bulunması zaten gerekli olan, gizli olmayan
 * kimlikler yazılır (AdMob birim kimlikleri, RevenueCat "public SDK key").
 * Gizli anahtarlar (RevenueCat secret key, Play hizmet hesabı, App Store Connect API
 * anahtarı, imzalama sertifikaları) hiçbir zaman istemciye konmaz.
 *
 * `null` olan alanlar yayın öncesi doldurulması gereken alanlardır; uydurulmuş değer içermez.
 */
export const APP_CONFIG = {
  brand: {
    name: 'Cargo District',
    shortName: 'Cargo District',
  },
  appId: 'com.example.cargodistrict', // YAYIN ÖNCESİ DEĞİŞTİR: Play paket adı / iOS bundle id

  support: {
    email: (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined) ?? null, // örn. destek@alanadi.com
    privacyPolicyUrl: (import.meta.env.VITE_PRIVACY_URL as string | undefined) ?? null,
    termsUrl: (import.meta.env.VITE_TERMS_URL as string | undefined) ?? null,
    companyName: (import.meta.env.VITE_COMPANY_NAME as string | undefined) ?? null,
  },

  ads: {
    /** true iken yalnızca Google'ın resmi test birimleri kullanılır. Yayın derlemesinde VITE_ADS_PRODUCTION=1 ile kapatılır. */
    useTestAds: import.meta.env.VITE_ADS_PRODUCTION !== '1',
    // Google'ın yayımladığı demo birimleri (developers.google.com/admob/*/test-ads)
    testUnits: {
      android: { interstitial: 'ca-app-pub-3940256099942544/1033173712', rewarded: 'ca-app-pub-3940256099942544/5224354917' },
      ios: { interstitial: 'ca-app-pub-3940256099942544/4411468910', rewarded: 'ca-app-pub-3940256099942544/1712485313' },
    },
    // AdMob konsolunda oluşturulacak gerçek birimler
    productionUnits: {
      android: {
        interstitial: (import.meta.env.VITE_ADMOB_ANDROID_INTERSTITIAL as string | undefined) ?? null,
        rewarded: (import.meta.env.VITE_ADMOB_ANDROID_REWARDED as string | undefined) ?? null,
      },
      ios: {
        interstitial: (import.meta.env.VITE_ADMOB_IOS_INTERSTITIAL as string | undefined) ?? null,
        rewarded: (import.meta.env.VITE_ADMOB_IOS_REWARDED as string | undefined) ?? null,
      },
    },
    /** Hedef kitle çocukları kapsamıyor varsayımıyla false. Hedef kitle kararı değişirse güncellenmeli (bkz. docs/store/privacy-and-compliance.md). */
    tagForChildDirectedTreatment: false,
    maxAdContentRating: 'General' as const,
    /** iOS'ta ATT istemi gösterilsin mi? Varsayılan: hayır. Hayır iken IDFA kullanılmaz, Info.plist'e NSUserTrackingUsageDescription eklenmez. */
    requestTrackingAuthorization: false,
  },

  purchases: {
    /** RevenueCat public SDK anahtarları (proje ayarlarından). null iken native mağaza "yapılandırılmadı" durumunda kalır. */
    revenueCatPublicKey: {
      android: (import.meta.env.VITE_RC_ANDROID_KEY as string | undefined) ?? null,
      ios: (import.meta.env.VITE_RC_IOS_KEY as string | undefined) ?? null,
    },
  },
};
