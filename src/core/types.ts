export type Tier = 'common' | 'shiny' | 'glitter' | 'chase';
export type Shape = 'sphere' | 'cube' | 'drop' | 'critter';

export interface SquishyDef {
  id: string;
  name: string;
  series: string;
  tier: Tier;
  shape: Shape;
  palette: { base: string; shade: string; highlight: string };
  face: { eyes: string; mouth: string };
  sound: string;
  idle: string;
  ears?: 'cat' | 'bunny' | 'round' | 'pup' | 'frog' | 'owl' | 'antenna' | 'none';
}

export interface SeriesDef {
  id: string;
  name: string;
  box: { base: string; accent: string; pattern: 'stripes' | 'leaves' | 'stars' | 'bubbles' };
  bg: string;
}

export interface Catalog {
  series: SeriesDef[];
  squishies: SquishyDef[];
}

export type Level = 1 | 2 | 3;

export interface Profile {
  id: string;
  name?: string;
  avatar: string;
  color: string;
  goo: number;
  owned: Record<string, number>;
  dupStreak: number;
  difficulty: Record<string, Level>;
  /** Strong/weak round run per mini-game: positive = strong rounds in a row, negative = weak. */
  diffRun: Record<string, number>;
  boxesToday: { date: string; count: number };
  stats: { rounds: number; boxes: number };
  unlocks: string[];
  /** Free blind boxes waiting (the welcome gift). */
  freeBoxes: number;
  /** A box already paid for and rolled whose reveal has not been seen yet. */
  pendingReveal?: { squishyId: string; isNew: boolean };
  createdAt: number;
}

export interface Settings {
  sfx: number;
  music: number;
  dailyBoxLimit: 0 | 3 | 5 | 10;
  tilt: boolean;
  gooMultiplier: 0.5 | 1 | 2;
  muted: boolean;
}

export interface SaveFile {
  version: number;
  profiles: Profile[];
  activeProfileId?: string;
  settings: Settings;
}
