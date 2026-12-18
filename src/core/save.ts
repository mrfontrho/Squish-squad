import type { Profile, SaveFile, Settings } from './types';

export const SAVE_VERSION = 1;
const KEY = 'squish-squad.save';
const TMP = KEY + '.tmp';
const BAK = KEY + '.bak';

/** A tiny async key-value store. IndexedDB in the app, memory in tests. */
export interface KV {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
  del(key: string): Promise<void>;
}

export function memoryKV(init: Record<string, string> = {}): KV & { data: Record<string, string> } {
  const data = { ...init };
  return {
    data,
    async get(k) { return data[k]; },
    async set(k, v) { data[k] = v; },
    async del(k) { delete data[k]; }
  };
}

export function localStorageKV(): KV {
  return {
    async get(k) { return localStorage.getItem(k) ?? undefined; },
    async set(k, v) { localStorage.setItem(k, v); },
    async del(k) { localStorage.removeItem(k); }
  };
}

/** IndexedDB via idb-keyval, falling back to localStorage when IndexedDB is missing or broken. */
export async function browserKV(): Promise<KV> {
  try {
    if (typeof indexedDB === 'undefined') throw new Error('no idb');
    const idb = await import('idb-keyval');
    await idb.set('squish-squad.probe', '1');
    return {
      async get(k) { const v = await idb.get(k); return typeof v === 'string' ? v : undefined; },
      async set(k, v) { await idb.set(k, v); },
      async del(k) { await idb.del(k); }
    };
  } catch {
    return localStorageKV();
  }
}

export function defaultSettings(): Settings {
  return { sfx: 1, music: 0.5, dailyBoxLimit: 0, tilt: false, gooMultiplier: 1, muted: false };
}

export function freshSave(): SaveFile {
  return { version: SAVE_VERSION, profiles: [], settings: defaultSettings() };
}

/** Bring any older save up to SAVE_VERSION. Add one step per future version bump; never wipe. */
export function migrate(raw: unknown): SaveFile {
  if (!raw || typeof raw !== 'object') throw new Error('save is not an object');
  const s = raw as Partial<SaveFile> & { version?: number };
  if (typeof s.version !== 'number' || !Array.isArray(s.profiles)) throw new Error('save is missing fields');
  if (s.version > SAVE_VERSION) throw new Error('save is from a newer version');
  // Future: if (s.version === 1) { ...upgrade to 2...; s.version = 2; }
  const out: SaveFile = {
    version: SAVE_VERSION,
    profiles: s.profiles.map(normalizeProfile),
    activeProfileId: s.activeProfileId,
    settings: { ...defaultSettings(), ...(s.settings ?? {}) }
  };
  return out;
}

function normalizeProfile(p: Partial<Profile>): Profile {
  return {
    id: String(p.id),
    name: p.name,
    avatar: p.avatar ?? 'bear',
    color: p.color ?? '#ff5fa2',
    goo: Math.max(0, Number(p.goo) || 0),
    owned: p.owned ?? {},
    dupStreak: p.dupStreak ?? 0,
    difficulty: p.difficulty ?? {},
    diffRun: p.diffRun ?? {},
    boxesToday: p.boxesToday ?? { date: '', count: 0 },
    stats: p.stats ?? { rounds: 0, boxes: 0 },
    unlocks: p.unlocks ?? [],
    freeBoxes: p.freeBoxes ?? 0,
    pendingReveal: p.pendingReveal,
    createdAt: p.createdAt ?? Date.now()
  };
}

function parse(text: string | undefined): SaveFile | null {
  if (!text) return null;
  try { return migrate(JSON.parse(text)); } catch { return null; }
}

/** Load the save. A corrupt main copy falls back to the last good copy, then to an unfinished write. */
export async function loadSave(kv: KV): Promise<SaveFile> {
  return parse(await kv.get(KEY)) ?? parse(await kv.get(BAK)) ?? parse(await kv.get(TMP)) ?? freshSave();
}

/**
 * Write atomically: write a temp copy and check it reads back, keep the current copy
 * as the last good one, then swap the new copy in.
 */
export async function writeSave(kv: KV, save: SaveFile): Promise<void> {
  const text = JSON.stringify(save);
  await kv.set(TMP, text);
  if ((await kv.get(TMP)) !== text) throw new Error('save did not write');
  const current = await kv.get(KEY);
  if (current && parse(current)) await kv.set(BAK, current);
  await kv.set(KEY, text);
  await kv.del(TMP);
}

export const SAVE_KEYS = { KEY, TMP, BAK };
