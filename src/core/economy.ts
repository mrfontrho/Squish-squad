import { ECONOMY } from './config';
import type { Profile, Settings, Tier } from './types';

/** Goo for one round. perf is 0..1. Payout = 10 + bonus (0–20), rounded to the nearest 5, then the parent multiplier. */
export function roundPayout(perf: number, multiplier: Settings['gooMultiplier'] = 1): number {
  const p = Math.max(0, Math.min(1, Number.isFinite(perf) ? perf : 0));
  const raw = ECONOMY.gooMin + p * ECONOMY.gooBonusMax;
  const base = Math.max(ECONOMY.gooMin, Math.min(ECONOMY.gooMax, Math.round(raw / 5) * 5));
  return Math.round(base * multiplier);
}

export function meltValue(tier: Tier, multiplier: Settings['gooMultiplier'] = 1): number {
  return Math.round(ECONOMY.meltValue[tier] * multiplier);
}

/** Local calendar date (never UTC), e.g. 2026-12-18. */
export function localDate(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function boxesOpenedToday(p: Profile, today = localDate()): number {
  return p.boxesToday.date === today ? p.boxesToday.count : 0;
}

export function dailyLimitReached(p: Profile, s: Settings, today = localDate()): boolean {
  return s.dailyBoxLimit > 0 && boxesOpenedToday(p, today) >= s.dailyBoxLimit;
}

export type BoxBlock = 'ok' | 'sleeping' | 'need-goo';

export function canOpenBox(p: Profile, s: Settings, today = localDate()): BoxBlock {
  if (dailyLimitReached(p, s, today)) return 'sleeping';
  if (p.freeBoxes > 0 || p.goo >= ECONOMY.boxPrice) return 'ok';
  return 'need-goo';
}
