/** Face avatars, drawn as SVG so they need no image files. */
export const AVATARS = ['bear', 'cat', 'bunny', 'frog', 'fox', 'panda', 'owl', 'pup'] as const;
export const COLORS = ['#ff5fa2', '#3fa7ff', '#2ec27e', '#ffb020', '#9b5cff', '#ff6b3d'];

export function avatarSVG(kind: string, color: string): string {
  const ink = '#2a1838';
  const ears: Record<string, string> = {
    bear: `<circle cx="14" cy="14" r="8" fill="${color}"/><circle cx="50" cy="14" r="8" fill="${color}"/><circle cx="14" cy="14" r="4" fill="#fff" opacity=".5"/><circle cx="50" cy="14" r="4" fill="#fff" opacity=".5"/>`,
    cat: `<path d="M8 26 L12 4 L28 16 Z M56 26 L52 4 L36 16 Z" fill="${color}"/>`,
    bunny: `<ellipse cx="22" cy="10" rx="6" ry="14" fill="${color}"/><ellipse cx="42" cy="10" rx="6" ry="14" fill="${color}"/><ellipse cx="22" cy="10" rx="2.5" ry="9" fill="#fff" opacity=".6"/><ellipse cx="42" cy="10" rx="2.5" ry="9" fill="#fff" opacity=".6"/>`,
    frog: `<circle cx="18" cy="16" r="10" fill="${color}"/><circle cx="46" cy="16" r="10" fill="${color}"/>`,
    fox: `<path d="M6 30 L10 2 L30 18 Z M58 30 L54 2 L34 18 Z" fill="${color}"/><path d="M10 24 L12 8 L24 18 Z M54 24 L52 8 L40 18 Z" fill="#fff" opacity=".55"/>`,
    panda: `<circle cx="14" cy="14" r="8" fill="${ink}"/><circle cx="50" cy="14" r="8" fill="${ink}"/>`,
    owl: `<path d="M10 22 L12 4 L26 14 Z M54 22 L52 4 L38 14 Z" fill="${color}"/>`,
    pup: ``
  };
  const eyes = kind === 'frog'
    ? `<circle cx="18" cy="16" r="5" fill="#fff"/><circle cx="46" cy="16" r="5" fill="#fff"/><circle cx="19" cy="17" r="2.6" fill="${ink}"/><circle cx="45" cy="17" r="2.6" fill="${ink}"/>`
    : kind === 'owl'
    ? `<circle cx="22" cy="31" r="8" fill="#fff"/><circle cx="42" cy="31" r="8" fill="#fff"/><circle cx="23" cy="32" r="4" fill="${ink}"/><circle cx="41" cy="32" r="4" fill="${ink}"/><path d="M29 38 L32 43 L35 38 Z" fill="#ffb020"/>`
    : kind === 'panda'
    ? `<ellipse cx="22" cy="31" rx="6" ry="7" fill="${ink}"/><ellipse cx="42" cy="31" rx="6" ry="7" fill="${ink}"/><circle cx="23" cy="31" r="2.5" fill="#fff"/><circle cx="41" cy="31" r="2.5" fill="#fff"/>`
    : `<circle cx="23" cy="31" r="3.6" fill="${ink}"/><circle cx="41" cy="31" r="3.6" fill="${ink}"/><circle cx="24.2" cy="29.8" r="1.2" fill="#fff"/><circle cx="42.2" cy="29.8" r="1.2" fill="#fff"/>`;
  const mouth = kind === 'owl' ? '' : kind === 'cat' || kind === 'fox'
    ? `<path d="M26 41 Q29 45 32 41 Q35 45 38 41" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/><path d="M30 37 L34 37 L32 39.5 Z" fill="${ink}"/>`
    : kind === 'pup'
    ? `<ellipse cx="32" cy="38" rx="4" ry="3" fill="${ink}"/><path d="M27 43 Q32 48 37 43" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="34" cy="47" rx="3" ry="3.6" fill="#ff7aa2"/>`
    : `<path d="M26 41 Q32 47 38 41" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>`;
  const head = kind === 'panda' ? '#ffffff' : color;
  const pupEars = kind === 'pup' ? `<ellipse cx="9" cy="30" rx="7" ry="14" fill="${shade(color)}" transform="rotate(15 9 30)"/><ellipse cx="55" cy="30" rx="7" ry="14" fill="${shade(color)}" transform="rotate(-15 55 30)"/>` : '';
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${ears[kind] ?? ''}<ellipse cx="32" cy="35" rx="25" ry="23" fill="${head}"/>${pupEars}<ellipse cx="22" cy="27" rx="6" ry="3" fill="#fff" opacity=".35"/><ellipse cx="15" cy="40" rx="4.5" ry="2.8" fill="#ff7aa2" opacity=".5"/><ellipse cx="49" cy="40" rx="4.5" ry="2.8" fill="#ff7aa2" opacity=".5"/>${eyes}${mouth}</svg>`;
}

function shade(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * 0.75).toString(16).padStart(2, '0');
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
}
