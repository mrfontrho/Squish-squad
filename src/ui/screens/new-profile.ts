import * as store from '../../core/store';
import type { Level } from '../../core/types';
import { AVATARS, COLORS, avatarSVG } from '../avatars';
import { ICON } from '../icons';
import { backButton, btn, go, html, type Screen } from '../kit';

/** Pick a face and a color; a name is optional (a parent can type it). */
export const newProfile: Screen = root => {
  let avatar: string = AVATARS[store.save.profiles.length % AVATARS.length];
  let color = COLORS[store.save.profiles.length % COLORS.length];
  let level: Level = 1;
  const wrap = html(`<div class="screen new-profile">
    <div class="top"></div>
    <div class="preview"></div>
    <div class="pick avatars"></div>
    <div class="pick colors"></div>
    <div class="pick levels"></div>
    <input class="name" id="profile-name" maxlength="14" placeholder="Name (grown-ups)" autocomplete="off" aria-label="Name, optional">
    <div class="go"></div>
  </div>`);
  root.appendChild(wrap);
  wrap.querySelector('.top')!.appendChild(backButton('profiles'));
  const preview = wrap.querySelector<HTMLElement>('.preview')!;
  const avs = wrap.querySelector('.avatars')!, cols = wrap.querySelector('.colors')!, lv = wrap.querySelector('.levels')!;

  const draw = () => {
    preview.innerHTML = avatarSVG(avatar, color);
    avs.querySelectorAll<HTMLElement>('button').forEach(b => {
      b.innerHTML = avatarSVG(b.dataset.v!, color);
      b.classList.toggle('on', b.dataset.v === avatar);
    });
    cols.querySelectorAll<HTMLElement>('button').forEach(b => b.classList.toggle('on', b.dataset.v === color));
    lv.querySelectorAll<HTMLElement>('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(level)));
  };
  for (const a of AVATARS) {
    const b = btn('', a, 'chip', () => { avatar = a; draw(); }); b.dataset.v = a; avs.appendChild(b);
  }
  for (const c of COLORS) {
    const b = btn('', 'color', 'chip swatch', () => { color = c; draw(); }); b.dataset.v = c; b.style.background = c; cols.appendChild(b);
  }
  // Starting level: one star = Easy (the 5-year-old), two stars = Normal (the 7-year-old).
  for (const l of [1, 2] as Level[]) {
    const b = btn(`<span class="stars">${ICON.star.repeat(l)}</span>`, l === 1 ? 'Easy' : 'Normal', 'chip level', () => { level = l; draw(); });
    b.dataset.v = String(l); lv.appendChild(b);
  }
  const done = btn(ICON.check, 'Done', 'primary pulse', () => {
    const name = wrap.querySelector<HTMLInputElement>('.name')!.value;
    store.createProfile(avatar, color, level, name);
    go('home');
  });
  wrap.querySelector('.go')!.appendChild(done);
  draw();
};
