// Sound (synthesised with WebAudio - no asset files), haptics and confetti.
import { store } from './store.js';

let ctx = null;
function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone({ f = 440, f2, type = 'sine', dur = 0.1, vol = 0.12, delay = 0, attack = 0.004 }) {
  if (!store.settings.sound) return;
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.08, vol = 0.08, delay = 0, hp = 2000 }) {
  if (!store.settings.sound) return;
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t0);
}

export const sfx = {
  unlock() { ac(); },
  tick(pitch = 1) { tone({ f: 1500 * pitch, type: 'square', dur: 0.018, vol: 0.03 }); },
  lock() {
    tone({ f: 180, f2: 70, type: 'sine', dur: 0.18, vol: 0.25 });
    noise({ dur: 0.05, vol: 0.06, hp: 3000 });
  },
  reveal() {
    [523, 659, 784].forEach((f, i) => tone({ f, type: 'triangle', dur: 0.16, vol: 0.09, delay: i * 0.055 }));
  },
  tap() { tone({ f: 880, f2: 1200, type: 'sine', dur: 0.05, vol: 0.05 }); },
  pick() {
    tone({ f: 440, f2: 880, type: 'triangle', dur: 0.14, vol: 0.12 });
    tone({ f: 1320, type: 'sine', dur: 0.12, vol: 0.05, delay: 0.09 });
  },
  td() {
    [392, 523, 659, 784, 1047].forEach((f, i) => tone({ f, type: 'triangle', dur: 0.2, vol: 0.1, delay: i * 0.07 }));
  },
  score() { [659, 880].forEach((f, i) => tone({ f, type: 'triangle', dur: 0.14, vol: 0.08, delay: i * 0.07 })); },
  bad() { [330, 247].forEach((f, i) => tone({ f, type: 'sawtooth', dur: 0.16, vol: 0.05, delay: i * 0.1 })); },
  ach() { [1047, 1319, 1568].forEach((f, i) => tone({ f, type: 'triangle', dur: 0.12, vol: 0.07, delay: i * 0.06 })); },
  whistle() { tone({ f: 2400, f2: 2300, type: 'sine', dur: 0.35, vol: 0.05 }); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone({ f, type: 'triangle', dur: 0.22, vol: 0.1, delay: i * 0.09 })); },
  lose() { [392, 349, 311, 262].forEach((f, i) => tone({ f, type: 'triangle', dur: 0.25, vol: 0.08, delay: i * 0.14 })); },
};

export function buzz(ms = 12) {
  if (!store.settings.haptics) return;
  try {
    if (window.AndroidBridge && window.AndroidBridge.vibrate) window.AndroidBridge.vibrate(ms);
    else if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(ms);
  } catch (e) { /* ignore */ }
}

// Keep the phone screen on while a live game plays (Android app, or the Wake Lock API in browsers).
let wakeLock = null;
export function keepAwake(on) {
  try {
    if (window.AndroidBridge && window.AndroidBridge.keepAwake) return window.AndroidBridge.keepAwake(!!on);
    if (!navigator.wakeLock) return;
    if (on && !wakeLock) {
      wakeLock = navigator.wakeLock.request('screen').catch(() => null);
    } else if (!on && wakeLock) {
      wakeLock.then((l) => l && l.release()).catch(() => {});
      wakeLock = null;
    }
  } catch (e) { /* ignore */ }
}

// ---------------------------------------------------------------- confetti
export function confetti(colors = ['#f2b530', '#d8342b', '#1e7a4c', '#1f4e9c', '#fbf6ea', '#17150f'], duration = 3800) {
  const cv = document.createElement('canvas');
  cv.className = 'confetti';
  document.body.appendChild(cv);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = (cv.width = innerWidth * dpr), H = (cv.height = innerHeight * dpr);
  const c = cv.getContext('2d');
  const parts = Array.from({ length: 150 }, () => ({
    x: Math.random() * W,
    y: -Math.random() * H * 0.6,
    vx: (Math.random() - 0.5) * 3 * dpr,
    vy: (2 + Math.random() * 4) * dpr,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    w: (6 + Math.random() * 6) * dpr,
    h: (3 + Math.random() * 4) * dpr,
    col: colors[Math.floor(Math.random() * colors.length)],
  }));
  const t0 = performance.now();
  function frame(t) {
    const el = t - t0;
    c.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.04 * dpr;
      p.r += p.vr;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.r);
      c.globalAlpha = Math.max(0, 1 - el / duration);
      c.fillStyle = p.col;
      c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 1);
      c.restore();
    }
    if (el < duration) requestAnimationFrame(frame);
    else cv.remove();
  }
  requestAnimationFrame(frame);
}
