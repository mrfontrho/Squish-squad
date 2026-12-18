import { describe, expect, it } from 'vitest';
import { ECONOMY } from '../src/core/config';
import { canOpenBox, localDate, meltValue, roundPayout } from '../src/core/economy';
import { nextDifficulty } from '../src/core/difficulty';
import { defaultSettings } from '../src/core/save';
import type { Profile } from '../src/core/types';

const profile = (over: Partial<Profile> = {}): Profile => ({
  id: 'p', avatar: 'bear', color: '#f00', goo: 0, owned: {}, dupStreak: 0, difficulty: {}, diffRun: {},
  boxesToday: { date: '', count: 0 }, stats: { rounds: 0, boxes: 0 }, unlocks: [], freeBoxes: 0, createdAt: 0, ...over
});

describe('roundPayout', () => {
  it('pays 10 minimum, 30 maximum, in steps of 5', () => {
    expect(roundPayout(0)).toBe(10);
    expect(roundPayout(-1)).toBe(10);
    expect(roundPayout(NaN)).toBe(10);
    expect(roundPayout(1)).toBe(30);
    expect(roundPayout(2)).toBe(30);
    expect(roundPayout(0.5)).toBe(20);
    for (let i = 0; i <= 100; i++) expect(roundPayout(i / 100) % 5).toBe(0);
  });
  it('applies the parent multiplier', () => {
    expect(roundPayout(0, 0.5)).toBe(5);
    expect(roundPayout(1, 2)).toBe(60);
  });
});

describe('meltValue', () => {
  it('matches the table', () => {
    expect(meltValue('common')).toBe(10);
    expect(meltValue('shiny')).toBe(20);
    expect(meltValue('glitter')).toBe(40);
    expect(meltValue('chase')).toBe(100);
  });
});

describe('boxes', () => {
  it('needs 50 goo or a free box', () => {
    const s = defaultSettings();
    expect(canOpenBox(profile({ goo: 49 }), s)).toBe('need-goo');
    expect(canOpenBox(profile({ goo: ECONOMY.boxPrice }), s)).toBe('ok');
    expect(canOpenBox(profile({ freeBoxes: 1 }), s)).toBe('ok');
  });
  it('sleeps at the daily limit, counted on the local date', () => {
    const s = { ...defaultSettings(), dailyBoxLimit: 3 as const };
    const today = localDate();
    expect(canOpenBox(profile({ goo: 500, boxesToday: { date: today, count: 3 } }), s)).toBe('sleeping');
    expect(canOpenBox(profile({ goo: 500, boxesToday: { date: '2000-01-01', count: 3 } }), s)).toBe('ok');
  });
  it('uses the local calendar date', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('nextDifficulty', () => {
  it('goes up after 3 strong rounds', () => {
    let s = { level: 1 as 1 | 2 | 3, run: 0 };
    s = nextDifficulty(s.level, s.run, 0.9); s = nextDifficulty(s.level, s.run, 0.9);
    expect(s.level).toBe(1);
    s = nextDifficulty(s.level, s.run, 0.9);
    expect(s.level).toBe(2);
  });
  it('goes down after 2 weak rounds and never below Easy', () => {
    let s = { level: 2 as 1 | 2 | 3, run: 0 };
    s = nextDifficulty(s.level, s.run, 0.1); s = nextDifficulty(s.level, s.run, 0.1);
    expect(s.level).toBe(1);
    s = nextDifficulty(s.level, s.run, 0.1); s = nextDifficulty(s.level, s.run, 0.1);
    expect(s.level).toBe(1);
  });
  it('a middle round breaks a run', () => {
    let s = { level: 1 as 1 | 2 | 3, run: 0 };
    s = nextDifficulty(s.level, s.run, 0.9); s = nextDifficulty(s.level, s.run, 0.9);
    s = nextDifficulty(s.level, s.run, 0.5); s = nextDifficulty(s.level, s.run, 0.9);
    expect(s.level).toBe(1);
  });
});
