import { Blob, starPath } from '../../blob/blob';
import { buzz, initAudio, sfx } from '../../audio/sfx';
import { getSeries, getSquishy } from '../../core/catalog';
import { TIER_COLORS } from '../../core/config';
import { canOpenBox } from '../../core/economy';
import * as store from '../../core/store';
import type { SquishyDef } from '../../core/types';
import { ICON } from '../icons';
import { btn, confetti, go, html, local, stage, type Screen } from '../kit';
import { boxArt } from './boxes';
import { escapeHtml } from './profiles';

type Phase = 'drop' | 'shake' | 'peel' | 'out' | 'card';

interface Spark { x: number; y: number; vx: number; vy: number; t: number; col: string; r: number; }

/**
 * Box opening. The box is paid for, rolled and saved before any of this plays,
 * so closing the app mid-way never loses goo or the squishy.
 */
export const opening: Screen = (root, params) => {
  const p = store.active();
  if (!p) { go('profiles'); return; }
  if (!p.pendingReveal) {
    const res = store.openBox(String(params?.series ?? 'sweet-shop'));
    if (!res) { go('boxes'); return; }
  }
  const reveal = p.pendingReveal!;
  const def = getSquishy(reveal.squishyId) as SquishyDef;
  const series = getSeries(def.series)!;
  const firstTime = p.stats.boxes <= 1;

  const wrap = html(`<div class="screen opening" style="--bg:${series.bg}">
    <div class="top"></div>
    <div class="field"></div>
    <div class="prompt" aria-hidden="true"></div>
    <div class="flash"></div>
  </div>`);
  root.appendChild(wrap);
  const field = wrap.querySelector<HTMLElement>('.field')!;
  const prompt = wrap.querySelector<HTMLElement>('.prompt')!;
  const flash = wrap.querySelector<HTMLElement>('.flash')!;
  if (!firstTime) wrap.querySelector('.top')!.appendChild(btn(ICON.skip, 'Skip', 'icon-btn skip', () => skip()));

  const boxImg = new Image();
  boxImg.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(boxArt(series, 300).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));

  let phase: Phase = 'drop';
  let W = 1, H = 1, floor = 1, S = 160;
  let boxY = -200, boxVY = 0, boxSquash = 0, shakeT = 0, levitate = 0;
  let taps = 0, lid = { y: 0, vy: 0, a: 0, gone: false }, peelT = 0, outT = 0;
  let blob: Blob | null = null, bvy = 0, landed = false;
  const sparks: Spark[] = [];
  const timers: number[] = [];

  const setPrompt = (markup: string) => { prompt.innerHTML = markup; };

  const st = stage(field, (dt, s) => {
    step(dt);
    draw(s.ctx);
  }, s => {
    W = s.w; H = s.h; floor = H * 0.6; S = Math.min(W * 0.6, H * 0.36, 340);
    if (blob) { blob.x = W / 2; blob.r = S * 0.36; }
  });

  function step(dt: number) {
    if (phase === 'drop') {
      boxVY += 2400 * dt; boxY += boxVY * dt;
      if (boxY >= 0) {
        boxY = 0; boxVY = 0; boxSquash = 0.25; phase = 'shake';
        sfx.thump(); buzz(30);
        setPrompt(`<span class="tap-hint">${ICON.hand}</span><span class="dots"><i></i><i></i><i></i></span>`);
      }
    }
    boxSquash += (0 - boxSquash) * Math.min(1, dt * 10);
    if (shakeT > 0) shakeT -= dt;
    if (phase === 'peel') peelT += dt;
    if (lid.gone) { lid.vy += 1800 * dt; lid.y += lid.vy * dt; lid.a += dt * 4; }
    if (phase === 'out' || phase === 'card') {
      outT += dt;
      if (blob) {
        if (!landed) {
          bvy -= 2200 * dt; blob.lift = Math.max(0, blob.lift + bvy * dt);
          if (blob.scale < 1) blob.scale = Math.min(1, blob.scale + dt * 3);
          if (blob.lift <= 0 && bvy < 0) { landed = true; blob.lift = 0; blob.poke(0.6); sfx.boing(); buzz(25); tierReveal(); }
        }
        blob.update(dt);
      }
      if (def.tier === 'chase') levitate = Math.min(1, levitate + dt * 0.8);
    }
    for (const k of sparks) { k.t -= dt; k.x += k.vx * dt; k.y += k.vy * dt; k.vy += 260 * dt; }
    for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].t <= 0) sparks.splice(i, 1);
  }

  function draw(ctx: CanvasRenderingContext2D) {
    // Table
    ctx.fillStyle = 'rgba(120,70,40,.18)';
    ctx.fillRect(0, floor + S * 0.02, W, H - floor);
    ctx.fillStyle = 'rgba(120,70,40,.28)';
    ctx.fillRect(0, floor, W, S * 0.04);

    const bx = W / 2 + (shakeT > 0 ? Math.sin(shakeT * 70) * 10 * shakeT * 4 : 0);
    const by = floor + boxY - levitate * S * 0.25 + (levitate ? Math.sin(outT * 3) * 6 : 0);
    const bw = S * (1 + boxSquash * 0.5), bh = S * (1 - boxSquash);
    if (boxImg.complete) {
      ctx.fillStyle = 'rgba(40,20,60,.15)';
      ctx.beginPath(); ctx.ellipse(W / 2, floor + S * 0.02, S * 0.42, S * 0.07, 0, 0, Math.PI * 2); ctx.fill();
      const iw = boxImg.naturalWidth || 300, ih = boxImg.naturalHeight || 300;
      const split = 0.47; // lid is the top 47% of the art
      ctx.drawImage(boxImg, 0, ih * split, iw, ih * (1 - split), bx - bw / 2, by - bh * (1 - split), bw, bh * (1 - split));
      // Lid
      ctx.save();
      ctx.translate(bx, by - bh * (1 - split) + lid.y);
      ctx.rotate(lid.a * 0.4);
      const peelLift = phase === 'peel' ? Math.abs(Math.sin(peelT * 4)) * 6 : 0;
      ctx.drawImage(boxImg, 0, 0, iw, ih * split, -bw / 2, -bh * split - peelLift, bw, bh * split);
      ctx.restore();
    }
    if (blob) blob.render(ctx);
    for (const k of sparks) {
      ctx.globalAlpha = Math.max(0, Math.min(1, k.t * 2)); ctx.fillStyle = k.col;
      starPath(ctx, k.x, k.y, k.r, k.r * 0.45); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function rattle() {
    if (phase !== 'shake') return;
    taps++; shakeT = 0.25; boxSquash = 0.12;
    sfx.rattle(def.tier); buzz(def.tier === 'common' ? 15 : [15, 30, 15]);
    prompt.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i < taps));
    if (taps >= 3) {
      phase = 'peel';
      setPrompt(`<span class="swipe-hint">${ICON.arrowUp}</span>`);
      // Little hands may not swipe: a tap on the box also works after a moment.
      timers.push(window.setTimeout(() => prompt.classList.add('tap-ok'), 2500));
    }
  }

  function peel() {
    if (phase !== 'peel') return;
    lid.gone = true; lid.vy = -1400;
    sfx.whoosh(); buzz(20);
    setPrompt('');
    phase = 'out';
    blob = new Blob(def, W / 2, floor - S * 0.36, S * 0.36);
    blob.scale = 0.3; blob.lift = S * 0.3; bvy = 1300;
  }

  function burstOf(cols: string[], n: number, speed = 420) {
    const cx = W / 2, cy = floor - S * 0.4;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6);
      sparks.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 150, t: 0.9 + Math.random() * 0.6, col: cols[i % cols.length], r: 5 + Math.random() * 8 });
    }
  }

  function tierReveal() {
    if (def.tier === 'shiny') { burstOf(['#ffffff', '#ffe9a8', TIER_COLORS.shiny], 30); sfx.sparkle(); }
    if (def.tier === 'glitter') { burstOf(['#ff5f5f', '#ffb020', '#ffe14d', '#3fdc9c', '#3fa7ff', '#9b5cff'], 60, 520); sfx.fanfare(); }
    if (def.tier === 'chase') {
      flash.classList.add('on'); timers.push(window.setTimeout(() => flash.classList.remove('on'), 350));
      burstOf(['#ffffff', TIER_COLORS.chase, '#ffe14d'], 70, 560); sfx.fanfare();
      confetti(root, 140, 3200);
    }
    timers.push(window.setTimeout(showCard, def.tier === 'common' ? 700 : 1300));
  }

  function showCard() {
    if (phase === 'card') return;
    phase = 'card';
    store.clearReveal();
    sfx.squelch(def.sound);
    const count = p!.owned[def.id] ?? 1;
    const card = html(`<div class="name-card" style="--tier:${TIER_COLORS[def.tier]}">
      ${reveal.isNew ? '<span class="sticker">NEW!</span>' : `<span class="count">x${count}</span>`}
      <span class="tier-dot" aria-label="${def.tier}"></span>
      <h2>${escapeHtml(def.name)}</h2>
      <nav class="row"></nav>
    </div>`);
    const row = card.querySelector('.row')!;
    if (!reveal.isNew && count > 1) {
      const m = btn(`${ICON.melt}`, 'Melt it into goo', 'secondary melt', () => {
        const g = store.melt(def.id);
        if (!g) return;
        m.remove();
        card.querySelector('.count')!.textContent = 'x' + (p!.owned[def.id] ?? 1);
        burstOf(['#3fdc9c', '#9ff5cf'], 24, 300);
        for (let i = 0; i < Math.round(g / 5); i++) timers.push(window.setTimeout(() => sfx.drip(i), i * 90));
        card.querySelector('h2')!.insertAdjacentHTML('afterend', `<p class="gained">${ICON.goo}<b>+${g}</b></p>`);
      });
      row.appendChild(m);
    }
    row.appendChild(btn(ICON.shelf, 'Shelf', 'secondary', () => go('shelf')));
    const again = canOpenBox(p!, store.save.settings) === 'ok';
    row.appendChild(again
      ? btn(p!.freeBoxes ? ICON.gift : ICON.box, 'Another box', 'primary pulse', () => go('boxes'))
      : btn(ICON.home, 'Home', 'primary pulse', () => go('home')));
    wrap.appendChild(card);
  }

  function skip() {
    if (phase === 'card') return;
    if (phase === 'drop' || phase === 'shake') { boxY = 0; boxVY = 0; taps = 3; phase = 'peel'; }
    if (phase === 'peel') peel();
    if (blob && !landed) { blob.lift = 0; blob.scale = 1; landed = true; }
    setPrompt('');
    showCard();
  }

  // Tap the box 3 times, then swipe up on it to peel the lid. Poke the squishy once it's out.
  let swipe: { y: number; id: number } | null = null;
  st.canvas.addEventListener('pointerdown', e => {
    initAudio();
    const pt = local(e, st.canvas);
    if (phase === 'shake') rattle();
    else if (phase === 'peel') {
      swipe = { y: pt.y, id: e.pointerId };
      if (prompt.classList.contains('tap-ok')) peel();
    } else if (blob && blob.contains(pt.x, pt.y)) {
      st.canvas.setPointerCapture(e.pointerId);
      blob.press(pt.x, pt.y, 1, e.pointerId); sfx.squelch(def.sound); buzz(15);
    }
  });
  st.canvas.addEventListener('pointermove', e => {
    const pt = local(e, st.canvas);
    if (swipe && phase === 'peel' && swipe.y - pt.y > 40) { swipe = null; peel(); }
    if (blob?.pressed) blob.press(pt.x, pt.y, 1, e.pointerId);
  });
  const up = (e: PointerEvent) => { swipe = null; if (blob?.pressed) { blob.release(e.pointerId); sfx.unsquelch(def.sound); } };
  st.canvas.addEventListener('pointerup', up);
  st.canvas.addEventListener('pointercancel', up);

  // Shaking the phone also rattles the box (Android; iPad needs a permission prompt, so taps cover it).
  let lastShake = 0;
  const onMotion = (e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null || a.y == null || a.z == null) return;
    const g = Math.hypot(a.x, a.y, a.z);
    const now = performance.now();
    if (g > 22 && now - lastShake > 350) { lastShake = now; rattle(); }
  };
  window.addEventListener('devicemotion', onMotion);

  return () => { st.stop(); timers.forEach(clearTimeout); window.removeEventListener('devicemotion', onMotion); };
};
