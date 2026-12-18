import { ECONOMY } from '../core/config';
import { initAudio, sfx, buzz } from '../audio/sfx';
import { ICON } from './icons';

export type Cleanup = () => void;
export type Screen = (root: HTMLElement, params?: Record<string, unknown>) => Cleanup | void;

const screens = new Map<string, Screen>();
let current: Cleanup | void;
let root: HTMLElement;

export function registerScreens(el: HTMLElement, list: Record<string, Screen>) {
  root = el;
  for (const [k, v] of Object.entries(list)) screens.set(k, v);
}

export function go(name: string, params?: Record<string, unknown>) {
  if (typeof current === 'function') current();
  root.replaceChildren();
  root.dataset.screen = name;
  const s = screens.get(name);
  if (!s) throw new Error('no screen ' + name);
  current = s(root, params);
}

/** Create an element from an HTML string. */
export function html<T extends HTMLElement = HTMLElement>(markup: string): T {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild as T;
}

/** Big round icon button. Every press squishes the button and makes a sound. */
export function btn(icon: string, label: string, cls = '', onClick?: () => void): HTMLButtonElement {
  const b = html<HTMLButtonElement>(`<button class="btn ${cls}" aria-label="${label}">${icon}</button>`);
  b.addEventListener('pointerdown', () => { initAudio(); buzz(8); });
  if (onClick) b.addEventListener('click', () => { sfx.tap(); onClick(); });
  return b;
}

export function backButton(to: string, params?: Record<string, unknown>): HTMLButtonElement {
  return btn(ICON.back, 'Back', 'back', () => go(to, params));
}

export interface Stage {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  dpr: number;
  stop: Cleanup;
}

/** A canvas that fills its parent, sized for the device pixel ratio, with a frame loop. */
export function stage(parent: HTMLElement, frame: (dt: number, s: Stage) => void, onResize?: (s: Stage) => void): Stage {
  const canvas = document.createElement('canvas');
  canvas.className = 'stage';
  parent.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;
  const s: Stage = { canvas, ctx, w: 1, h: 1, dpr: 1, stop: () => {} };
  const fit = () => {
    const r = canvas.getBoundingClientRect();
    s.dpr = Math.min(2, window.devicePixelRatio || 1);
    s.w = Math.max(1, r.width); s.h = Math.max(1, r.height);
    canvas.width = Math.round(s.w * s.dpr); canvas.height = Math.round(s.h * s.dpr);
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    onResize?.(s);
  };
  const ro = new ResizeObserver(fit);
  ro.observe(canvas);
  fit();
  let raf = 0, last = performance.now(), alive = true;
  const tick = (now: number) => {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    ctx.clearRect(0, 0, s.w, s.h);
    frame(dt, s);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(t => { last = t; tick(t); });
  s.stop = () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); };
  return s;
}

/** Local pointer coordinates inside a canvas. */
export function local(e: PointerEvent, el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

/** The goo jar: fills toward the next box, with a number for readers. */
export function jar(goo: number, big = false): HTMLElement {
  const frac = Math.min(1, goo / ECONOMY.boxPrice);
  const el = html(`<div class="jar ${big ? 'big' : ''}" aria-label="${goo} goo">
    <svg viewBox="0 0 60 72" aria-hidden="true">
      <defs><clipPath id="jarclip${big ? 'b' : 's'}"><path d="M10 20 Q8 22 8 28 V60 Q8 68 16 68 H44 Q52 68 52 60 V28 Q52 22 50 20 Z"/></clipPath></defs>
      <rect x="14" y="6" width="32" height="10" rx="4" fill="#ffb0d0"/>
      <g clip-path="url(#jarclip${big ? 'b' : 's'})">
        <rect x="0" y="0" width="60" height="72" fill="#fff" opacity=".75"/>
        <rect class="fill" x="0" y="${68 - 48 * frac}" width="60" height="72" fill="#3fdc9c"/>
        <circle cx="20" cy="${Math.min(62, 72 - 48 * frac)}" r="3" fill="#fff" opacity=".6"/>
      </g>
      <path d="M10 20 Q8 22 8 28 V60 Q8 68 16 68 H44 Q52 68 52 60 V28 Q52 22 50 20 Z" fill="none" stroke="#2a1838" stroke-width="3"/>
      <path d="M14 28 V54" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>
    </svg>
    <b class="num">${goo}</b>
  </div>`);
  return el;
}

/** Confetti burst over the whole screen. */
export function confetti(host: HTMLElement, n = 90, ms = 2200) {
  const c = document.createElement('canvas');
  c.className = 'confetti';
  host.appendChild(c);
  const r = host.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  c.width = r.width * dpr; c.height = r.height * dpr;
  const ctx = c.getContext('2d')!; ctx.scale(dpr, dpr);
  const cols = ['#ff5fa2', '#3fa7ff', '#ffd166', '#2ec27e', '#9b5cff', '#ff6b3d'];
  const ps = Array.from({ length: n }, () => ({
    x: r.width / 2 + (Math.random() - 0.5) * r.width * 0.3, y: r.height * 0.35,
    vx: (Math.random() - 0.5) * 600, vy: -Math.random() * 700 - 200,
    a: Math.random() * 6, va: (Math.random() - 0.5) * 12, c: cols[Math.floor(Math.random() * cols.length)], s: 6 + Math.random() * 6
  }));
  const t0 = performance.now();
  let last = t0;
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    ctx.clearRect(0, 0, r.width, r.height);
    for (const p of ps) {
      p.vy += 900 * dt; p.vx *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
    }
    if (now - t0 < ms) requestAnimationFrame(tick); else c.remove();
  };
  requestAnimationFrame(tick);
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
