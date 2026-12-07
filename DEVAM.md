# DEVAM — kaldığın yer

- **Son çalışan sürüm:** 3.34.0 (build 44) · A→F + G liman + H Artie + I tarla görünümü + J oyuncu tarlaları + K arayüz düzeni · HTML `teslim/CargoDistrict_3.34.0.html`
- **Özet ve kabul tablosu:** `docs/sprints/FINAL_3.24-3.29.md` · aşama kayıtları `docs/sprints/SP-A … SP-F` · indeks `docs/INDEX.md`
- **Kaynak talimat:** Cargo_District_Claude_Code_Master_Brief_TR.md · kurallar `AGENTS.md`
- **Kontrol:** `npm ci && npm run typecheck && npx vitest run && npm run build:single`
- **Kanıt betikleri:** `tools/kanit/*.cjs` (Node Playwright; `lib.cjs` yanında çalıştır)

## Sıradaki iş (öncelik sırası)
0. Arayüz sprintleri UI-2…UI-6 (`docs/sprints/SP-K_3.34.0_ARAYUZ.md` sonu).
1. Telefonda dene ve ölç (PERF-324-01): `tools/kanit/perf.cjs` ile aynı sahne. Düşük kalitede sade deniz 3.30'da var; yüksek kalite hâlâ ölçülmedi.
2. Bayat Python e2e paketlerini kuruluş akışına uyarla (QA-324-E2E).
3. Gece kıyı köyü pencere ışıkları (E riski).
4. Artie'ye ses: satır başına ses dosyası + kartta hoparlör düğmesi (kullanıcı sağlayacak).
5. Tarım: diğer traktör tipleri, tarla dengesi, ham gıdanın şehirde işlenmesi.
6. Liman sonrası: liman görevi/öğretici ipucu, ikinci ürün karışık yük (şimdilik tek ürün/sefer).
