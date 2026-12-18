import { Blob } from '../../blob/blob';
import { CATALOG } from '../../core/catalog';
import { sfx, buzz, initAudio } from '../../audio/sfx';
import { local, stage } from '../kit';

/** A pokeable blob for the title area. */
export function titleBlob(host: HTMLElement, id = 'sweet-jelly-drop') {
  const def = CATALOG.squishies.find(s => s.id === id) ?? CATALOG.squishies[0];
  let blob: Blob | null = null;
  const st = stage(host, dt => { if (blob) { blob.update(dt); blob.render(st.ctx); } }, s => {
    const r = Math.min(s.w, s.h) * 0.34;
    if (!blob) blob = new Blob(def, s.w / 2, s.h / 2, r); else { blob.x = s.w / 2; blob.y = s.h / 2; blob.r = r; }
  });
  st.canvas.addEventListener('pointerdown', e => {
    initAudio();
    const p = local(e, st.canvas);
    if (blob?.contains(p.x, p.y)) { st.canvas.setPointerCapture(e.pointerId); blob.press(p.x, p.y, 1, e.pointerId); sfx.squelch(def.sound); buzz(15); }
  });
  st.canvas.addEventListener('pointermove', e => { if (blob?.pressed) { const p = local(e, st.canvas); blob.press(p.x, p.y, 1, e.pointerId); } });
  const up = (e: PointerEvent) => { if (blob?.pressed) { blob.release(e.pointerId); sfx.unsquelch(def.sound); } };
  st.canvas.addEventListener('pointerup', up);
  st.canvas.addEventListener('pointercancel', up);
  return st.stop;
}
