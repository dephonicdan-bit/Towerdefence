// node surf/test/browser.cjs <folder for screenshots>  Plays the real page on an emulated iPhone.
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = process.argv[2] || '/tmp';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const server = http.createServer((q, s) => {
  const f = path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(s);
});
(async () => {
  await new Promise(r => server.listen(0, r));
  const { defaultBrowserType, ...phone } = devices['iPhone 13'];
  const b = await chromium.launch(), ctx = await b.newContext({ ...phone, deviceScaleFactor: 1 }), page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/googleapis|gstatic/, r => r.abort());
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction('window.surf'); await page.screenshot({ path: `${out}/menu.png` });
  await page.tap('#start');
  // a real drag must steer
  const cdp = await ctx.newCDPSession(page), at = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 600 }] });
  await at('touchStart', 200); await at('touchMove', 240); await page.waitForTimeout(300);
  const knob = await page.evaluate(() => document.getElementById('knob').style.transform);
  await at('touchEnd', 0);
  if (!(parseFloat(knob.slice(11)) > 20)) throw new Error('drag did not steer: ' + knob);
  // then let the test player finish the course, one frame at a time
  await page.evaluate(() => surf.stop()); await page.tap('#restart');
  const run = async (until, name) => {
    const r = await page.evaluate(async until => {
      const { steerFor } = await import('/test/bot.mjs');
      while (surf.state === 'run' && surf.player.time < until) {
        surf.setSteer(steerFor(surf.player, surf.course, 7, 0.1));
        const sim = 1 / 60; surf.advance(sim);
      }
      return { t: surf.player.time, falls: surf.player.falls, state: surf.state };
    }, until);
    await page.screenshot({ path: `${out}/${name}.png` }); return r;
  };
  for (const t of (process.argv[3] || '2,4.2,9,20').split(',')) await run(+t, 't' + t);
  // freeze each knife trick part way through
  for (const name of await page.evaluate(() => surf.hands.tricks)) {
    await page.evaluate(n => { surf.hands.play(n); }, name);
    const t = await page.evaluate(() => surf.player.time);
    await run(t + 0.45, 'trick-' + name);
  }
  await page.tap('#camera'); await run(23, 'chase'); await page.tap('#camera');
  await page.setViewportSize({ width: 844, height: 390 }); await run(27, 'landscape');
  await page.setViewportSize({ width: 390, height: 844 });
  const end = await run(200, 'end'); await page.waitForTimeout(800); await page.screenshot({ path: `${out}/result.png` });
  console.log(end, 'errors:', errors);
  await b.close(); server.close();
  if (end.state !== 'done' || errors.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
