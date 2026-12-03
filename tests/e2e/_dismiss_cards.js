// 2.8 test bakımı (KISAYOL, açıkça işaretli): 2.0.1'den beri hedef/seviye/gün kartı açıkken arka plan HUD'u ve harita
// girişi bilinçli olarak kilitlenir. 2.0.1 öncesi yazılmış akış paketleri bu kartları beklemediği için takılıyordu.
// Bu betik kart göründüğünde onu oyuncu adına değil, sistem kapatmasıyla (byPlayer=false: geçiş reklamı fırsatı doğmaz)
// kapatır. Kartların kendisi, sıralaması ve menü/engelleme etkileşimi ui_blocking.py'de bu betik OLMADAN test edilir.
// 3.8 KISAYOL (açıkça işaretli): rehber karakter (tanışma + karartmalı yönlendirme) eski akış paketlerinin dokunuşlarını
// engeller. Bu betik rehberi oyuncunun "Öğreticiyi geç" ile kapatacağı duruma getirir (bölüm bayrağı guideOff).
// Rehberin kendisi tests/e2e/guide_v38.py'de bu kısayol OLMADAN test edilir (window.__keepGuide = true).
(() => {
  window.__dismissedCards = [];
  setInterval(() => {
    const g = window.__cd;
    if (window.__keepGuide || !g || !g.sim || !g.ui) return;
    let changed = false;
    if (g.ui.guideIntro != null) { g.ui.guideIntro = null; g.ui.paused = false; changed = true; }
    const f = g.sim.state.chapter && g.sim.state.chapter.flags;
    if (f && !f.includes('guideOff')) { f.push('guideOff'); changed = true; }
    if (changed) g.bump();
  }, 100);
  setInterval(() => {
    const g = window.__cd;
    if (!g || !g.ui || !g.ui.cards || !g.ui.cards.length) return;
    for (const c of [...g.ui.cards]) { window.__dismissedCards.push(c.kind); g.dismissCard(c.id, false); }
    g.bump();
  }, 120);
})();
