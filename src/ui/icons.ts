/** Inline SVG icons. Kids read these instead of words. */
const s = (body: string, vb = '0 0 48 48') =>
  `<svg viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;

export const ICON = {
  back: s('<path d="M30 8 L14 24 L30 40" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'),
  play: s('<path d="M15 9 L39 24 L15 39 Z" fill="currentColor" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>'),
  pause: s('<rect x="12" y="10" width="9" height="28" rx="3" fill="currentColor"/><rect x="27" y="10" width="9" height="28" rx="3" fill="currentColor"/>'),
  home: s('<path d="M8 23 L24 9 L40 23" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 21 V39 H35 V21" fill="currentColor"/><rect x="20" y="28" width="8" height="11" rx="2" fill="#fff" opacity=".7"/>'),
  box: s('<path d="M6 17 L24 9 L42 17 L42 37 L24 44 L6 37 Z" fill="currentColor"/><path d="M6 17 L24 25 L42 17 M24 25 V44" fill="none" stroke="#fff" stroke-width="2.5" opacity=".7"/><circle cx="24" cy="15" r="3" fill="#fff" opacity=".8"/>'),
  shelf: s('<rect x="5" y="20" width="38" height="5" rx="2" fill="currentColor"/><rect x="5" y="38" width="38" height="5" rx="2" fill="currentColor"/><circle cx="14" cy="13" r="6" fill="currentColor" opacity=".75"/><circle cx="30" cy="14" r="5" fill="currentColor" opacity=".75"/><rect x="18" y="28" width="10" height="10" rx="4" fill="currentColor" opacity=".75"/><circle cx="36" cy="32" r="5" fill="currentColor" opacity=".75"/>'),
  soundOn: s('<path d="M8 18 H16 L26 9 V39 L16 30 H8 Z" fill="currentColor"/><path d="M32 16 Q37 24 32 32 M36 11 Q44 24 36 37" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>'),
  soundOff: s('<path d="M8 18 H16 L26 9 V39 L16 30 H8 Z" fill="currentColor"/><path d="M32 18 L42 30 M42 18 L32 30" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>'),
  check: s('<path d="M10 25 L20 35 L38 13" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'),
  again: s('<path d="M36 18 A14 14 0 1 0 38 28" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M28 16 L38 18 L38 7" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'),
  question: s('<path d="M17 17 Q17 9 24 9 Q32 9 32 17 Q32 22 26 24 Q24 25 24 29" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><circle cx="24" cy="38" r="3.6" fill="currentColor"/>'),
  goo: s('<path d="M24 5 C24 5 38 21 38 30 A14 14 0 0 1 10 30 C10 21 24 5 24 5 Z" fill="currentColor"/><ellipse cx="18" cy="29" rx="3" ry="5" fill="#fff" opacity=".55"/>'),
  gift: s('<rect x="7" y="19" width="34" height="9" rx="2" fill="currentColor"/><rect x="10" y="28" width="28" height="14" rx="2" fill="currentColor" opacity=".85"/><rect x="21" y="19" width="6" height="23" fill="#fff" opacity=".7"/><path d="M24 19 C18 8 10 12 16 19 M24 19 C30 8 38 12 32 19" fill="none" stroke="currentColor" stroke-width="3.5"/>'),
  moon: s('<path d="M30 6 A18 18 0 1 0 42 32 A14 14 0 1 1 30 6 Z" fill="currentColor"/>'),
  plus: s('<path d="M24 10 V38 M10 24 H38" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>'),
  skip: s('<path d="M8 10 L24 24 L8 38 Z M24 10 L40 24 L24 38 Z" fill="currentColor"/>'),
  melt: s('<path d="M10 14 Q10 8 16 8 H32 Q38 8 38 14 V22 Q38 26 35 26 Q33 26 33 30 V36 Q33 40 30 40 Q27 40 27 36 V30 Q27 27 24 27 Q21 27 21 31 Q21 34 18 34 Q15 34 15 31 V28 Q15 26 12.5 26 Q10 26 10 22 Z" fill="currentColor"/>'),
  hand: s('<path d="M18 26 V9 Q18 5 21.5 5 Q25 5 25 9 V21 L35 23 Q40 24 39 30 L37 40 Q36 44 31 44 H22 Q18 44 16 41 L9 31 Q7 27 11 26 Q14 25 18 30" fill="#fff" stroke="#2a1838" stroke-width="3" stroke-linejoin="round"/>'),
  arrowUp: s('<path d="M24 40 V10 M12 21 L24 9 L36 21" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'),
  star: s('<path d="M24 5 L29.5 17.5 L43 18.5 L32.5 27.5 L36 41 L24 33.5 L12 41 L15.5 27.5 L5 18.5 L18.5 17.5 Z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'),
  squish: s('<ellipse cx="24" cy="31" rx="19" ry="11" fill="currentColor"/><path d="M24 4 V14 M17 9 L24 16 L31 9" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>')
};
