import type { SquishyDef } from '../core/types';

const TAU = Math.PI * 2;
const N = 28; // perimeter points (spec: 24–32)

interface Touch { x: number; y: number; strength: number; }

export interface BlobOptions {
  /** Draw as a gray silhouette with a "?" (uncollected). */
  silhouette?: boolean;
  /** Override the body colors (used by mini-games that need clear color groups). */
  palette?: SquishyDef['palette'];
}

/**
 * A soft-body squishy. Each of N perimeter points sits on a radial spring to its rest
 * position; neighbours pull on each other; the area is kept roughly constant so a dent
 * on one side bulges the other. A global squash spring gives the whole-body squish.
 *
 * Public API: render(ctx), press(x, y, strength, id?), release(id?), update(dt).
 */
export class Blob {
  x: number;
  y: number;
  r: number;
  def: SquishyDef;
  opts: BlobOptions;
  /** Extra transform used by games and reveals. */
  scale = 1;
  alpha = 1;
  lift = 0;

  private rest: number[] = [];
  private rho: number[] = [];
  private vel: number[] = [];
  private ang: number[] = [];
  private restArea = 0;
  private squash = 0;
  private squashV = 0;
  private touches = new Map<number, Touch>();
  private t = Math.random() * 10;
  private squint = 0;

  constructor(def: SquishyDef, x: number, y: number, r: number, opts: BlobOptions = {}) {
    this.def = def; this.x = x; this.y = y; this.r = r; this.opts = opts;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      this.ang.push(a);
      const k = restShape(def.shape, a);
      this.rest.push(k);
      this.rho.push(k);
      this.vel.push(0);
    }
    this.restArea = area(this.rest, this.ang);
  }

  get pressed() { return this.touches.size > 0; }

  /** Is (x, y) inside the blob (with a little slack for small fingers)? */
  contains(x: number, y: number, slack = 1.15): boolean {
    const dx = (x - this.x) / (this.r * this.scale), dy = (y - this.y + this.lift) / (this.r * this.scale);
    const d = Math.hypot(dx, dy);
    if (d < 0.5) return true;
    let a = Math.atan2(dy, dx); if (a < 0) a += TAU;
    return d < this.sampleRest(a) * slack;
  }

  /** Press (or keep pressing) at a point. Strength 0..1. Several ids = several fingers. */
  press(x: number, y: number, strength = 1, id = 0) {
    this.touches.set(id, { x, y, strength: Math.max(0, Math.min(1, strength)) });
  }

  release(id?: number) {
    if (id === undefined) this.touches.clear(); else this.touches.delete(id);
  }

  /** A quick whole-body squish, for taps. */
  poke(amount = 0.35) { this.squashV += amount * 14; }

  /** Wobble side to side, for wrong taps. */
  wobble(amount = 1) {
    for (let i = 0; i < N; i++) this.vel[i] += Math.sin(this.ang[i] * 2) * 3 * amount;
    this.squashV -= 3 * amount;
  }

  update(dt: number) {
    this.t += dt;
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) this.step(h);
  }

  private step(h: number) {
    const R = this.r * this.scale;
    const damp = Math.pow(0.85, h * 60); // ~0.85 per frame at 60 fps
    const breathe = this.def.idle === 'breathe' ? Math.sin(this.t * 2) * 0.015 : 0;
    let squashTarget = 0, squeeze = 0;
    const under = new Array<number>(N).fill(0);
    const target = this.rest.map(v => v * (1 + breathe));

    for (const t of this.touches.values()) {
      const dx = (t.x - this.x) / R, dy = (t.y - (this.y - this.lift)) / R;
      const fd = Math.hypot(dx, dy);
      const fa = Math.atan2(dy, dx);
      squeeze = Math.max(squeeze, t.strength);
      // A press near the middle squashes the whole body down.
      squashTarget += 0.22 * t.strength * Math.max(0.25, 1 - fd);
      // Points near the finger follow it: dented inward when inside, pulled out when dragged outside.
      const sigma = 0.45 + 0.5 * Math.max(0, 0.6 - fd);
      const want = Math.max(0.3, Math.min(1.9, fd - 0.22 * t.strength));
      for (let i = 0; i < N; i++) {
        let d = Math.abs(this.ang[i] - fa) % TAU; if (d > Math.PI) d = TAU - d;
        const w = Math.exp(-((d / sigma) ** 2)) * (0.4 + 0.6 * t.strength);
        if (w < 0.02) continue;
        under[i] = Math.max(under[i], w);
        target[i] = target[i] * (1 - w) + Math.min(target[i] * 1.9, want) * w;
      }
    }
    this.squint += ((squeeze > 0 ? 1 : 0) - this.squint) * Math.min(1, h * 12);

    // Radial springs + neighbour smoothing.
    const k = 420, kn = 160;
    for (let i = 0; i < N; i++) {
      const l = this.rho[(i + N - 1) % N], r = this.rho[(i + 1) % N];
      const f = k * (target[i] - this.rho[i]) + kn * (l + r - 2 * this.rho[i]);
      this.vel[i] = (this.vel[i] + f * h) * damp;
    }
    for (let i = 0; i < N; i++) this.rho[i] = Math.max(0.2, this.rho[i] + this.vel[i] * h);

    // Keep the area about the same: free points bulge out to make up for dents.
    const a = area(this.rho, this.ang);
    const fix = Math.sqrt(this.restArea * (1 + breathe) ** 2 / a);
    if (Math.abs(fix - 1) > 0.001) {
      for (let i = 0; i < N; i++) {
        const free = 1 - under[i];
        this.rho[i] += (this.rho[i] * fix - this.rho[i]) * 0.35 * free;
      }
    }

    // Whole-body squash spring (overshoots a little on release).
    const ks = 260;
    this.squashV = (this.squashV + (ks * (Math.min(0.45, squashTarget) - this.squash)) * h) * Math.pow(0.88, h * 60);
    this.squash = Math.max(-0.4, Math.min(0.5, this.squash + this.squashV * h));
  }

  private sampleRest(a: number) {
    const f = (a / TAU) * N, i = Math.floor(f) % N, j = (i + 1) % N, u = f - Math.floor(f);
    return this.rho[i] * (1 - u) + this.rho[j] * u;
  }

  /** Idle animation offsets: [dx, dy, extra squash, tilt]. */
  private idle(): [number, number, number, number] {
    const t = this.t, R = this.r * this.scale;
    switch (this.def.idle) {
      case 'bounce': { const b = Math.abs(Math.sin(t * 2.4)); return [0, -b * R * 0.08, b < 0.15 ? 0.06 : -0.02, 0]; }
      case 'sway': return [Math.sin(t * 1.6) * R * 0.04, 0, 0, Math.sin(t * 1.6) * 0.06];
      case 'float': return [0, Math.sin(t * 1.8) * R * 0.07, 0, Math.sin(t * 0.9) * 0.03];
      case 'wobble': return [0, 0, Math.sin(t * 3.2) * 0.035, 0];
      default: return [0, 0, 0, 0];
    }
  }

  render(ctx: CanvasRenderingContext2D) {
    const R = this.r * this.scale;
    const [ix, iy, isq, tilt] = this.pressed ? [0, 0, 0, 0] : this.idle();
    const sq = this.squash + isq;
    const sx = 1 + sq * 0.9, sy = 1 - sq;
    const cx = this.x + ix, base = this.y + R * 0.9; // squash is anchored at the bottom
    const sil = this.opts.silhouette;
    const pal = sil ? { base: '#c9c4cf', shade: '#a39dab', highlight: '#e4e0e8' } : this.opts.palette ?? this.def.palette;

    ctx.save();
    ctx.globalAlpha *= this.alpha;
    // Shadow
    const shadowK = Math.max(0.4, 1 - this.lift / (R * 3));
    ctx.fillStyle = `rgba(40,20,60,${0.16 * shadowK})`;
    ctx.beginPath(); ctx.ellipse(cx, base + R * 0.08, R * 0.9 * sx * shadowK, R * 0.18 * shadowK, 0, 0, TAU); ctx.fill();

    ctx.translate(cx, base + iy - this.lift);
    ctx.rotate(tilt);
    ctx.scale(sx, sy);
    ctx.translate(0, -R * 0.9);

    if (this.def.tier === 'chase' && !sil) {
      ctx.shadowColor = pal.highlight; ctx.shadowBlur = R * (0.5 + 0.2 * Math.sin(this.t * 3));
    }
    this.drawEars(ctx, R, pal, 'back');
    const path = this.path(R);
    const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R * 1.2);
    g.addColorStop(0, pal.highlight); g.addColorStop(0.45, pal.base); g.addColorStop(1, pal.shade);
    ctx.fillStyle = g; ctx.fill(path);
    ctx.shadowBlur = 0;

    if (!sil) {
      ctx.save(); ctx.clip(path);
      if (this.def.tier === 'shiny' || this.def.tier === 'chase') this.drawStreak(ctx, R);
      if (this.def.tier === 'glitter' || this.def.tier === 'chase') this.drawGlitter(ctx, R);
      ctx.restore();
    }
    // Soft highlight
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-R * 0.38, -R * 0.5, R * 0.2, R * 0.11, -0.6, 0, TAU); ctx.fill();
    this.drawEars(ctx, R, pal, 'front');

    if (sil) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = `700 ${Math.round(R * 0.9)}px Fredoka, system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, R * 0.05);
    } else {
      this.drawFace(ctx, R, sx, sy);
    }
    ctx.restore();
  }

  private path(R: number): Path2D {
    const pts = this.rho.map((p, i) => [Math.cos(this.ang[i]) * p * R, Math.sin(this.ang[i]) * p * R]);
    const p = new Path2D();
    // Closed Catmull-Rom spline through all points, as cubic Béziers.
    for (let i = 0; i < N; i++) {
      const p0 = pts[(i + N - 1) % N], p1 = pts[i], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N];
      if (i === 0) p.moveTo(p1[0], p1[1]);
      p.bezierCurveTo(
        p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6,
        p2[0], p2[1]
      );
    }
    p.closePath();
    return p;
  }

  private drawStreak(ctx: CanvasRenderingContext2D, R: number) {
    const x = ((this.t * 0.5) % 2) * 3 * R - 2 * R;
    const g = ctx.createLinearGradient(x - R * 0.4, -R, x + R * 0.4, R);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(-R * 2, -R * 2, R * 4, R * 4);
    // Pearly sheen
    ctx.fillStyle = 'rgba(255,240,255,0.12)'; ctx.fillRect(-R * 2, -R * 2, R * 4, R * 4);
  }

  private drawGlitter(ctx: CanvasRenderingContext2D, R: number) {
    for (let i = 0; i < 22; i++) {
      const a = i * 2.39996, d = Math.sqrt((i + 0.5) / 22) * R * 0.9;
      const tw = 0.5 + 0.5 * Math.sin(this.t * 4 + i * 1.7);
      ctx.fillStyle = i % 3 === 0 ? `rgba(255,255,255,${0.9 * tw})` : i % 3 === 1 ? `rgba(255,230,120,${0.8 * tw})` : `rgba(180,240,255,${0.8 * tw})`;
      const s = R * 0.05 * (0.6 + tw);
      ctx.save(); ctx.translate(Math.cos(a + this.t * 0.2) * d, Math.sin(a + this.t * 0.2) * d); ctx.rotate(i);
      ctx.fillRect(-s, -s / 2, s * 2, s);
      ctx.restore();
    }
  }

  private drawEars(ctx: CanvasRenderingContext2D, R: number, pal: SquishyDef['palette'], layer: 'back' | 'front') {
    const e = this.def.ears;
    if (!e || e === 'none') return;
    ctx.save();
    ctx.fillStyle = pal.base; ctx.strokeStyle = pal.shade; ctx.lineWidth = R * 0.05;
    const top = -this.sampleRest(Math.PI * 1.5) * R;
    if (layer === 'back') {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        if (e === 'cat') { ctx.moveTo(s * R * 0.75, top * 0.55); ctx.lineTo(s * R * 0.62, top * 1.18); ctx.lineTo(s * R * 0.2, top * 0.9); }
        else if (e === 'bunny') { ctx.ellipse(s * R * 0.35, top * 1.3, R * 0.17, R * 0.5, s * 0.15, 0, TAU); }
        else if (e === 'round') { ctx.arc(s * R * 0.62, top * 0.8, R * 0.22, 0, TAU); }
        else if (e === 'owl') { ctx.moveTo(s * R * 0.8, top * 0.5); ctx.lineTo(s * R * 0.72, top * 1.15); ctx.lineTo(s * R * 0.35, top * 0.85); }
        else if (e === 'frog') { ctx.arc(s * R * 0.45, top * 0.95, R * 0.28, 0, TAU); }
        else if (e === 'antenna') {
          ctx.moveTo(s * R * 0.2, top * 0.9); ctx.quadraticCurveTo(s * R * 0.5, top * 1.3, s * R * 0.42, top * 1.45);
          ctx.stroke(); ctx.beginPath(); ctx.arc(s * R * 0.42, top * 1.45, R * 0.1, 0, TAU);
        }
        else if (e === 'pup') continue;
        ctx.closePath(); ctx.fill();
        if (e === 'bunny' || e === 'cat') {
          ctx.fillStyle = pal.highlight; ctx.beginPath();
          if (e === 'bunny') ctx.ellipse(s * R * 0.35, top * 1.3, R * 0.08, R * 0.34, s * 0.15, 0, TAU);
          else { ctx.moveTo(s * R * 0.62, top * 0.72); ctx.lineTo(s * R * 0.58, top * 1.05); ctx.lineTo(s * R * 0.33, top * 0.88); }
          ctx.fill(); ctx.fillStyle = pal.base;
        }
      }
    } else if (e === 'pup') {
      ctx.fillStyle = pal.shade;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * R * 0.82, top * 0.3, R * 0.2, R * 0.38, s * -0.4, 0, TAU); ctx.fill(); }
    } else if (e === 'frog') {
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * R * 0.45, top * 0.95, R * 0.16, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2a1838'; ctx.beginPath(); ctx.arc(s * R * 0.45, top * 0.95, R * 0.08, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawFace(ctx: CanvasRenderingContext2D, R: number, sx: number, sy: number) {
    const { eyes, mouth } = this.def.face;
    const frog = this.def.ears === 'frog';
    // Undo the squash for the face so it stays round, but let it ride the body.
    ctx.save();
    ctx.scale(1 / sx, 1 / sy);
    ctx.translate(0, R * 0.1 * (sy - 1));
    const ex = R * 0.32, ey = -R * 0.08, er = R * 0.15;
    const sqz = this.squint;
    const blink = Math.sin(this.t * 0.7 + this.x) > 0.992;
    const ink = '#2a1838';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = R * 0.06;

    if (!frog) for (const s of [-1, 1]) {
      const x = s * ex;
      if (sqz > 0.5 || blink) { // squint: > < shapes
        ctx.beginPath(); ctx.moveTo(x - s * er * 0.7, ey - er * 0.6); ctx.lineTo(x + s * er * 0.5, ey); ctx.lineTo(x - s * er * 0.7, ey + er * 0.6); ctx.stroke();
        continue;
      }
      switch (eyes) {
        case 'sleepy': ctx.beginPath(); ctx.arc(x, ey - er * 0.3, er * 0.8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); break;
        case 'happy': ctx.beginPath(); ctx.arc(x, ey + er * 0.4, er * 0.8, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke(); break;
        case 'dot': ctx.beginPath(); ctx.arc(x, ey, er * 0.55, 0, TAU); ctx.fill(); break;
        case 'star': starPath(ctx, x, ey, er * 1.1, er * 0.45); ctx.fillStyle = '#fff6a8'; ctx.fill(); ctx.lineWidth = R * 0.035; ctx.stroke(); ctx.lineWidth = R * 0.06; ctx.fillStyle = ink; break;
        default: { // big, sparkle
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, ey, er * 1.05, er * 1.2, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(x + er * 0.15, ey + er * 0.15, er * 0.7, 0, TAU); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + er * 0.38, ey - er * 0.2, er * 0.24, 0, TAU); ctx.fill();
          if (eyes === 'sparkle') { ctx.beginPath(); ctx.arc(x - er * 0.1, ey + er * 0.45, er * 0.12, 0, TAU); ctx.fill(); }
          ctx.fillStyle = ink;
        }
      }
    }
    // Cheeks
    ctx.fillStyle = 'rgba(255,110,150,0.35)';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * R * 0.55, R * 0.12, R * 0.12, R * 0.07, 0, 0, TAU); ctx.fill(); }
    // Mouth
    const my = R * 0.18;
    ctx.fillStyle = ink;
    if (sqz > 0.5) { ctx.beginPath(); ctx.ellipse(0, my + R * 0.02, R * 0.09, R * 0.11, 0, 0, TAU); ctx.fill(); }
    else switch (mouth) {
      case 'open': ctx.beginPath(); ctx.arc(0, my - R * 0.03, R * 0.13, 0, Math.PI); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ff7aa2'; ctx.beginPath(); ctx.arc(0, my + R * 0.05, R * 0.06, 0, Math.PI); ctx.fill(); break;
      case 'o': ctx.beginPath(); ctx.arc(0, my, R * 0.06, 0, TAU); ctx.fill(); break;
      case 'cat': ctx.beginPath(); ctx.arc(-R * 0.07, my, R * 0.07, 0, Math.PI); ctx.arc(R * 0.07, my, R * 0.07, 0, Math.PI); ctx.stroke(); break;
      case 'tongue': ctx.beginPath(); ctx.arc(0, my - R * 0.02, R * 0.12, 0.1, Math.PI - 0.1); ctx.stroke();
        ctx.fillStyle = '#ff7aa2'; ctx.beginPath(); ctx.ellipse(R * 0.04, my + R * 0.11, R * 0.06, R * 0.07, 0, 0, TAU); ctx.fill(); break;
      case 'grin': ctx.beginPath(); ctx.arc(0, my - R * 0.06, R * 0.17, 0.15, Math.PI - 0.15); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(-R * 0.1, my - R * 0.03, R * 0.2, R * 0.04); break;
      default: ctx.beginPath(); ctx.arc(0, my - R * 0.04, R * 0.11, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    ctx.restore();
  }
}

function restShape(shape: SquishyDef['shape'], a: number): number {
  const c = Math.cos(a), s = Math.sin(a);
  switch (shape) {
    case 'cube': return 0.92 * Math.pow(Math.abs(c) ** 4 + Math.abs(s) ** 4, -0.25);
    case 'drop': return 0.9 + 0.32 * Math.max(0, -s) ** 6 - 0.04 * Math.max(0, s);
    case 'critter': return 1 / Math.sqrt((c / 1.08) ** 2 + (s / 0.92) ** 2);
    default: return 1 / Math.sqrt((c / 1.03) ** 2 + (s / 0.97) ** 2);
  }
}

function area(rho: number[], ang: number[]) {
  let a = 0;
  for (let i = 0; i < rho.length; i++) {
    const j = (i + 1) % rho.length;
    a += 0.5 * rho[i] * rho[j] * Math.sin(((ang[j] - ang[i]) + TAU) % TAU);
  }
  return a;
}

export function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, ro: number, ri: number) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? ri : ro;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}
