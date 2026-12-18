import { Blob, starPath } from '../../blob/blob';
import { buzz, initAudio, sfx } from '../../audio/sfx';
import { CATALOG, getSquishy } from '../../core/catalog';
import { ECONOMY } from '../../core/config';
import * as store from '../../core/store';
import type { Level, SquishyDef } from '../../core/types';
import { ICON } from '../../ui/icons';
import { btn, confetti, go, html, local, stage, type Screen } from '../../ui/kit';

export const GAME_ID = 'squish-pop';

const COLORS: SquishyDef['palette'][] = [
  { base: 'hsl(352 90% 62%)', shade: 'hsl(352 80% 44%)', highlight: 'hsl(352 100% 86%)' }, // red
  { base: 'hsl(208 95% 60%)', shade: 'hsl(212 85% 42%)', highlight: 'hsl(205 100% 86%)' }, // blue
  { base: 'hsl(46 100% 56%)', shade: 'hsl(38 95% 44%)', highlight: 'hsl(50 100% 86%)' },   // yellow
  { base: 'hsl(140 65% 50%)', shade: 'hsl(145 70% 34%)', highlight: 'hsl(130 90% 84%)' },  // green
  { base: 'hsl(275 80% 64%)', shade: 'hsl(275 65% 44%)', highlight: 'hsl(275 100% 88%)' } // purple
];

const LEVELS: Record<Level, { colors: number; colorsLate: number; count: number; speed: number; size: number; expected: number; switchEvery: number }> = {
  1: { colors: 2, colorsLate: 2, count: 6, speed: 38, size: 0.15, expected: 18, switchEvery: 0 },
  2: { colors: 3, colorsLate: 4, count: 8, speed: 58, size: 0.125, expected: 24, switchEvery: 0 },
  3: { colors: 5, colorsLate: 5, count: 10, speed: 74, size: 0.11, expected: 28, switchEvery: 15 }
};

interface Piece { blob: Blob; vx: number; vy: number; color: number; popT: number; }
interface Spark { x: number; y: number; vx: number; vy: number; t: number; col: string; r: number; star: boolean; }

const handImg = new Image();
handImg.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(ICON.hand.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '));

/** Squish Pop: tap squishies of the target color to squish them flat with a pop. */
export const squishPop: Screen = root => {
  const profile = store.active();
  if (!profile) { go('profiles'); return; }
  const level = store.levelFor(GAME_ID);
  const L = LEVELS[level];
  const demoKey = 'demo:' + GAME_ID;
  let demo = profile.unlocks.includes(demoKey) ? 0 : 3; // seconds of demo left

  // Pieces wear the shapes and faces of squishies the player owns, so the shelf matters here.
  const owned = Object.keys(profile.owned).map(getSquishy).filter((d): d is SquishyDef => !!d);
  const looks = owned.length ? owned : CATALOG.squishies.filter(s => s.series === 'sweet-shop' && s.tier === 'common');

  const wrap = html(`<div class="screen game">
    <div class="hud"><div class="target" aria-label="Tap this color"></div><div class="timebar"><i></i></div></div>
    <div class="field"></div>
    <div class="overlay pause-ov" hidden><div class="row"></div></div>
  </div>`);
  root.appendChild(wrap);
  const field = wrap.querySelector<HTMLElement>('.field')!;
  const targetEl = wrap.querySelector<HTMLElement>('.target')!;
  const timeFill = wrap.querySelector<HTMLElement>('.timebar i')!;
  const pauseOv = wrap.querySelector<HTMLElement>('.pause-ov')!;

  let paused = false, ended = false;
  const pauseBtn = btn(ICON.pause, 'Pause', 'icon-btn pause', () => { paused = true; pauseOv.hidden = false; });
  wrap.querySelector('.hud')!.prepend(pauseBtn);
  pauseOv.querySelector('.row')!.append(
    btn(ICON.play, 'Keep playing', 'primary pulse', () => { paused = false; pauseOv.hidden = true; }),
    btn(ICON.home, 'Stop and go home', 'secondary', () => finish(false))
  );

  let time = ECONOMY.roundSeconds, pops = 0, combo = 0, target = 0, switchT = L.switchEvery;
  let colorsNow = L.colors;
  const pieces: Piece[] = [];
  const sparks: Spark[] = [];
  let respawn: number[] = [];
  let W = 1, H = 1, R = 40;
  let demoPiece: Piece | null = null;

  const setTarget = (c: number) => {
    target = c;
    targetEl.style.setProperty('--c', COLORS[c].base);
    targetEl.classList.remove('bump'); void targetEl.offsetWidth; targetEl.classList.add('bump');
  };
  setTarget(Math.floor(Math.random() * colorsNow));

  const liveTargets = () => pieces.filter(p => p.popT < 0 && p.color === target).length;

  function spawn(fromEdge: boolean) {
    const want = liveTargets() < 2 || Math.random() < 0.42;
    let color = want ? target : Math.floor(Math.random() * colorsNow);
    if (!want && color === target && colorsNow > 1) color = (color + 1 + Math.floor(Math.random() * (colorsNow - 1))) % colorsNow;
    const look = looks[Math.floor(Math.random() * looks.length)];
    const r = R * (0.9 + Math.random() * 0.2);
    let x = r + Math.random() * (W - 2 * r), y = r + Math.random() * (H - 2 * r);
    for (let tries = 0; tries < 12 && pieces.some(p => Math.hypot(p.blob.x - x, p.blob.y - y) < (p.blob.r + r) * 1.05); tries++) {
      x = r + Math.random() * (W - 2 * r); y = r + Math.random() * (H - 2 * r);
    }
    const blob = new Blob({ ...look, tier: 'common' }, x, y, r, { palette: COLORS[color] });
    if (fromEdge) { blob.scale = 0.01; }
    const a = Math.random() * Math.PI * 2;
    pieces.push({ blob, vx: Math.cos(a) * L.speed, vy: Math.sin(a) * L.speed, color, popT: -1 });
  }

  const st = stage(field, (dt, s) => {
    const ctx = s.ctx;
    if (!paused && !ended) step(dt);
    for (const p of pieces) { p.blob.update(paused ? 0 : dt); p.blob.render(ctx); }
    for (const k of sparks) {
      ctx.globalAlpha = Math.max(0, Math.min(1, k.t * 2));
      ctx.fillStyle = k.col;
      if (k.star) { starPath(ctx, k.x, k.y, k.r, k.r * 0.45); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(k.x, k.y, k.r, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    if (demo > 0 && demoPiece) drawHand(ctx);
  }, s => {
    W = s.w; H = s.h;
    R = Math.max(30, Math.min(70, Math.min(W, H) * L.size + 6));
    for (const p of pieces) { p.blob.x = Math.min(W - p.blob.r, p.blob.x); p.blob.y = Math.min(H - p.blob.r, p.blob.y); }
    if (!pieces.length) for (let i = 0; i < L.count; i++) spawn(false);
  });

  function step(dt: number) {
    if (demo > 0) {
      demo -= dt;
      if (!demoPiece) demoPiece = pieces.find(p => p.color === target) ?? null;
      if (demoPiece && demo < 1 && demoPiece.popT < 0) popPiece(demoPiece, false);
      if (demo <= 0) { demo = 0; demoPiece = null; if (!profile!.unlocks.includes(demoKey)) { profile!.unlocks.push(demoKey); store.persist(); } }
    } else {
      time -= dt;
      timeFill.style.transform = `scaleX(${Math.max(0, time / ECONOMY.roundSeconds)})`;
      if (L.colorsLate > colorsNow && time < ECONOMY.roundSeconds / 2) colorsNow = L.colorsLate;
      if (L.switchEvery) {
        switchT -= dt;
        if (switchT <= 0) { switchT = L.switchEvery; let n = target; while (n === target) n = Math.floor(Math.random() * colorsNow); setTarget(n); sfx.chime(); }
      }
      if (time <= 0) { finish(true); return; }
    }
    for (const p of pieces) {
      const b = p.blob;
      if (b.scale < 1 && p.popT < 0) b.scale = Math.min(1, b.scale + dt * 4);
      if (p.popT >= 0) {
        p.popT += dt;
        if (p.popT > 0.16 && b.alpha === 1) burst(b.x, b.y, p);
        if (p.popT > 0.16) { b.scale += dt * 6; b.alpha = Math.max(0, b.alpha - dt * 8); }
        continue;
      }
      if (demo > 0 && p === demoPiece) continue;
      b.x += p.vx * dt; b.y += p.vy * dt;
      if (b.x < b.r) { b.x = b.r; p.vx = Math.abs(p.vx); b.poke(0.12); }
      if (b.x > W - b.r) { b.x = W - b.r; p.vx = -Math.abs(p.vx); b.poke(0.12); }
      if (b.y < b.r) { b.y = b.r; p.vy = Math.abs(p.vy); b.poke(0.12); }
      if (b.y > H - b.r) { b.y = H - b.r; p.vy = -Math.abs(p.vy); b.poke(0.12); }
    }
    for (let i = pieces.length - 1; i >= 0; i--) if (pieces[i].blob.alpha <= 0) { pieces.splice(i, 1); respawn.push(0.5); }
    respawn = respawn.map(t => t - dt);
    while (respawn.length && respawn[0] <= 0) { respawn.shift(); spawn(true); }
    for (const k of sparks) { k.t -= dt; k.x += k.vx * dt; k.y += k.vy * dt; k.vy += 300 * dt; }
    for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].t <= 0) sparks.splice(i, 1);
  }

  function burst(x: number, y: number, p: Piece) {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 220;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.5 + Math.random() * 0.3, col: COLORS[p.color].base, r: 3 + Math.random() * 5, star: false });
    }
    sfx.pop();
  }

  function sparkle(x: number, y: number) {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, v = 160 + Math.random() * 320;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, t: 0.8 + Math.random() * 0.4, col: ['#fff6a8', '#ffffff', '#ffd166', '#ff9ed1'][i % 4], r: 5 + Math.random() * 6, star: true });
    }
    sfx.sparkle();
  }

  function popPiece(p: Piece, count: boolean) {
    p.popT = 0;
    p.blob.press(p.blob.x, p.blob.y - p.blob.r * 0.2, 1); // squish flat
    sfx.squelch(p.blob.def.sound, 0.7);
    buzz(20);
    if (!count) return;
    pops++; combo++;
    if (combo % 3 === 0) sparkle(p.blob.x, p.blob.y);
  }

  function drawHand(ctx: CanvasRenderingContext2D) {
    if (!demoPiece) return;
    const k = Math.min(1, (3 - demo) / 1.6);
    const ease = 1 - (1 - k) ** 3;
    const sx = W * 0.85, sy = H * 0.95;
    const x = sx + (demoPiece.blob.x - sx) * ease, y = sy + (demoPiece.blob.y - sy) * ease;
    const press = demo < 1.2 && demo > 0.8 ? 0.85 : 1;
    const size = 72 * press;
    ctx.globalAlpha = Math.min(1, demo * 2);
    if (handImg.complete) ctx.drawImage(handImg, x - size * 0.35, y - size * 0.05, size, size);
    ctx.globalAlpha = 1;
  }

  st.canvas.addEventListener('pointerdown', e => {
    initAudio();
    if (paused || ended || demo > 0) return;
    const { x, y } = local(e, st.canvas);
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i];
      if (p.popT >= 0 || !p.blob.contains(x, y, 1.25)) continue;
      if (p.color === target) popPiece(p, true);
      else { p.blob.wobble(1.2); sfx.giggle(); buzz([8, 40, 8]); combo = 0; }
      return;
    }
  });

  function finish(completed: boolean) {
    if (ended) return;
    ended = true;
    const perf = Math.min(1, pops / L.expected);
    const goo = store.finishRound(GAME_ID, perf, completed);
    if (completed) { confetti(root); sfx.fanfare(); }
    setTimeout(() => go('results', { goo, pops }), completed ? 1200 : 0);
  }

  const onHide = () => { if (document.hidden && !ended) { paused = true; pauseOv.hidden = false; } };
  document.addEventListener('visibilitychange', onHide);
  return () => { st.stop(); document.removeEventListener('visibilitychange', onHide); };
};
