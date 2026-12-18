import { ECONOMY, TIERS } from './config';
import { CATALOG, seriesItems } from './catalog';
import type { Catalog, Profile, SquishyDef, Tier } from './types';

export type Rng = () => number;

export interface BoxResult {
  squishy: SquishyDef;
  isNew: boolean;
  /** True when the 3-duplicates guarantee forced an uncollected squishy. */
  guaranteed: boolean;
}

/** Odds for each tier, in percent, for a profile and series, after the re-weighting rule. */
export function tierOdds(seriesId: string, profile: Pick<Profile, 'owned'>, cat: Catalog = CATALOG): Record<Tier, number> {
  const items = seriesItems(seriesId, cat);
  const present = new Set(items.map(i => i.tier));
  const odds = {} as Record<Tier, number>;
  for (const t of TIERS) odds[t] = present.has(t) ? ECONOMY.odds[t] : 0;

  const missing = items.filter(i => !profile.owned[i.id]);
  const missingTiers = new Set(missing.map(i => i.tier));
  if (missingTiers.size === 1) {
    const [t] = [...missingTiers];
    if (odds[t] < ECONOMY.reweightFloor) {
      const others = TIERS.filter(x => x !== t);
      const otherSum = others.reduce((a, x) => a + odds[x], 0);
      const rest = 100 - ECONOMY.reweightFloor;
      for (const x of others) odds[x] = otherSum ? (odds[x] / otherSum) * rest : 0;
      odds[t] = ECONOMY.reweightFloor;
    }
  }
  const sum = TIERS.reduce((a, x) => a + odds[x], 0) || 1;
  for (const t of TIERS) odds[t] = (odds[t] / sum) * 100;
  return odds;
}

function pickWeighted<T>(entries: [T, number][], rng: Rng): T {
  const total = entries.reduce((a, [, w]) => a + w, 0);
  let r = rng() * total;
  for (const [v, w] of entries) {
    if (r < w) return v;
    r -= w;
  }
  return entries[entries.length - 1][0];
}

function pickOne<T>(arr: T[], rng: Rng): T {
  return arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];
}

/**
 * Roll one blind box. Pure: it reads the profile but never changes it.
 * Applies the tier odds, the guaranteed-new rule after 3 duplicates in a row,
 * and the re-weighting rule when only one tier is left to collect.
 */
export function rollBox(seriesId: string, profile: Pick<Profile, 'owned' | 'dupStreak'>, rng: Rng = Math.random, cat: Catalog = CATALOG): BoxResult {
  const items = seriesItems(seriesId, cat);
  if (!items.length) throw new Error(`Unknown series: ${seriesId}`);
  const missing = items.filter(i => !profile.owned[i.id]);

  if (profile.dupStreak >= ECONOMY.dupGuarantee && missing.length) {
    const odds = tierOdds(seriesId, profile, cat);
    const tiers = TIERS.filter(t => missing.some(i => i.tier === t));
    const tier = pickWeighted(tiers.map(t => [t, odds[t]] as [Tier, number]), rng);
    const squishy = pickOne(missing.filter(i => i.tier === tier), rng);
    return { squishy, isNew: true, guaranteed: true };
  }

  const odds = tierOdds(seriesId, profile, cat);
  const tier = pickWeighted(TIERS.map(t => [t, odds[t]] as [Tier, number]), rng);
  const squishy = pickOne(items.filter(i => i.tier === tier), rng);
  return { squishy, isNew: !profile.owned[squishy.id], guaranteed: false };
}

/** Apply a box result to a profile (returns a new profile). */
export function applyBox<P extends Pick<Profile, 'owned' | 'dupStreak'>>(profile: P, res: BoxResult): P {
  return {
    ...profile,
    owned: { ...profile.owned, [res.squishy.id]: (profile.owned[res.squishy.id] ?? 0) + 1 },
    dupStreak: res.isNew ? 0 : profile.dupStreak + 1
  };
}

export function seriesProgress(seriesId: string, owned: Record<string, number>, cat: Catalog = CATALOG) {
  const items = seriesItems(seriesId, cat);
  return { have: items.filter(i => owned[i.id]).length, total: items.length };
}
