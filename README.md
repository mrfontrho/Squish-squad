# Squish Squad

An offline phone game for two young brothers. Play quick touch games, earn goo, open blind boxes, and fill your squishy shelf. It is built as an installable web app (PWA) from the v1 requirements spec, with no backend, ads, accounts, payments or network calls after install.

## Run it

```bash
npm install
npm run dev        # dev server; open the printed Network URL on the phone (same Wi-Fi)
npm test           # Vitest: economy, loot tables, saves
npm run build      # type-check + production build into dist/
npm run smoke      # Playwright smoke test at a phone viewport (run after build)
```

To install it on a phone, serve `dist/` from any static host over HTTPS, such as GitHub Pages or Netlify. Then use **Add to Home Screen**: Chrome on Android or Safari on iPad. The service worker precaches everything (about 240 KB), so the game runs in airplane mode after the first load.

## Milestone status

| Milestone | Status |
| --- | --- |
| 1. Blob prototype: soft-body squishy, Free Squish, sound, haptics, installable PWA shell | Done |
| 2. First loop: profiles, goo jar, Squish Pop, box opening, shelf, saves | Done (all 4 series are already in the shop) |
| 3. Stretch-o-Meter, Slow Squeeze, Goo Catch | Not started. Adaptive difficulty logic is done and used by Squish Pop |
| 4. Full catalog, rarity visuals, melting, protections, pick-your-own, series rewards | Partly done: 36-squishy catalog, rarity visuals and reveals, melting, the 3-duplicate guarantee and re-weighting are done. Pick-your-own box and series rewards are not |
| 5. Parent area, music, offline caching, performance | Offline caching is done. The parent area (and its daily box limit and goo multiplier settings, which the code already supports) and music are not |

## Layout

```
src/core      state, economy, loot (rollBox), saves, difficulty, config
src/blob      the soft-body squishy renderer (Blob.render/press/release/update)
src/games     one folder per mini-game (squish-pop)
src/ui        screens, icons, avatars, shared widgets
src/audio     synthesized Web Audio sounds and haptics
src/data      catalog.json: 4 series × 9 squishies
tests         Vitest unit tests and the Playwright smoke test
```

All economy numbers (goo per round, box price, melt values, odds, guarantee) live in `src/core/config.ts`.

## Notes on choices

- **Saves** are one versioned object in IndexedDB (localStorage if IndexedDB is unavailable). Each write goes to a temp key, is read back, and the old copy is kept as the last good one before the swap. `migrate()` upgrades old saves and never wipes them.
- **Box opening** is paid for, rolled and saved *before* the animation plays, so force-closing mid-reveal loses nothing. The reveal replays the next time the profile is picked.
- **Re-weighting rule:** when every squishy a player still needs in a series is the same tier, that tier's odds rise to at least 50% (`reweightFloor` in config). The odds card always shows the current odds.
- **Profile fields added to the spec's model:** `freeBoxes` (the welcome gift), `pendingReveal` (force-close safety) and `diffRun` (strong/weak round counter for adaptive difficulty). New profiles pick a starting level: one star = Easy, two stars = Normal.
- Shaking the phone rattles the box on Android. iPad needs a motion permission prompt, so tapping the box 3 times always works too.
