# DEVAM — kaldığın yer

- **Son çalışan sürüm:** 3.29.0 (build 39) · A→F aşamaları tamam · HTML `teslim/CargoDistrict_3.29.0.html`
- **Özet ve kabul tablosu:** `docs/sprints/FINAL_3.24-3.29.md` · aşama kayıtları `docs/sprints/SP-A … SP-F` · indeks `docs/INDEX.md`
- **Kaynak talimat:** Cargo_District_Claude_Code_Master_Brief_TR.md · kurallar `AGENTS.md`
- **Kontrol:** `npm ci && npm run typecheck && npx vitest run && npm run build:single`
- **Kanıt betikleri:** `tools/kanit/*.cjs` (Node Playwright; `lib.cjs` yanında çalıştır)

## Sıradaki iş (öncelik sırası)
1. iPhone 11 yatayda ölç (PERF-324-01): `tools/kanit/perf.cjs` ile aynı sahne; 30 FPS altıysa düşük kalitede batı denizini sade malzemeye geçir (`worldRenderer.buildWestCoast`, `water.makeSea`).
2. Liman zinciri (UI-16): kamyon → rıhtım deposu → gemi; iskele `WEST_QUAY`. Hava akışını (`logistics.ts`) model al ama kara hattını kopyalama.
3. Bayat Python e2e paketlerini kuruluş akışına uyarla (QA-324-E2E).
4. Gece kıyı köyü pencere ışıkları (E riski).
