# DEVAM — kaldığın yer

- **Son çalışan sürüm:** 3.40.2 (build 53) · ana menü başlığı Baloo 2 · önceki: 3.40.1 telefona kurulum (ana ekran ikonu C · Depo, `docs/oyun/NASIL_DENENIR.md`) · önceki: 3.40.0 (build 51) · TASARIM-1 Design Pack V1: ürün/mahsul görselleri, 19 paket ikonu, uygulama ikonu C · Depo seçildi (Android/iOS üretildi) (`docs/ikon/vitrin.png`) · `docs/sprints/SP-Q_3.40.0_TASARIM1_DESIGN_PACK.md` · önceki: 3.39.0 IKON-1 `docs/sprints/SP-P_3.39.0_IKON1_IKON_SEMBOL.md` · önceki: 3.38.0 UI-3 `docs/sprints/SP-O_3.38.0_UI3_SOZLESME_FILO_KARTLARI.md` · önceki: 3.37.0 CANLI-1 `docs/sprints/SP-N_3.37.0_CANLI1_GUNLUK_RITIM.md` · önceki: 3.36.0 SOS-1 paylaşım + fotoğraf modu · A→F + G liman + H Artie + I tarla görünümü + J oyuncu tarlaları + K arayüz düzeni + L UI-2 seçim kartı + M SOS-1 · HTML `teslim/CargoDistrict_3.40.2.html` ve `docs/oyun/index.html`
- **Kalan aşamalar ve sprintler:** `docs/KALAN_GELISTIRME_PLANI.md` (4 aşama, S1–S16 + büyüme)
- **Ürün yol haritası:** `docs/arastirma/RAKIP_ANALIZI_VE_GELISTIRME_PAKETI.md` (24 modül; sıra: UI-2 ✓ → SOS-1 ✓ → CANLI-1 ✓ → UI-3 ✓ → IKON-1 ✓ → TASARIM-1 ✓ → AYAR-1 (+KAYIT-1) → LOJ-1 → LOJ-2 → ADIL-1 → ERI-1 (+MOD-1) → EKO-1 → MENU-1 …) · Shipping Manager analizi: `docs/arastirma/SHIPPING_MANAGER_ANALIZI_VE_GELISTIRME_RAPORU.md`
- **Özet ve kabul tablosu:** `docs/sprints/FINAL_3.24-3.29.md` · aşama kayıtları `docs/sprints/SP-A … SP-F` · indeks `docs/INDEX.md`
- **Kaynak talimat:** Cargo_District_Claude_Code_Master_Brief_TR.md · kurallar `AGENTS.md`
- **Kontrol:** `npm ci && npm run typecheck && npx vitest run && npm run build:single`
- **Kanıt betikleri:** `tools/kanit/*.cjs` (Node Playwright; `lib.cjs` yanında çalıştır)

## Sıradaki iş (öncelik sırası)
0. Geliştirme paketi sırası: **AYAR-1 (+KAYIT-1)** → LOJ-1 hat karnesi → LOJ-2 "bunu hat yap" → ADIL-1 → ERI-1 (+MOD-1 Rahat/Usta) → EKO-1 … (CANLI-1, UI-3, IKON-1, TASARIM-1 bitti ve Unity'ye aktarıldı: `docs/sprints/SP-R_UNITY_3.40.2_AKTARIM.md`; Unity projesi web 3.40.2 seviyesinde, Unity Editor'de henüz açılmadı). LOJ-1 + MOD-1 birlikte SAVE_VERSION 16 getirir. (`docs/arastirma/`). SOS-1 bitti: `docs/sprints/SP-M_3.36.0_SOS1_PAYLASIM_FOTO.md` (yerel uygulamada görsel paylaşımı için Capacitor Share/Filesystem eklentisi açık iş).
0b. CD Studio aracı için GPT istemi: `docs/araclar/GPT_PROMPT_CD_STUDIO.md` (kullanıcı ayrı sohbette yaptıracak).
1. Telefonda dene ve ölç (PERF-324-01): `tools/kanit/perf.cjs` ile aynı sahne. Düşük kalitede sade deniz 3.30'da var; yüksek kalite hâlâ ölçülmedi.
2. Bayat Python e2e paketlerini kuruluş akışına uyarla (QA-324-E2E).
3. Gece kıyı köyü pencere ışıkları (E riski).
4. Artie'ye ses: satır başına ses dosyası + kartta hoparlör düğmesi (kullanıcı sağlayacak).
5. Tarım: diğer traktör tipleri, tarla dengesi, ham gıdanın şehirde işlenmesi.
6. Liman sonrası: liman görevi/öğretici ipucu, ikinci ürün karışık yük (şimdilik tek ürün/sefer).
