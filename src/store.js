// Persistence (localStorage) for settings, the in-progress run, season history and lifetime meta.
// Inside the Android app every write is also mirrored to the app (AndroidBridge.storePut), because the live
// site and the offline copy bundled in the APK have separate localStorage; whichever copy runs picks up the
// newer of the two at startup (sd.ts = time of the last write).
const K = { settings: 'sd.settings', run: 'sd.run', history: 'sd.history', meta: 'sd.meta', seen: 'sd.seenHow' };
const TS = 'sd.ts';

function bridge() {
  const b = typeof window !== 'undefined' && window.AndroidBridge;
  return b && typeof b.storeDump === 'function' && typeof b.storePut === 'function' ? b : null;
}

/** Reconcile localStorage with the Android app's mirror. Runs once, before anything is read. */
export function syncWithApp() {
  const b = bridge();
  if (!b) return 'none';
  try {
    const app = JSON.parse(b.storeDump() || '{}');
    const keys = Object.values(K);
    const appTs = +app[TS] || 0;
    const localTs = +localStorage.getItem(TS) || 0;
    const localHas = keys.some((k) => localStorage.getItem(k) !== null);
    if (appTs > localTs) {
      for (const k of keys) {
        if (typeof app[k] === 'string') localStorage.setItem(k, app[k]);
        else localStorage.removeItem(k);
      }
      localStorage.setItem(TS, String(appTs));
      return 'pulled';
    }
    if (localHas && (localTs > appTs || !appTs)) {
      const ts = String(localTs || 1); // saves from before 1.2 have no timestamp: oldest possible
      for (const k of keys) b.storePut(k, localStorage.getItem(k), ts);
      localStorage.setItem(TS, ts);
      return 'pushed';
    }
  } catch (e) {
    console.warn('save sync failed', e);
  }
  return 'same';
}
syncWithApp();

const DEFAULT_SETTINGS = {
  sound: true,
  haptics: true,
  speed: 60, // seconds per live game
  dark: false,
  theme: 'original',
  dev: false, // dev mode: every rating shown in the draft, every difficulty open
};

// Live games used to run 15/30/45 seconds. They now run twice as long, so a
// speed saved by an older version is doubled once (speedV marks it as done).
function loadSettings() {
  const s = load(K.settings, {});
  if (s.speed && !s.speedV) s.speed *= 2;
  // Before 1.5, erasing the history lost that mark, so the speed doubled again: put it back on the scale.
  if (s.speed && ![30, 60, 90].includes(s.speed)) s.speed = s.speed > 90 ? s.speed / 2 : 60;
  return { ...DEFAULT_SETTINGS, ...s, speedV: 2 };
}

function load(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch (e) {
    return fallback;
  }
}
function save(key, v) {
  const json = v === null || v === undefined ? null : JSON.stringify(v);
  const ts = String(Date.now());
  try {
    if (json === null) localStorage.removeItem(key);
    else localStorage.setItem(key, json);
    localStorage.setItem(TS, ts);
  } catch (e) {
    console.warn('save failed', key, e);
  }
  try {
    const b = bridge();
    if (b) b.storePut(key, json, ts);
  } catch (e) {
    console.warn('mirror failed', key, e);
  }
}

export const store = {
  settings: loadSettings(),
  run: load(K.run, null),
  history: load(K.history, []),
  meta: load(K.meta, { runs: 0, drafted: {}, rings: {}, names: {} }),
  seenHow: !!load(K.seen, 0),

  saveSettings() { save(K.settings, this.settings); },
  saveRun() { save(K.run, this.run); },
  saveHistory() {
    // keep the most recent 250 seasons
    if (this.history.length > 250) this.history = this.history.slice(-250);
    save(K.history, this.history);
  },
  saveMeta() { save(K.meta, this.meta); },
  markSeenHow() { this.seenHow = true; save(K.seen, 1); },
  clearRun() { this.run = null; save(K.run, null); },
  resetAll() {
    for (const k of [K.settings, K.run, K.history, K.meta]) save(k, null);
    this.settings = { ...DEFAULT_SETTINGS, speedV: 2 };
    this.run = null;
    this.history = [];
    this.meta = { runs: 0, drafted: {}, rings: {}, names: {} };
  },
};
