import { local } from '../data/store.js';

// الموسيقى مقطوعة أصلية هادئة (عود وقانون) بحلقة متصلة، والمؤثرات مولّدة برمجياً. لا يبدأ أي صوت قبل أول لمسة.
const LOOP = [0.1, 0.1 + 58.1818181], SCALE = [62, 64, 66, 67, 69, 71, 74, 76];
const saver = !!navigator.connection?.saveData, pref = { music: !saver, fx: true, vol: 0.5, ...local.get('sound', {}) };
let ctx = null, master, musicG, fxG, src = null, loading = null, ready = false; const cache = new Map();
export const sound = {
  // القيم التي يختارها المالك تخص من لم يغيّر إعداده بنفسه
  defaults(d = {}) { if (local.get('sound')) return; if (typeof d.music === 'boolean' && !saver) pref.music = d.music; if (typeof d.fx === 'boolean') pref.fx = d.fx; if (d.vol > 0 && d.vol <= 1) pref.vol = d.vol; },
  get music() { return pref.music; }, get fx() { return pref.fx; }, get vol() { return pref.vol; }, get any() { return pref.music || pref.fx; },
  set(k, v) { pref[k] = v; local.set('sound', pref); if (!ctx && ready) unlock(); if (k === 'music') (v ? startMusic : stopMusic)(); if (k === 'vol' && musicG && src) musicG.gain.setTargetAtTime(level(), ctx.currentTime, 0.1); if (k === 'fx' && v) play('note', 2); },
};
const level = () => pref.vol * 0.42;
function unlock() {
  ready = true; if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);
    musicG = ctx.createGain(); musicG.gain.value = 0; musicG.connect(master); fxG = ctx.createGain(); fxG.gain.value = 0.55; fxG.connect(master); if (ctx.state === 'suspended') ctx.resume(); if (pref.music) startMusic();
  } catch { ctx = null; }
}
async function startMusic() {
  if (!ctx || src || !pref.music) return;
  loading ||= fetch('./assets/audio/study-loop.mp3').then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => new Promise((ok, no) => { ctx.decodeAudioData(b, ok, no); })).catch((e) => { loading = null; console.info('تعذر تحميل الموسيقى', e.message); return null; });
  const buf = await loading; if (!buf || src || !pref.music) return;
  src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; [src.loopStart, src.loopEnd] = LOOP; src.connect(musicG); src.start(0, LOOP[0]); musicG.gain.cancelScheduledValues(ctx.currentTime); musicG.gain.setValueAtTime(0.0001, ctx.currentTime); musicG.gain.linearRampToValueAtTime(level(), ctx.currentTime + 2.5);
}
function stopMusic() { if (!src) return; const s = src; src = null; musicG.gain.setTargetAtTime(0, ctx.currentTime, 0.25); setTimeout(() => { try { s.stop(); } catch { /* توقف */ } }, 1300); }
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (sound.any) ctx.resume(); });
for (const ev of ['pointerup', 'keydown', 'touchend']) addEventListener(ev, unlock, { passive: true });

// وتر عود: نبضة ضوضاء قصيرة تدور في خط تأخير وتخفت (Karplus–Strong)
function string(midi, dur = 1.3) {
  const key = `${midi}:${dur}`; if (cache.has(key)) return cache.get(key);
  const sr = ctx.sampleRate, n = Math.round(sr * dur), b = ctx.createBuffer(1, n, sr), o = b.getChannelData(0), p = Math.max(2, Math.round(sr / (440 * 2 ** ((midi - 69) / 12)))), r = new Float32Array(p); let last = 0;
  for (let i = 0; i < p; i++) { last = last * 0.55 + (Math.random() * 2 - 1) * 0.45; r[i] = last; } const d = Math.floor(p * 0.17), c = r.slice(); for (let i = 0; i < p; i++) r[i] = c[i] - c[(i + d) % p]; let pk = 0;
  for (let i = 0, k = 0; i < n; i++) { const j = (k + 1) % p; o[i] = r[k]; r[k] = 0.4975 * (r[k] + r[j]); k = j; pk = Math.max(pk, Math.abs(o[i])); } const f = Math.round(sr * 0.2); for (let i = 0; i < n; i++) o[i] = (o[i] / pk) * Math.min(1, i / 40) * Math.min(1, (n - i) / f);
  cache.set(key, b); return b;
}
const pluck = (m, at = 0, g = 0.5, dur) => { const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = string(m, dur); v.gain.value = g; s.connect(v).connect(fxG); s.start(ctx.currentTime + at); };
const tone = (f0, f1, at, dur, g, type = 'sine') => { const t = ctx.currentTime + at, o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + Math.min(0.03, dur / 4)); v.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(v).connect(fxG); o.start(t); o.stop(t + dur + 0.05); };
function air(at, dur, g, f0, f1, q = 0.8) { const t = ctx.currentTime + at, n = Math.round(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n) ** 1.6; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); v.gain.value = g; s.connect(f).connect(v).connect(fxG); s.start(t); }
const FX = {
  note: (i = 0) => pluck(SCALE[i % SCALE.length], 0, 0.42), nav: (i = 0) => { pluck(SCALE[i % SCALE.length], 0, 0.4); pluck(SCALE[(i + 2) % SCALE.length], 0.09, 0.22); air(0.05, 0.9, 0.12, 300, 1400); },
  tap: () => tone(520, 700, 0, 0.09, 0.12), gather: () => { air(0, 2.6, 0.14, 240, 1700, 0.6); [0, 2, 4, 6, 7].forEach((n, i) => pluck(SCALE[n], 0.35 + i * 0.42, 0.18 + i * 0.03)); }, form: () => { pluck(62, 0, 0.45); pluck(66, 0.03, 0.35); pluck(69, 0.06, 0.35); pluck(74, 0.1, 0.4, 2); }, lift: () => { tone(180, 420, 0, 0.35, 0.1, 'triangle'); pluck(74, 0.12, 0.4, 2); },
  right: () => { pluck(69, 0, 0.4); pluck(74, 0.1, 0.45); }, wrong: () => { tone(230, 165, 0, 0.26, 0.14, 'triangle'); }, win: () => [62, 66, 69, 74, 78].forEach((m, i) => pluck(m, i * 0.1, 0.4, 2)),
  bell: () => { for (let i = 0; i < 3; i++) [[1318, 0.16], [2637, 0.07], [3520, 0.05], [5274, 0.02]].forEach(([f, g]) => tone(f, f * 0.998, i * 0.34, 1.1, g)); }, hop: () => { tone(300, 620, 0, 0.16, 0.12, 'triangle'); tone(420, 780, 0.26, 0.14, 0.08, 'triangle'); }, page: () => air(0, 0.32, 0.3, 2600, 900, 0.7), chalk: () => { for (let i = 0; i < 4; i++) air(i * 0.09, 0.07, 0.34, 3400, 2600, 2.4); },
};
export function play(name, arg) { if (!pref.fx || !ctx || ctx.state !== 'running' || !FX[name]) return; try { FX[name](arg); } catch { /* صوت اختياري */ } }
