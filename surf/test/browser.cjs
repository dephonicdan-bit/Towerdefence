// node surf/test/browser.cjs <folder for screenshots> [menus|course]
// Uses the real page on an emulated iPhone: every menu and the shop, or a full run of the course.
const { chromium, devices } = require('playwright');
const assert = require('assert/strict'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = process.argv[2] || '/tmp', only = process.argv[3];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const server = http.createServer((q, s) => {
  const f = path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(s);
});
let browser;
async function open(save) {
  const { defaultBrowserType, ...phone } = devices['iPhone 13'];
  const ctx = await browser.newContext({ ...phone, deviceScaleFactor: 1 }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/googleapis|gstatic/, r => r.abort());
  if (save) await page.addInitScript(s => { if (!localStorage.getItem('surf-save')) localStorage.setItem('surf-save', s); }, JSON.stringify(save));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction('window.surf && surf.ready');
  // the software renderer is slow, so stop the loop and draw only the frames that are looked at
  await page.evaluate(() => surf.stop());
  const shot = async name => { await page.evaluate(() => { for (let i = 0; i < 4; i++) surf.advance(0.3); }); await page.screenshot({ path: `${out}/${name}.png` }); };
  return { ctx, page, errors, shot };
}
const go = id => `.sheet:not([hidden]) [data-go=${id}]`;

async function menus() {
  const { page, errors, shot } = await open({ coins: 450 });
  await shot('menu');
  await page.tap(go('shop')); await shot('shop-characters');
  await page.tap('[data-id=tyson]'); await shot('shop-tyson'); await page.tap('[data-id=claudia]'); await shot('shop-claudia'); await page.evaluate(() => document.querySelector('[data-id=cynthia]').click()); await shot('shop-cynthia');
  await page.tap('[data-tab=weapons]'); await page.tap('[data-id=axe]'); await shot('shop-axe');
  await page.tap('#buy'); assert.equal(await page.textContent('#buy'), 'In use');
  await page.tap('[data-id=katana]'); await shot('shop-katana'); assert.equal(await page.isDisabled('#buy'), true);
  await page.evaluate(() => document.querySelector('[data-id=saber]').click()); await shot('shop-saber');
  await page.tap(go('menu')); await page.tap(go('settings')); await page.tap('#behind');
  await page.fill('#sensitivity', '80'); await shot('settings');
  await page.tap(go('menu')); await page.tap(go('audio')); await page.fill('#music', '20'); await shot('audio');
  await page.reload(); await page.waitForFunction('window.surf && surf.ready');
  const s = await page.evaluate(() => surf.save);
  assert.deepEqual([s.coins, s.using.weapons, s.settings.behind, s.settings.sensitivity, s.settings.music], [250, 'axe', true, 80, 20], 'everything is remembered');
  await page.evaluate(() => surf.stop());
  await page.setViewportSize({ width: 844, height: 390 }); await shot('menu-wide');
  await page.tap(go('shop')); await shot('shop-wide');
  for (const sel of ['#buy', '[data-id=rider]']) { const b = await page.locator(sel).boundingBox(); assert(b.y >= 0 && b.y + b.height <= 390, sel + ' fits a sideways phone'); }
  assert.deepEqual(errors, []); console.log('menus ok');
}

async function courseRun() {
  const { ctx, page, errors, shot } = await open();
  await page.tap(go('play'));
  const cdp = await ctx.newCDPSession(page), at = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 600 }] });
  await at('touchStart', 200); await at('touchMove', 240); await page.evaluate(() => { for (let i = 0; i < 20; i++) surf.advance(1 / 60); });
  const knob = await page.evaluate(() => document.getElementById('knob').style.transform); await at('touchEnd', 0);
  assert(parseFloat(knob.slice(11)) > 20, 'drag steers: ' + knob);
  await page.tap('[data-go=pause]'); await shot('paused'); await page.tap(go('resume'));
  await page.tap('#tools [data-go=play]');
  const run = async (until, name) => {
    const r = await page.evaluate(async until => {
      const { steerFor } = await import('/test/bot.mjs');
      while (surf.state === 'run' && surf.player.time < until) { surf.quiet = until - surf.player.time > 0.2; surf.setSteer(steerFor(surf.player, surf.course, 7, 0.1)); surf.advance(1 / 60); }
      surf.quiet = false;
      return { t: surf.player.time, falls: surf.player.falls, state: surf.state, coins: surf.save.coins };
    }, until);
    if (name) await page.screenshot({ path: `${out}/${name}.png` }); return r;
  };
  const looks = [['rider', 'knife'], ['tyson', 'axe'], ['claudia', 'katana'], ['cynthia', 'saber']];
  for (const [i, [who, what]] of looks.entries()) {
    await page.evaluate(l => { surf.save.using = { characters: l[0], weapons: l[1] }; surf.equip(); }, [who, what]);
    await run(2 + i * 0.8, 'play-' + who);
    await page.evaluate(() => { surf.set.behind = true; surf.advance(1 / 60); }); await page.screenshot({ path: `${out}/behind-${who}.png` }); await page.evaluate(() => { surf.set.behind = false; });
  }
  for (const name of await page.evaluate(() => surf.hands.tricks)) {
    await page.evaluate(n => { surf.hands.play(n); }, name); await run(await page.evaluate(() => surf.player.time) + 0.45, 'trick-' + name);
  }
  const end = await run(200); await page.waitForTimeout(800); await shot('result');
  assert.equal(end.state, 'done'); assert(end.coins >= 50); assert.deepEqual(errors, []);
  console.log('course ok', end);
}
(async () => {
  await new Promise(r => server.listen(0, r)); browser = await chromium.launch();
  if (only !== 'course') await menus();
  if (only !== 'menus') await courseRun();
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
