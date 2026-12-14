# Claude Code — Cargo District integration brief

Read `docs/STYLE_GUIDE.md` and `manifest.json` first. Inspect the existing game's AGENTS.md, DEVAM.md, project structure and asset import conventions before changing anything. This ZIP is an art asset handoff, not a standalone game.

## Implementation
1. Identify the active engine, current sprint and UI architecture. Preserve existing gameplay, saves, economy and tutorial behavior.
2. Copy assets into the project's existing art hierarchy. For Unity, suggested root: Assets/CargoDistrict/Art/ with AppIcons, Items and UI/Icons subfolders. Do not overwrite unrelated assets; retain GUIDs of existing assets where feasible.
3. Import item PNGs as sprites with alpha, appropriate UI filtering, and no unnecessary mipmaps for fixed UI use. Evaluate atlas packing and compression on target devices. Bind icons by stable item IDs: raw_food, processed_food, goods, materials, wheat, corn, sunflower, olive.
4. Use SVGs via a compatible vector importer; if currentColor is unsupported, use #FFF5DC in derived import copies, or rasterize at suitable resolution without modifying source SVGs. Keep selected/disabled states controlled by the UI theme. Match existing controls and actions, not just their labels.
5. Present the three app icon variants for selection; do not change the release icon without approval. A is a possible default for testing only.
6. Apply the navy/cream/turquoise palette consistently; preserve functional labels as real UI text. Do not copy real brand imagery or imitate another game. Future assets should follow the style guide, including terracotta roofs.
7. Test landscape layout, safe areas, touch targets, contrast, grayscale and 24/32/48 px readability. Verify tutorial overlay does not block road placement, and that pause/play/speed controls keep their existing behavior.
8. Run existing build/tests; report actual results, modified files, screenshots and remaining issues. Do not claim production deployment or tests that did not run.

Do not regenerate or discard these assets without approval. Keep source PNG and SVG originals. Deliver integration as a scoped change, not a wholesale rewrite.
