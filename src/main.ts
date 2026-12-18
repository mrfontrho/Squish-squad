import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import './style.css';
import { setMuted } from './audio/sfx';
import * as store from './core/store';
import { squishPop } from './games/squish-pop';
import { go, registerScreens } from './ui/kit';
import { boxes } from './ui/screens/boxes';
import { freeSquish } from './ui/screens/free-squish';
import { home } from './ui/screens/home';
import { newProfile } from './ui/screens/new-profile';
import { opening } from './ui/screens/opening';
import { profiles } from './ui/screens/profiles';
import { results } from './ui/screens/results';
import { shelf } from './ui/screens/shelf';

// Keep little fingers inside the game: no pinch-zoom, long-press menus or pull-to-refresh.
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

async function boot() {
  await store.initStore();
  setMuted(store.save.settings.muted);
  const app = document.getElementById('app')!;
  registerScreens(app, { profiles, newProfile, home, squishPop, results, boxes, opening, shelf, freeSquish });
  // Always start at the profile picker; one tap on a face goes home.
  go(store.save.profiles.length ? 'profiles' : 'newProfile');
}

boot();
