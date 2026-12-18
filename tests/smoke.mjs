// Playwright smoke test at a phone viewport: new profile → welcome box → shelf → Squish Pop → results.
// Run after `npm run build`:  npm run smoke   (SHOTS=dir to save screenshots)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';

const PORT = 4178;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
const shots = process.env.SHOTS;
let failed = false;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) failed = true; };

try {
  for (let i = 0; i < 50; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await wait(200); } }
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [], external = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith(`http://localhost:${PORT}`) && !r.url().startsWith('data:')) external.push(r.url()); });
  const shot = async n => shots && page.screenshot({ path: `${shots}/${n}.png` });

  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForSelector('.new-profile');
  await shot('01-new-profile');
  await page.click('button[aria-label="Done"]');
  await page.waitForSelector('.home');
  check(await page.locator('.big-btn.boxes.ready').count() === 1, 'welcome gift box glows on home');
  await shot('02-home');

  await page.click('button[aria-label="Boxes"]');
  await page.waitForSelector('.box-tile');
  check(await page.locator('.box-tile').count() === 4, 'four series boxes');
  await page.click('button[aria-label="Odds"] >> nth=0');
  check(await page.locator('.odds-row').count() === 4, 'odds card shows 4 tiers');
  await shot('03-odds');
  await page.click('.card.odds button');
  await page.click('.box-btn >> nth=0');
  await page.waitForSelector('.opening');
  await wait(900);
  const box = await page.locator('.opening canvas').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height * 0.6;
  for (let i = 0; i < 3; i++) { await page.mouse.click(cx, cy); await wait(250); }
  await shot('04-box');
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy - 120, { steps: 5 }); await page.mouse.up();
  await page.waitForSelector('.name-card', { timeout: 6000 });
  check(await page.locator('.name-card .sticker').count() === 1, 'first squishy is NEW');
  await wait(400);
  await shot('05-reveal');

  await page.click('button[aria-label="Shelf"]');
  await page.waitForSelector('.series');
  await wait(300);
  await shot('06-shelf');
  // Long-press the owned squishy (the only colored one) to open its card, then Free Squish.
  const wood = await page.locator('.wood >> nth=0').boundingBox();
  let opened = false;
  for (const sid of ['sweet-shop', 'critter-club', 'space-goo', 'glow-lab']) {
    const idx = ['sweet-shop', 'critter-club', 'space-goo', 'glow-lab'].indexOf(sid);
    const w = await page.locator(`.wood >> nth=${idx}`).boundingBox();
    for (let i = 0; i < 9 && !opened; i++) {
      const col = i % 3, row = Math.floor(i / 3), cw = w.width / 3, rh = Math.min(130, cw * 1.1);
      await page.mouse.move(w.x + (col + 0.5) * cw, w.y + row * rh + rh * 0.55);
      await page.mouse.down(); await wait(650); await page.mouse.up();
      opened = await page.locator('.squishy-card').count() > 0;
    }
    if (opened) break;
  }
  void wood;
  check(opened, 'long-press opens the squishy card');
  if (opened) {
    await page.click('button[aria-label="Squish it!"]');
    await page.waitForSelector('.free-squish');
    const fs = await page.locator('.free-squish canvas').boundingBox();
    await page.mouse.move(fs.x + fs.width / 2, fs.y + fs.height / 2); await page.mouse.down();
    await page.mouse.move(fs.x + fs.width / 2 + 120, fs.y + fs.height / 2, { steps: 6 });
    await wait(150); await shot('06b-free-squish'); await page.mouse.up();
    await page.click('button[aria-label="Back"]');
    await page.waitForSelector('.shelf');
  }
  await page.click('button[aria-label="Back"]');

  await page.click('button[aria-label="Play"]');
  await page.waitForSelector('.game');
  await wait(3600); // demo
  const f = await page.locator('.game canvas').boundingBox();
  for (let i = 0; i < 12; i++) { await page.mouse.click(f.x + Math.random() * f.width, f.y + Math.random() * f.height); await wait(80); }
  await shot('07-game');
  await page.click('button[aria-label="Pause"]');
  await page.click('button[aria-label="Stop and go home"]');
  await page.waitForSelector('.results');
  check((await page.textContent('.earned')).includes('+10'), 'quitting early still pays 10 goo');
  await wait(1500);
  await shot('08-results');

  // Reload: the save persists.
  await page.reload();
  await page.waitForSelector('.profiles .face');
  check(await page.locator('.profiles .face:not(.add)').count() === 1, 'profile survives reload');
  await page.click('.profiles .face:not(.add)');
  await page.waitForSelector('.home');
  check((await page.textContent('.jar .num')).trim() === '10', 'goo survives reload');

  check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  check(external.length === 0, 'no requests off the app origin' + (external.length ? ': ' + external.join(', ') : ''));
  await browser.close();
} catch (e) {
  console.error(e); failed = true;
} finally {
  server.kill();
}
process.exit(failed ? 1 : 0);
