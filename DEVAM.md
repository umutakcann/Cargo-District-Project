# DEVAM — kaldığın yer

- **Son çalışan sürüm:** 3.28.0 (build 38) · Aşama E (Atmosfer) tamam · HTML `teslim/CargoDistrict_3.28.0.html`
- **Sıradaki:** Aşama F · Mağaza ve mobil aday. Ayrıntı: `docs/sprints/SP-E_3.28.0_ATMOSFER.md` → Devir kaydı.
- **Kaynak talimat:** Cargo_District_Claude_Code_Master_Brief_TR.md (A→F). Kurallar: `AGENTS.md`. İndeks: `docs/INDEX.md`.
- **Kontrol:** `npm ci && npm run typecheck && npx vitest run && npm run build:single`
- **Oynanış kanıtı:** `node tools/kanit/founding_play.cjs dist-single/index.html <çıktı-dizini>` (Playwright; yol ucu `toolTap` kısayolu)
- **Açık riskler:** PERF-324-01 (deniz gölgelendiricisi cihazda ölçülmedi), QA-324-E2E (eski Python e2e paketleri 3.19'dan beri bayat), fiziksel cihaz yok.
