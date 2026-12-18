import { ECONOMY, TIERS, TIER_COLORS } from '../../core/config';
import { CATALOG } from '../../core/catalog';
import { canOpenBox } from '../../core/economy';
import { seriesProgress, tierOdds } from '../../core/loot';
import * as store from '../../core/store';
import type { SeriesDef } from '../../core/types';
import { ICON } from '../icons';
import { backButton, btn, go, html, jar, type Screen } from '../kit';

export function boxArt(s: SeriesDef, size = 120): string {
  const { base, accent, pattern } = s.box;
  const id = 'p-' + s.id;
  const pat = {
    stripes: `<pattern id="${id}" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="16" fill="${accent}" opacity=".7"/></pattern>`,
    leaves: `<pattern id="${id}" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M4 14 Q4 4 14 4 Q14 14 4 14 Z" fill="${accent}" opacity=".7"/></pattern>`,
    stars: `<pattern id="${id}" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M8 3 L9.5 7 L13.5 7.5 L10.5 10 L11.5 14 L8 12 L4.5 14 L5.5 10 L2.5 7.5 L6.5 7 Z" fill="${accent}"/><circle cx="19" cy="19" r="1.6" fill="${accent}"/></pattern>`,
    bubbles: `<pattern id="${id}" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="5" fill="none" stroke="${accent}" stroke-width="2"/><circle cx="20" cy="19" r="3" fill="none" stroke="${accent}" stroke-width="2"/></pattern>`
  }[pattern];
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><defs>${pat}</defs>
    <path d="M12 34 L50 20 L88 34 L88 82 L50 96 L12 82 Z" fill="${base}"/>
    <path d="M12 34 L50 48 L50 96 L12 82 Z" fill="url(#${id})"/>
    <path d="M50 48 L88 34 L88 82 L50 96 Z" fill="#000" opacity=".12"/>
    <path d="M8 30 L50 14 L92 30 L50 46 Z" fill="${base}" stroke="#fff" stroke-width="2" stroke-opacity=".5"/>
    <path d="M30 22 L70 38" stroke="${accent}" stroke-width="6" opacity=".9"/>
    <text x="50" y="80" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="26" fill="#fff" opacity=".9">?</text>
  </svg>`;
}

/** Odds card: colored dots and bars, readable without words. */
export function oddsCard(seriesId: string, onClose: () => void): HTMLElement {
  const p = store.active()!;
  const odds = tierOdds(seriesId, p);
  const rows = TIERS.map(t => `<div class="odds-row">
      <span class="dot ${t}" style="--c:${TIER_COLORS[t]}"></span>
      <span class="bar"><i style="width:${odds[t]}%;background:${TIER_COLORS[t]}"></i></span>
      <b>${Math.round(odds[t])}%</b></div>`).join('');
  const ov = html(`<div class="overlay"><div class="card odds">${rows}<div class="close"></div></div></div>`);
  ov.querySelector('.close')!.appendChild(btn(ICON.check, 'OK', 'primary', onClose));
  ov.addEventListener('click', e => { if (e.target === ov) onClose(); });
  return ov;
}

export const boxes: Screen = root => {
  const p = store.active();
  if (!p) { go('profiles'); return; }
  const state = canOpenBox(p, store.save.settings);
  const wrap = html(`<div class="screen boxes">
    <div class="top"><div class="jar-slot"></div></div>
    <div class="box-grid"></div>
  </div>`);
  root.appendChild(wrap);
  wrap.querySelector('.top')!.prepend(backButton('home'));
  wrap.querySelector('.jar-slot')!.appendChild(jar(p.goo));
  const grid = wrap.querySelector('.box-grid')!;

  for (const s of CATALOG.series) {
    const prog = seriesProgress(s.id, p.owned);
    const price = p.freeBoxes ? `<span class="price free">${ICON.gift}</span>` : `<span class="price">${ICON.goo}<b>${ECONOMY.boxPrice}</b></span>`;
    const tile = html(`<div class="box-tile ${state}" style="--bg:${s.bg}">
      <button class="box-btn" aria-label="Open a ${s.name} box">${state === 'sleeping' ? `<span class="zz">${ICON.moon}</span>` : ''}${boxArt(s)}</button>
      <div class="info">${price}<span class="mini-prog"><i style="width:${(prog.have / prog.total) * 100}%"></i></span></div>
    </div>`);
    const open = tile.querySelector<HTMLButtonElement>('.box-btn')!;
    open.addEventListener('click', () => {
      if (state === 'ok') go('opening', { series: s.id });
      else { tile.classList.remove('nope'); void tile.offsetWidth; tile.classList.add('nope'); }
    });
    if (state === 'ok') open.classList.add('wiggle-loop');
    const q = btn(ICON.question, 'Odds', 'odds-btn', () => {
      const ov = oddsCard(s.id, () => ov.remove());
      root.appendChild(ov);
    });
    tile.appendChild(q);
    grid.appendChild(tile);
  }
};
