import * as store from '../../core/store';
import { avatarSVG } from '../avatars';
import { ICON } from '../icons';
import { btn, go, html, type Screen } from '../kit';
import { titleBlob } from './title-blob';

/** First screen: big round face buttons, no typing needed. */
export const profiles: Screen = root => {
  const wrap = html(`<div class="screen profiles"><h1 class="logo">Squish Squad</h1><div class="logo-blob"></div><div class="faces"></div></div>`);
  root.appendChild(wrap);
  const stop = titleBlob(wrap.querySelector('.logo-blob')!);
  const faces = wrap.querySelector('.faces')!;
  for (const p of store.save.profiles) {
    const b = btn(avatarSVG(p.avatar, p.color), p.name ? `Play as ${p.name}` : 'Play', 'face', async () => {
      await store.setActive(p.id);
      go(p.pendingReveal ? 'opening' : 'home');
    });
    b.style.setProperty('--c', p.color);
    if (p.name) b.appendChild(html(`<span class="face-name">${escapeHtml(p.name)}</span>`));
    faces.appendChild(b);
  }
  if (store.save.profiles.length < 4) {
    const add = btn(ICON.plus, 'New player', 'face add pulse', () => go('newProfile'));
    if (store.save.profiles.length) add.classList.remove('pulse');
    faces.appendChild(add);
  }
  return stop;
};

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
