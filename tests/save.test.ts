import { describe, expect, it } from 'vitest';
import { freshSave, loadSave, memoryKV, migrate, SAVE_KEYS, writeSave } from '../src/core/save';
import * as store from '../src/core/store';

describe('save', () => {
  it('round-trips', async () => {
    const kv = memoryKV();
    const s = freshSave();
    s.settings.muted = true;
    await writeSave(kv, s);
    expect((await loadSave(kv)).settings.muted).toBe(true);
    expect(kv.data[SAVE_KEYS.TMP]).toBeUndefined();
  });

  it('falls back to the last good copy when the main copy is corrupt', async () => {
    const kv = memoryKV();
    const a = freshSave(); a.settings.music = 0.1;
    const b = freshSave(); b.settings.music = 0.2;
    await writeSave(kv, a);
    await writeSave(kv, b);
    kv.data[SAVE_KEYS.KEY] = '{"broken';
    expect((await loadSave(kv)).settings.music).toBe(0.1);
  });

  it('recovers an interrupted write from the temp copy', async () => {
    const s = freshSave(); s.settings.sfx = 0.3;
    const kv = memoryKV({ [SAVE_KEYS.TMP]: JSON.stringify(s) });
    expect((await loadSave(kv)).settings.sfx).toBe(0.3);
  });

  it('starts fresh with nothing stored, and refuses non-saves', async () => {
    expect((await loadSave(memoryKV())).profiles).toEqual([]);
    expect(() => migrate({ hello: 1 })).toThrow();
  });

  it('fills in missing fields on load instead of wiping', () => {
    const m = migrate({ version: 1, profiles: [{ id: 'a', goo: 40 }], settings: {} });
    expect(m.profiles[0].goo).toBe(40);
    expect(m.profiles[0].owned).toEqual({});
    expect(m.settings.dailyBoxLimit).toBe(0);
  });
});

describe('store', () => {
  it('keeps two profiles fully separate', async () => {
    const kv = memoryKV();
    await store.initStore(kv);
    const a = store.createProfile('bear', '#f00', 1);
    store.finishRound('squish-pop', 1, true);
    store.openBox('sweet-shop');
    const b = store.createProfile('cat', '#00f', 2);
    expect(b.goo).toBe(0);
    expect(b.owned).toEqual({});
    expect(b.freeBoxes).toBe(1);
    expect(a.goo).toBe(30);
    expect(Object.values(a.owned).reduce((x, y) => x + y, 0)).toBe(1);
  });

  it('pays the minimum for a quit round', async () => {
    await store.initStore(memoryKV());
    store.createProfile('bear', '#f00', 1);
    expect(store.finishRound('squish-pop', 0.9, false)).toBe(10);
  });

  it('records the box before the reveal, so a force-close loses nothing', async () => {
    const kv = memoryKV();
    await store.initStore(kv);
    const p = store.createProfile('bear', '#f00', 1);
    p.goo = 60; p.freeBoxes = 0;
    const res = store.openBox('sweet-shop')!;
    await store.persist();
    // Simulate a force-close: reload from storage without calling clearReveal.
    await store.initStore(kv);
    const again = store.active()!;
    expect(again.goo).toBe(10);
    expect(again.owned[res.squishy.id]).toBe(1);
    expect(again.pendingReveal?.squishyId).toBe(res.squishy.id);
  });

  it('melts a duplicate for its tier value', async () => {
    await store.initStore(memoryKV());
    const p = store.createProfile('bear', '#f00', 1);
    p.owned['sweet-gummy-cube'] = 2;
    expect(store.melt('sweet-gummy-cube')).toBe(10);
    expect(p.owned['sweet-gummy-cube']).toBe(1);
    expect(store.melt('sweet-gummy-cube')).toBe(0);
  });
});
