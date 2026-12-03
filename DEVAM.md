# DEVAM — kaldığın yer

- **Son çalışan sürüm:** 3.27.0 (build 37) · Aşama D (Bölgesel lojistik) tamam · HTML `teslim/CargoDistrict_3.27.0.html`
- **Sıradaki:** Aşama E · Atmosfer. Ayrıntı: `docs/sprints/SP-D_3.27.0_BOLGESEL.md` → Devir kaydı. Liman zinciri ertelendi.
- **Kaynak talimat:** Cargo_District_Claude_Code_Master_Brief_TR.md (A→F). Kurallar: `AGENTS.md`. İndeks: `docs/INDEX.md`.
- **Kontrol:** `npm ci && npm run typecheck && npx vitest run && npm run build:single`
- **Oynanış kanıtı:** `node tools/kanit/founding_play.cjs dist-single/index.html <çıktı-dizini>` (Playwright; yol ucu `toolTap` kısayolu)
- **Açık riskler:** PERF-324-01 (deniz gölgelendiricisi cihazda ölçülmedi), QA-324-E2E (eski Python e2e paketleri 3.19'dan beri bayat), fiziksel cihaz yok.
