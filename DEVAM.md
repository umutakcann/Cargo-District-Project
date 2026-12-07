# DEVAM — kaldığın yer

- **Son çalışan sürüm:** 3.35.1 (build 46) · telefon geri bildirimi: rehber oku + bulut gölgesi · · A→F + G liman + H Artie + I tarla görünümü + J oyuncu tarlaları + K arayüz düzeni + L UI-2 seçim kartı · HTML `teslim/CargoDistrict_3.35.1.html`
- **Ürün yol haritası:** `docs/arastirma/RAKIP_ANALIZI_VE_GELISTIRME_PAKETI.md` (18 modül; sıra: UI-2 ✓ → SOS-1 → CANLI-1 → UI-3 …)
- **Özet ve kabul tablosu:** `docs/sprints/FINAL_3.24-3.29.md` · aşama kayıtları `docs/sprints/SP-A … SP-F` · indeks `docs/INDEX.md`
- **Kaynak talimat:** Cargo_District_Claude_Code_Master_Brief_TR.md · kurallar `AGENTS.md`
- **Kontrol:** `npm ci && npm run typecheck && npx vitest run && npm run build:single`
- **Kanıt betikleri:** `tools/kanit/*.cjs` (Node Playwright; `lib.cjs` yanında çalıştır)

## Sıradaki iş (öncelik sırası)
0. Geliştirme paketi sırası: **SOS-1** (Günün Rotası paylaşım kartı + fotoğraf modu), CANLI-1, UI-3 … (`docs/arastirma/`). UI-2 bitti: `docs/sprints/SP-L_3.35.0_UI2_SECIM_KARTI.md`.
1. Telefonda dene ve ölç (PERF-324-01): `tools/kanit/perf.cjs` ile aynı sahne. Düşük kalitede sade deniz 3.30'da var; yüksek kalite hâlâ ölçülmedi.
2. Bayat Python e2e paketlerini kuruluş akışına uyarla (QA-324-E2E).
3. Gece kıyı köyü pencere ışıkları (E riski).
4. Artie'ye ses: satır başına ses dosyası + kartta hoparlör düğmesi (kullanıcı sağlayacak).
5. Tarım: diğer traktör tipleri, tarla dengesi, ham gıdanın şehirde işlenmesi.
6. Liman sonrası: liman görevi/öğretici ipucu, ikinci ürün karışık yük (şimdilik tek ürün/sefer).
