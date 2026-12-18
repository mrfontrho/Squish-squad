import { describe, expect, it } from 'vitest';
import { ECONOMY, TIERS } from '../src/core/config';
import { CATALOG, seriesItems } from '../src/core/catalog';
import { applyBox, rollBox, tierOdds } from '../src/core/loot';
import type { Tier } from '../src/core/types';

/** Small seeded RNG (mulberry32) so test runs are repeatable. */
function seeded(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('catalog', () => {
  it('has 4 series of 9 with 5 common, 2 shiny, 1 glitter, 1 chase', () => {
    expect(CATALOG.series).toHaveLength(4);
    expect(CATALOG.squishies).toHaveLength(36);
    for (const s of CATALOG.series) {
      const items = seriesItems(s.id);
      const n = (t: Tier) => items.filter(i => i.tier === t).length;
      expect([n('common'), n('shiny'), n('glitter'), n('chase')]).toEqual([5, 2, 1, 1]);
    }
    expect(new Set(CATALOG.squishies.map(s => s.id)).size).toBe(36);
  });
});

describe('rollBox', () => {
  it('matches the odds table within ±1% over 100,000 rolls', () => {
    const rng = seeded(42), counts: Record<string, number> = {};
    // A profile that owns at least one of every tier, so re-weighting never applies.
    const owned: Record<string, number> = {};
    for (const s of seriesItems('sweet-shop')) owned[s.id] = 1;
    const N = 100_000;
    for (let i = 0; i < N; i++) {
      const r = rollBox('sweet-shop', { owned, dupStreak: 0 }, rng);
      counts[r.squishy.tier] = (counts[r.squishy.tier] ?? 0) + 1;
    }
    for (const t of TIERS) expect(Math.abs((counts[t] / N) * 100 - ECONOMY.odds[t])).toBeLessThan(1);
  });

  it('matches the odds for a brand-new profile too', () => {
    const rng = seeded(7), counts: Record<string, number> = {}, N = 100_000;
    for (let i = 0; i < N; i++) {
      const t = rollBox('space-goo', { owned: {}, dupStreak: 0 }, rng).squishy.tier;
      counts[t] = (counts[t] ?? 0) + 1;
    }
    for (const t of TIERS) expect(Math.abs((counts[t] / N) * 100 - ECONOMY.odds[t])).toBeLessThan(1);
  });

  it('only returns squishies from the chosen series', () => {
    const rng = seeded(1);
    for (let i = 0; i < 500; i++) expect(rollBox('glow-lab', { owned: {}, dupStreak: 0 }, rng).squishy.series).toBe('glow-lab');
  });

  it('guarantees a new squishy after 3 duplicates in a row', () => {
    const items = seriesItems('critter-club');
    const owned: Record<string, number> = {};
    items.slice(0, 7).forEach(i => (owned[i.id] = 2));
    const rng = seeded(3);
    for (let i = 0; i < 2000; i++) {
      const r = rollBox('critter-club', { owned, dupStreak: 3 }, rng);
      expect(owned[r.squishy.id]).toBeUndefined();
      expect(r.isNew).toBe(true);
    }
  });

  it('counts the duplicate streak and resets it on a new squishy', () => {
    let p = { owned: {} as Record<string, number>, dupStreak: 0 };
    const rng = seeded(9);
    let maxStreak = 0;
    for (let i = 0; i < 3000; i++) {
      const r = rollBox('sweet-shop', p, rng);
      p = applyBox(p, r);
      if (r.isNew) expect(p.dupStreak).toBe(0);
      maxStreak = Math.max(maxStreak, p.dupStreak);
      if (Object.keys(p.owned).length === 9) p = { owned: {}, dupStreak: 0 };
    }
    // Never more than 3 duplicates before a guaranteed new one.
    expect(maxStreak).toBeLessThanOrEqual(3);
  });

  it('re-weights when only one tier is left to collect', () => {
    const items = seriesItems('space-goo');
    const owned: Record<string, number> = {};
    items.filter(i => i.tier !== 'chase').forEach(i => (owned[i.id] = 1));
    const odds = tierOdds('space-goo', { owned });
    expect(odds.chase).toBeCloseTo(ECONOMY.reweightFloor, 5);
    expect(TIERS.reduce((a, t) => a + odds[t], 0)).toBeCloseTo(100, 5);
    const rng = seeded(11), N = 50_000;
    let chase = 0;
    for (let i = 0; i < N; i++) if (rollBox('space-goo', { owned, dupStreak: 0 }, rng).squishy.tier === 'chase') chase++;
    expect(Math.abs((chase / N) * 100 - ECONOMY.reweightFloor)).toBeLessThan(1);
  });

  it('does not re-weight while several tiers are missing', () => {
    expect(tierOdds('sweet-shop', { owned: {} })).toEqual(ECONOMY.odds);
  });
});
