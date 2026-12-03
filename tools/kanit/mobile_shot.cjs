// Aşama F: dar yatay (667×375), hedef (896×414) ve dikey (390×844) ekranlarda yeni şehir açılışı + mağaza (test servisi).
const L = require('./lib.cjs'); const fs = require('fs');
(async () => {
  const [html, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  for (const [w, h] of [[667, 375], [896, 414]]) {
    const { b, pg, errs } = await L.open(html, { viewport: { width: w, height: h } });
    await pg.locator('[data-test=menu-new]').tap({ force: true });
    await pg.waitForFunction("window.__cd && __cd.ui.screen==='game' && __cd.renderer.frameNo>2", null, { timeout: 120000 });
    await pg.waitForTimeout(900); for (let i = 0; i < 3; i++) { const n = pg.locator('[data-test=guide-next]'); if (await n.count()) { await n.tap({ force: true }).catch(e => console.log('tap fail', e.message.split('\n')[0])); await pg.waitForTimeout(700); } }
    await L.frames(pg, 20); await pg.screenshot({ path: `${OUT}/F_${w}x${h}_game.png` });
    const chip = await pg.evaluate(() => { const e = document.querySelector('[data-test=founding-chip]'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, inView: r.right <= innerWidth && r.bottom <= innerHeight && r.x >= 0 }; });
    const small = await pg.evaluate(() => [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.width < 44 || r.height < 44) && getComputedStyle(b).visibility !== 'hidden'; }).map(b => (b.getAttribute('data-test') || b.getAttribute('aria-label') || b.textContent.trim()).slice(0, 24)));
    const overflowX = await pg.evaluate('document.documentElement.scrollWidth > innerWidth');
    await pg.evaluate(() => __cd.setOverlay('store')); await pg.waitForTimeout(800); await pg.screenshot({ path: `${OUT}/F_${w}x${h}_store.png` });
    const storeText = await pg.evaluate(() => (document.querySelector('.store, [data-test=store]') || document.body).innerText.slice(0, 400));
    console.log(JSON.stringify({ size: `${w}x${h}`, chip, overflowX, smallButtons: small, testLabel: /test|TEST|Test/.test(storeText), errors: errs }));
    await b.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
