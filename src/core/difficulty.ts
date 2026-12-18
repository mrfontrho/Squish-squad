import { ECONOMY } from './config';
import type { Level } from './types';

export const STRONG = 0.7;
export const WEAK = 0.35;

/**
 * Adaptive difficulty. run > 0 counts strong rounds in a row, run < 0 weak rounds in a row.
 * Up after 3 strong rounds, down after 2 weak ones.
 */
export function nextDifficulty(level: Level, run: number, perf: number): { level: Level; run: number } {
  if (perf >= STRONG) {
    const r = run > 0 ? run + 1 : 1;
    if (r >= ECONOMY.strongToLevelUp && level < 3) return { level: (level + 1) as Level, run: 0 };
    return { level, run: r };
  }
  if (perf < WEAK) {
    const r = run < 0 ? run - 1 : -1;
    if (-r >= ECONOMY.weakToLevelDown && level > 1) return { level: (level - 1) as Level, run: 0 };
    return { level, run: r };
  }
  return { level, run: 0 };
}
