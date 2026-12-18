import { sfx, buzz } from '../../audio/sfx';
import { canOpenBox } from '../../core/economy';
import * as store from '../../core/store';
import { ICON } from '../icons';
import { btn, confetti, go, html, jar, reducedMotion, type Screen } from '../kit';

/** Round over: goo drops pour into the jar. Never a "game over". */
export const results: Screen = (root, params) => {
  const p = store.active();
  if (!p) { go('profiles'); return; }
  const goo = Number(params?.goo ?? 0);
  const before = p.goo - goo;
  const wrap = html(`<div class="screen results">
    <div class="earned">${ICON.goo}<b>+${goo}</b></div>
    <div class="pour"></div>
    <div class="jar-row"></div>
    <nav class="row"></nav>
  </div>`);
  root.appendChild(wrap);
  confetti(root, 60);
  const row = wrap.querySelector('.jar-row')!;
  let j = jar(before, true);
  row.appendChild(j);
  const pour = wrap.querySelector<HTMLElement>('.pour')!;

  const drops = Math.max(1, Math.round(goo / 5));
  const timers: number[] = [];
  const step = reducedMotion() ? 60 : 180;
  for (let i = 0; i < drops; i++) {
    timers.push(window.setTimeout(() => {
      const d = html(`<i class="drop">${ICON.goo}</i>`);
      d.style.left = `${45 + (Math.random() - 0.5) * 10}%`;
      pour.appendChild(d);
      setTimeout(() => d.remove(), 700);
      sfx.drip(i); buzz(6);
      const now = before + Math.round((goo * (i + 1)) / drops);
      const nj = jar(now, true);
      row.replaceChild(nj, j); j = nj;
      j.classList.add('wiggle');
    }, 400 + i * step));
  }

  const nav = wrap.querySelector('.row')!;
  const ready = canOpenBox(p, store.save.settings) === 'ok';
  const again = btn(ICON.again, 'Play again', ready ? 'secondary' : 'primary', () => go('squishPop'));
  const home = btn(ICON.home, 'Home', 'secondary', () => go('home'));
  nav.append(home, again);
  if (ready) {
    const box = btn(p.freeBoxes ? ICON.gift : ICON.box, 'Open a box', 'primary ready', () => go('boxes'));
    timers.push(window.setTimeout(() => box.classList.add('pulse'), 400 + drops * step));
    nav.append(box);
  } else timers.push(window.setTimeout(() => again.classList.add('pulse'), 400 + drops * step));
  return () => timers.forEach(clearTimeout);
};
