import { Blob } from '../../blob/blob';
import { buzz, initAudio, sfx } from '../../audio/sfx';
import { CATALOG, getSquishy, seriesItems } from '../../core/catalog';
import { TIER_COLORS } from '../../core/config';
import { seriesProgress } from '../../core/loot';
import * as store from '../../core/store';
import { ICON } from '../icons';
import { backButton, btn, go, html, local, stage, type Cleanup, type Screen } from '../kit';
import { boxArt } from './boxes';
import { escapeHtml } from './profiles';

/** One wooden shelf per series, scrolled vertically. */
export const shelf: Screen = (root, params) => {
  const p = store.active();
  if (!p) { go('profiles'); return; }
  const wrap = html(`<div class="screen shelf"><div class="top"><h2 class="screen-title">${ICON.shelf}</h2></div><div class="shelves"></div></div>`);
  root.appendChild(wrap);
  wrap.querySelector('.top')!.prepend(backButton('home'));
  const list = wrap.querySelector<HTMLElement>('.shelves')!;
  const stops: Cleanup[] = [];

  for (const s of CATALOG.series) {
    const prog = seriesProgress(s.id, p.owned);
    const sec = html(`<section class="series" style="--bg:${s.bg};--box:${s.box.base}">
      <header>${boxArt(s, 56)}<span class="prog" aria-label="${prog.have} of ${prog.total}"><i style="width:${(prog.have / prog.total) * 100}%"></i></span><b>${prog.have}/${prog.total}</b></header>
      <div class="wood"></div>
    </section>`);
    list.appendChild(sec);
    stops.push(shelfCanvas(sec.querySelector('.wood')!, s.id, root));
  }
  if (params?.scrollTo) list.querySelector<HTMLElement>(`[data-s="${params.scrollTo}"]`)?.scrollIntoView();
  return () => stops.forEach(f => f());
};

function shelfCanvas(host: HTMLElement, seriesId: string, root: HTMLElement): Cleanup {
  const p = store.active()!;
  const items = seriesItems(seriesId);
  const cells: { blob: Blob; owned: number; id: string; x: number; y: number }[] = [];
  let cols = 3, cw = 100, rh = 110;

  const layout = (w: number) => {
    cols = w >= 560 ? 5 : w >= 400 ? 4 : 3;
    cw = w / cols; rh = Math.min(130, cw * 1.1);
    host.style.height = `${Math.ceil(items.length / cols) * rh + 8}px`;
  };
  layout(host.clientWidth || 360);

  const st = stage(host, (dt, s) => {
    const ctx = s.ctx;
    // Planks
    const rows = Math.ceil(items.length / cols);
    for (let r = 0; r < rows; r++) {
      const y = (r + 1) * rh - 10;
      ctx.fillStyle = '#c98a55'; ctx.fillRect(4, y, s.w - 8, 12);
      ctx.fillStyle = '#a66b3c'; ctx.fillRect(4, y + 12, s.w - 8, 5);
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(4, y, s.w - 8, 2);
    }
    for (const c of cells) {
      c.blob.update(dt); c.blob.render(ctx);
      if (c.owned > 1) {
        const bx = c.x + c.blob.r * 0.95, by = c.y - c.blob.r * 0.7;
        ctx.fillStyle = '#2a1838'; ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '600 13px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('x' + c.owned, bx, by + 1);
      }
    }
  }, s => {
    layout(s.w);
    const r = Math.min(cw * 0.34, rh * 0.36);
    items.forEach((d, i) => {
      const x = (i % cols + 0.5) * cw, y = Math.floor(i / cols) * rh + rh - 10 - r * 0.92;
      const owned = p.owned[d.id] ?? 0;
      const c = cells[i];
      if (c) { c.blob.x = x; c.blob.y = y; c.blob.r = r; c.x = x; c.y = y; }
      else cells.push({ blob: new Blob(d, x, y, r, { silhouette: !owned }), owned, id: d.id, x, y });
    });
  });
  st.canvas.style.touchAction = 'pan-y';

  // Tap = squish and its sound. Long-press = the squishy's card.
  let hold: { id: number; t: number; x: number; y: number; cell: typeof cells[number] } | null = null;
  let timer = 0;
  st.canvas.addEventListener('pointerdown', e => {
    initAudio();
    const pt = local(e, st.canvas);
    const cell = cells.find(c => Math.hypot(c.x - pt.x, c.y - pt.y) < c.blob.r * 1.2);
    if (!cell) return;
    hold = { id: e.pointerId, t: performance.now(), x: e.clientX, y: e.clientY, cell };
    if (cell.owned) { cell.blob.press(pt.x, pt.y, 0.8); sfx.squelch(getSquishy(cell.id)!.sound, 0.8); buzz(12); }
    else { cell.blob.wobble(0.6); sfx.tap(); }
    timer = window.setTimeout(() => {
      if (!hold) return;
      cell.blob.release();
      if (cell.owned) { buzz(30); openCard(root, cell.id); }
      hold = null;
    }, 500);
  });
  const end = () => { clearTimeout(timer); if (hold) { hold.cell.blob.release(); hold = null; } };
  st.canvas.addEventListener('pointermove', e => {
    if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 12) end();
  });
  st.canvas.addEventListener('pointerup', end);
  st.canvas.addEventListener('pointercancel', end);
  st.canvas.addEventListener('contextmenu', e => e.preventDefault());
  return () => { clearTimeout(timer); st.stop(); };
}

/** Big view: name, tier badge, number owned, and Squish it! */
function openCard(root: HTMLElement, id: string) {
  const p = store.active()!;
  const def = getSquishy(id)!;
  const ov = html(`<div class="overlay"><div class="card squishy-card" style="--tier:${TIER_COLORS[def.tier]}">
    <div class="big-view"></div>
    <span class="tier-dot" aria-label="${def.tier}"></span>
    <h2>${escapeHtml(def.name)}</h2>
    <p class="count">x${p.owned[id] ?? 0}</p>
    <nav class="row"></nav>
  </div></div>`);
  root.appendChild(ov);
  let blob: Blob | null = null;
  const st = stage(ov.querySelector('.big-view')!, dt => { if (blob) { blob.update(dt); blob.render(st.ctx); } }, s => {
    const r = Math.min(s.w, s.h) * 0.33;
    blob ??= new Blob(def, s.w / 2, s.h / 2, r);
    blob.x = s.w / 2; blob.y = s.h / 2; blob.r = r;
  });
  st.canvas.addEventListener('pointerdown', e => { const pt = local(e, st.canvas); blob?.press(pt.x, pt.y, 1); sfx.squelch(def.sound); buzz(12); });
  st.canvas.addEventListener('pointerup', () => blob?.release());
  const close = () => { st.stop(); ov.remove(); };
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  const row = ov.querySelector('.row')!;
  row.append(
    btn(ICON.back, 'Close', 'secondary', close),
    btn(`${ICON.squish}<span>Squish it!</span>`, 'Squish it!', 'primary wide pulse', () => { close(); go('freeSquish', { id }); })
  );
}
