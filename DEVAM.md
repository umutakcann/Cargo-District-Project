# DEVAM — kaldığın yer

- **Son çalışan sürüm:** 3.24.0 (build 34) · Aşama A (Kuruluş) tamam · commit `git log -1` · HTML `teslim/CargoDistrict_3.24.0.html`
- **Sıradaki:** Aşama B · Yaşayan depo (UI-10/11/12). Ayrıntı: `docs/sprints/SP-A_3.24.0_KURULUS.md` → "İlk sonraki iş".
- **Kaynak talimat:** Cargo_District_Claude_Code_Master_Brief_TR.md (A→F). Kurallar: `AGENTS.md`. İndeks: `docs/INDEX.md`.
- **Kontrol:** `npm ci && npm run typecheck && npx vitest run && npm run build:single`
- **Oynanış kanıtı:** `node tools/kanit/founding_play.cjs dist-single/index.html <çıktı-dizini>` (Playwright; yol ucu `toolTap` kısayolu)
- **Açık riskler:** PERF-324-01 (deniz gölgelendiricisi cihazda ölçülmedi), QA-324-E2E (eski Python e2e paketleri 3.19'dan beri bayat), fiziksel cihaz yok.
