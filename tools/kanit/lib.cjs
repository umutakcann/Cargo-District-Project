const { chromium } = require('playwright');
const path = require('path');
exports.open = async (html, opts = {}) => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: opts.viewport || { width: 896, height: 414 }, deviceScaleFactor: opts.dpr || 1, isMobile: true, hasTouch: true, locale: opts.locale || 'tr-TR' });
  const pg = await ctx.newPage();
  if (opts.keepGuide !== false) await pg.addInitScript('window.__keepGuide = true;');
  const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await pg.goto('file://' + path.resolve(html) + '?debug=1');
  await pg.waitForSelector('[data-test=menu-new]', { timeout: 120000 });
  return { b, ctx, pg, errs };
};
exports.frames = async (pg, n) => { const f0 = await pg.evaluate('__cd.renderer.frameNo'); await pg.waitForFunction(`__cd.renderer.frameNo >= ${f0 + n}`, null, { timeout: 120000 }); };
