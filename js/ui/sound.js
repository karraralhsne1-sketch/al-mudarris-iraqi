// نغمة قصيرة مولّدة برمجياً. مغلقة افتراضياً ولا تعمل إلا بطلب المستخدم.
let on = false, ctx = null;
export const soundOn = () => on;
export function setSound(v) { on = v; if (on) chime(); }
export function chime() {
  if (!on) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.045, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    [[660, 880, 'sine'], [990, 990, 'triangle']].forEach(([a, b, w]) => { const o = ctx.createOscillator(); o.type = w; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + 0.12); o.connect(f); o.start(t); o.stop(t + 0.42); });
    f.connect(g); g.connect(ctx.destination);
  } catch { on = false; }
}
