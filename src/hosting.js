// How the game is delivered: the live website (installable web app with offline cache and self-updates),
// the Android app (which loads the live website), or the offline copy bundled inside the APK.
/* global __BUILD__, __VERSION__ */
export const BUILD = __BUILD__;
export const VERSION = __VERSION__;

const bridge = () => (typeof window !== 'undefined' && window.AndroidBridge) || null;
const call = (name, ...args) => {
  try {
    const b = bridge();
    return b && typeof b[name] === 'function' ? b[name](...args) : undefined;
  } catch (e) {
    return undefined;
  }
};

/** 'live' (from the website), 'bundled' (APK's offline copy), or 'local' (dev / file preview). */
export function source() {
  if (/^https?:$/.test(location.protocol)) return 'live';
  return bridge() ? 'bundled' : 'local';
}
export const appVersion = () => call('appVersion') || null;
export const inApp = () => !!bridge();
export const retryLive = () => call('reloadLive');
/** The game's website (the Android shell says where; this is its default). */
const liveUrl = () => call('liveUrl') || 'https://coblsobr.github.io/spin-dynasty/';

const canWorker = () =>
  'serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname));

let updateWaiting = false; // a newer build is installed and waiting for a reload
let hardUpdate = false; // the site has a newer build the offline copy didn't pick up: reload through reset.html
const HARD_TRY = 'hardUpdateAt'; // last forced refresh (not an sd.* key, so it isn't part of the saves)
let installEvent = null;
const listeners = { update: [], install: [] };
const emit = (k) => listeners[k].forEach((f) => f());
export const on = (k, f) => listeners[k].push(f);
export const updateReady = () => updateWaiting;
export const canInstall = () => !!installEvent;

/** Apply a downloaded update now (saves are all in localStorage, so a reload is safe between screens). */
export function applyUpdate() {
  if (source() === 'bundled') {
    // The APK's offline copy found the website again: hand over to the live copy.
    localStorage.setItem(LIVE_TRY, String(Date.now()));
    updateWaiting = false;
    call('reloadLive');
    return;
  }
  if (hardUpdate) {
    // Drops the cached copy and service worker, then loads the game fresh from the site (saves are kept).
    localStorage.setItem(HARD_TRY, String(Date.now()));
    location.replace('reset.html');
    return;
  }
  sessionStorage.setItem('sd.updated', BUILD);
  location.reload();
}
/** True once, right after the page reloaded into a new build (or the app switched from its offline copy). */
export function justUpdated() {
  const v = sessionStorage.getItem('sd.updated');
  sessionStorage.removeItem('sd.updated');
  if (location.hash === '#updated') {
    history.replaceState(null, '', location.pathname + location.search);
    return true;
  }
  return !!v && v !== BUILD;
}

// ---------------------------------------------------------------- offline copy -> website
// The APK's bundled copy runs when the site couldn't be reached at launch. It keeps checking for the site
// (at start, when the app comes back to the front, every few minutes) and, once it answers, switches to the
// live copy at the next calm moment, exactly like an update.
const LIVE_TRY = 'liveTry'; // last hand-over attempt (not an sd.* key, so it isn't part of the saves)
let probing = false;
async function siteAnswers() {
  const url = liveUrl() + 'version.json?t=' + Date.now();
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return false;
    const v = await res.json();
    return !!(v && v.build);
  } catch (e) {
    // A blocked cross-origin read still proves the site is up; a network error means offline.
    try {
      await fetch(url, { mode: 'no-cors', cache: 'no-store' });
      return true;
    } catch (e2) {
      return false;
    }
  }
}
async function probeLive() {
  if (probing || updateWaiting || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  const last = +localStorage.getItem(LIVE_TRY) || 0;
  if (Date.now() - last < 4 * 60e3) return; // a hand-over just failed: don't keep reloading
  probing = true;
  const up = await siteAnswers();
  probing = false;
  if (!up || updateWaiting) return;
  updateWaiting = true;
  emit('update');
}

/** Called by the Android shell whenever the app comes back to the front. */
let lastResumeCheck = Date.now();
export function resumed() {
  if (source() === 'bundled') return probeLive();
  if (source() === 'live' && Date.now() - lastResumeCheck > 60e3) {
    lastResumeCheck = Date.now();
    checkForUpdate();
  }
}

/** The build the site is serving right now, or null when it can't be reached. */
async function latestBuild() {
  try {
    const res = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return null;
    const v = await res.json();
    return (v && v.build) || null;
  } catch (e) {
    return null;
  }
}

/**
 * Ask the site whether there's a newer build than the one running. The service worker normally downloads it
 * in the background and the page reloads into it between screens; if it hasn't within a few seconds, the
 * update goes through reset.html instead, which always works. Resolves true if an update is waiting.
 */
export async function checkForUpdate() {
  if (updateWaiting) return true;
  if (source() !== 'live') return false;
  const latest = await latestBuild();
  if (!latest || latest === BUILD || updateWaiting) return updateWaiting;
  if (canWorker()) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await Promise.race([reg.update(), new Promise((res) => setTimeout(res, 5000))]);
        const next = reg.installing || reg.waiting;
        if (next) {
          await new Promise((res) => {
            const done = () => (next.state === 'activated' || next.state === 'redundant') && res();
            next.addEventListener('statechange', done);
            done();
            setTimeout(res, 8000);
          });
        }
      }
    } catch (e) {
      /* fall through to the forced refresh */
    }
    if (updateWaiting) return true; // the new build took over (controllerchange)
  }
  // A forced refresh at most every 10 minutes: right after a deploy the site can briefly serve old files.
  const last = +localStorage.getItem(HARD_TRY) || 0;
  if (Date.now() - last < 10 * 60e3) return false;
  hardUpdate = true;
  updateWaiting = true;
  emit('update');
  return true;
}

export async function promptInstall() {
  if (!installEvent) return false;
  const e = installEvent;
  installEvent = null;
  e.prompt();
  const choice = await e.userChoice.catch(() => null);
  return !!choice && choice.outcome === 'accepted';
}

export function initHosting() {
  if (source() === 'live') {
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = 'manifest.webmanifest';
    document.head.appendChild(link);

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      installEvent = e;
      emit('install');
    });
    window.addEventListener('appinstalled', () => {
      installEvent = null;
    });

    if (canWorker()) {
      // A page that was already running from the cache gets a new controller only when a newer build
      // activates; the very first install also claims the page, which is not an update.
      let controlled = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!controlled) {
          controlled = true;
          return;
        }
        if (updateWaiting) return;
        updateWaiting = true;
        emit('update');
      });
      navigator.serviceWorker.register('sw.js').catch((e) => console.warn('service worker', e));
      // Long-lived sessions (app left open in the background) look for updates when brought back.
      let hiddenAt = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) hiddenAt = Date.now();
        else if (Date.now() - hiddenAt > 60e3) checkForUpdate();
      });
      setInterval(() => document.hidden || checkForUpdate(), 30 * 60e3);
    }
    setTimeout(checkForUpdate, 1500);
  } else if (source() === 'bundled') {
    setTimeout(probeLive, 3000);
    document.addEventListener('visibilitychange', () => document.hidden || probeLive());
    window.addEventListener('online', () => probeLive());
    setInterval(() => document.hidden || probeLive(), 5 * 60e3);
  }
  call('booted');
}
