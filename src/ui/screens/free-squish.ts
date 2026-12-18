import { Blob } from '../../blob/blob';
import { buzz, initAudio, sfx } from '../../audio/sfx';
import { CATALOG, getSeries, getSquishy } from '../../core/catalog';
import * as store from '../../core/store';
import { backButton, go, html, local, stage, type Screen } from '../kit';

/** Free Squish: a toy, no score and no goo. Poke, pinch and stretch with several fingers. */
export const freeSquish: Screen = (root, params) => {
  const p = store.active();
  if (!p) { go('profiles'); return; }
  const def = getSquishy(String(params?.id ?? '')) ?? getSquishy(Object.keys(p.owned)[0] ?? '') ?? CATALOG.squishies[0];
  const wrap = html(`<div class="screen free-squish" style="--bg:${getSeries(def.series)?.bg ?? '#ffe9f3'}"><div class="top"></div><div class="field"></div></div>`);
  root.appendChild(wrap);
  wrap.querySelector('.top')!.appendChild(backButton('shelf'));
  let blob: Blob | null = null;
  const st = stage(wrap.querySelector<HTMLElement>('.field')!, dt => { if (blob) { blob.update(dt); blob.render(st.ctx); } }, s => {
    const r = Math.min(s.w * 0.36, s.h * 0.3);
    blob ??= new Blob(def, s.w / 2, s.h * 0.5, r);
    blob.x = s.w / 2; blob.y = s.h * 0.5; blob.r = r;
  });
  const c = st.canvas;
  const fingers = new Map<number, { x: number; y: number }>();
  c.addEventListener('pointerdown', e => {
    initAudio();
    const pt = local(e, c);
    if (!blob?.contains(pt.x, pt.y, 1.3)) return;
    c.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, pt);
    const strength = e.pressure > 0 && e.pressure !== 0.5 ? 0.5 + e.pressure * 0.5 : 1;
    blob.press(pt.x, pt.y, strength, e.pointerId);
    sfx.squelch(def.sound, fingers.size > 1 ? 0.6 : 1);
    buzz(fingers.size > 1 ? [10, 20, 10] : 15);
  });
  c.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId) || !blob) return;
    const pt = local(e, c);
    const prev = fingers.get(e.pointerId)!;
    fingers.set(e.pointerId, pt);
    blob.press(pt.x, pt.y, 1, e.pointerId);
    // A stretchy creak while pulling far out.
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > 25 && Math.random() < 0.3) sfx.unsquelch(def.sound);
  });
  const up = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId) || !blob) return;
    blob.release(e.pointerId);
    sfx.unsquelch(def.sound);
    if (!fingers.size) sfx.boing();
  };
  c.addEventListener('pointerup', up);
  c.addEventListener('pointercancel', up);
  return st.stop;
};
