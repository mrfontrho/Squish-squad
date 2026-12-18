import { setMuted as setAudioMuted } from '../../audio/sfx';
import { canOpenBox } from '../../core/economy';
import * as store from '../../core/store';
import { avatarSVG } from '../avatars';
import { ICON } from '../icons';
import { btn, go, html, jar, type Screen } from '../kit';
import { titleBlob } from './title-blob';

export const home: Screen = root => {
  const p = store.active();
  if (!p) { go('profiles'); return; }
  const wrap = html(`<div class="screen home">
    <div class="top"></div>
    <div class="hero"><div class="logo-blob"></div></div>
    <div class="jar-row"></div>
    <nav class="main-buttons"></nav>
  </div>`);
  root.appendChild(wrap);
  const top = wrap.querySelector('.top')!;
  const who = btn(avatarSVG(p.avatar, p.color), 'Switch player', 'who', () => go('profiles'));
  top.appendChild(who);
  const mute = btn(store.save.settings.muted ? ICON.soundOff : ICON.soundOn, 'Sound', 'icon-btn', () => {
    const m = !store.save.settings.muted;
    store.setMuted(m); setAudioMuted(m);
    mute.innerHTML = m ? ICON.soundOff : ICON.soundOn;
  });
  top.appendChild(mute);

  // The squishy you got most recently sits on the home screen, if any.
  const ids = Object.keys(p.owned);
  const stop = titleBlob(wrap.querySelector('.logo-blob')!, ids[ids.length - 1]);

  wrap.querySelector('.jar-row')!.appendChild(jar(p.goo, true));

  const nav = wrap.querySelector('.main-buttons')!;
  const boxState = canOpenBox(p, store.save.settings);
  const play = btn(`${ICON.play}<span>Play</span>`, 'Play', 'big-btn play', () => go('squishPop'));
  const boxes = btn(`${boxState === 'sleeping' ? ICON.moon : p.freeBoxes ? ICON.gift : ICON.box}<span>Boxes</span>`, 'Boxes', 'big-btn boxes', () => go('boxes'));
  const shelf = btn(`${ICON.shelf}<span>Shelf</span>`, 'Shelf', 'big-btn shelf', () => go('shelf'));
  if (boxState === 'ok') boxes.classList.add('ready', 'pulse');
  else play.classList.add('pulse');
  nav.append(play, boxes, shelf);
  return stop;
};
