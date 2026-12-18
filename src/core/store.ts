import { ECONOMY } from './config';
import { getSquishy } from './catalog';
import { nextDifficulty } from './difficulty';
import { boxesOpenedToday, canOpenBox, localDate, meltValue, roundPayout } from './economy';
import { applyBox, rollBox, type BoxResult } from './loot';
import { browserKV, loadSave, writeSave, type KV } from './save';
import type { Level, Profile, SaveFile } from './types';

let kv: KV;
export let save: SaveFile;
let chain: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

export async function initStore(store?: KV) {
  kv = store ?? (await browserKV());
  save = await loadSave(kv);
}

/** Write after every change. Writes are queued so they never overlap. */
export function persist(): Promise<void> {
  const snapshot = structuredClone(save);
  chain = chain.then(() => writeSave(kv, snapshot)).catch(err => console.warn('save failed', err));
  listeners.forEach(f => f());
  return chain;
}

export const onChange = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };

export function active(): Profile | undefined {
  return save.profiles.find(p => p.id === save.activeProfileId);
}
function must(): Profile {
  const p = active();
  if (!p) throw new Error('no active profile');
  return p;
}

export function setActive(id: string | undefined) { save.activeProfileId = id; return persist(); }

export function createProfile(avatar: string, color: string, startLevel: Level, name?: string): Profile {
  const p: Profile = {
    id: Math.random().toString(36).slice(2, 10),
    name: name?.trim() || undefined,
    avatar, color,
    goo: 0, owned: {}, dupStreak: 0,
    difficulty: { 'squish-pop': startLevel },
    diffRun: {},
    boxesToday: { date: localDate(), count: 0 },
    stats: { rounds: 0, boxes: 0 },
    unlocks: [],
    freeBoxes: ECONOMY.welcomeFreeBoxes,
    createdAt: Date.now()
  };
  save.profiles.push(p);
  save.activeProfileId = p.id;
  persist();
  return p;
}

export function levelFor(gameId: string): Level {
  const p = must();
  return p.difficulty[gameId] ?? (Object.values(p.difficulty)[0] as Level | undefined) ?? 1;
}

/** Pay out a round (completed or quit). Returns the goo earned. */
export function finishRound(gameId: string, perf: number, completed: boolean): number {
  const p = must();
  const goo = roundPayout(completed ? perf : 0, save.settings.gooMultiplier);
  p.goo += goo;
  p.stats.rounds++;
  if (completed) {
    const d = nextDifficulty(levelFor(gameId), p.diffRun[gameId] ?? 0, perf);
    p.difficulty[gameId] = d.level;
    p.diffRun[gameId] = d.run;
  }
  persist();
  return goo;
}

/** Pay for, roll and record a box in one save, before any animation, so a force-close loses nothing. */
export function openBox(seriesId: string, rng: () => number = Math.random): BoxResult | null {
  const p = must();
  if (canOpenBox(p, save.settings) !== 'ok') return null;
  if (p.freeBoxes > 0) p.freeBoxes--;
  else p.goo -= ECONOMY.boxPrice;
  const res = rollBox(seriesId, p, rng);
  const next = applyBox(p, res);
  p.owned = next.owned;
  p.dupStreak = next.dupStreak;
  const today = localDate();
  p.boxesToday = { date: today, count: boxesOpenedToday(p, today) + 1 };
  p.stats.boxes++;
  p.pendingReveal = { squishyId: res.squishy.id, isNew: res.isNew };
  persist();
  return res;
}

export function clearReveal() {
  const p = must();
  if (p.pendingReveal) { p.pendingReveal = undefined; persist(); }
}

/** Melt one duplicate into goo. Returns goo gained, or 0. */
export function melt(id: string): number {
  const p = must();
  const def = getSquishy(id);
  if (!def || (p.owned[id] ?? 0) < 2) return 0;
  p.owned[id]--;
  const g = meltValue(def.tier, save.settings.gooMultiplier);
  p.goo += g;
  persist();
  return g;
}

export function setMuted(m: boolean) { save.settings.muted = m; persist(); }
