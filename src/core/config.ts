import type { Tier } from './types';

/** Every tunable economy number lives here. */
export const ECONOMY = {
  gooMin: 10,
  gooBonusMax: 20,
  gooMax: 30,
  boxPrice: 50,
  pickPrice: 200,
  welcomeFreeBoxes: 1,
  meltValue: { common: 10, shiny: 20, glitter: 40, chase: 100 } as Record<Tier, number>,
  /** Guaranteed-new box after this many duplicates in a row. */
  dupGuarantee: 3,
  /** When every uncollected item in a series shares one tier, that tier's odds rise to at least this percent. */
  reweightFloor: 50,
  /** Box odds, in percent. */
  odds: { common: 65, shiny: 23, glitter: 9, chase: 3 } as Record<Tier, number>,
  /** Round length in seconds. */
  roundSeconds: 60,
  /** Adaptive difficulty: go up after this many strong rounds, down after this many weak ones. */
  strongToLevelUp: 3,
  weakToLevelDown: 2
};

export const TIERS: Tier[] = ['common', 'shiny', 'glitter', 'chase'];

export const TIER_COLORS: Record<Tier, string> = {
  common: '#7fc8ff',
  shiny: '#ffd166',
  glitter: '#c77dff',
  chase: '#ff4d8d'
};
