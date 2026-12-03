/**
 * Derleme profili (v1.9). Üç ayrı yapılandırma:
 *  - dev  : `npm run dev`. Tanılama paneli, test mağazası, geliştirici kontrolleri açık.
 *  - test : tarayıcı demosu, kapalı test ve iç dağıtım derlemeleri (`--mode single`, `--mode test`).
 *           Google TEST reklam birimleri ve tarayıcıda açıkça etiketli test mağazası kullanılabilir.
 *  - prod : mağaza derlemesi (`--mode prod`, .env.prod). Test mağazası, tanılama paneli, `?debug` erişimi ve
 *           geliştirici kontrolleri derlemeye girmez; test reklam kimliği ile çalışmaz (reklam kapatılır ve
 *           `npm run release:check -- --profile=prod` derlemeden önce hata verir).
 */
export type BuildProfile = 'dev' | 'test' | 'prod';

const raw = (import.meta.env.VITE_BUILD_PROFILE as string | undefined) ?? '';
export const BUILD_PROFILE: BuildProfile = import.meta.env.DEV ? 'dev' : raw === 'prod' ? 'prod' : 'test';
export const IS_PROD = BUILD_PROFILE === 'prod';
/** Test mağazası, tanılama ve otomasyon kancaları yalnızca prod DIŞINDA. */
export const DEV_TOOLS_ALLOWED = !IS_PROD;
