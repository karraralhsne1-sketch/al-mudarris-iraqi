// درجات البنفسجي التي يختارها المالك من «المظهر». تُزاح ألوان الواجهة والمشهد معاً، ولا تتأثر الألوان المحايدة ولا ألوان الحالة.
export const TONES = { royal: ['ملكي', 0, 1, 1], midnight: ['ليلي', -1, 0.82, 0.78], amethyst: ['جمشت', 8, 1, 1.16], plum: ['أرجواني داكن', 15, 0.72, 0.92], slate: ['بنفسجي رمادي', -4, 0.5, 0.96] };
export function shift(r, g, b, [, dh, ks, kl]) { // القنوات 0-255
  r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let l = (M + m) / 2; if (d < 0.02) return [r * 255, g * 255, b * 255];
  let s = d / (1 - Math.abs(2 * l - 1) || 1), h = (M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60; if (h < 0) h += 360; if (h < 232 || h > 308) return [r * 255, g * 255, b * 255];
  h = (h + dh + 360) % 360; s = Math.min(1, s * ks); l = l > 0.8 ? l : Math.min(0.8, l * kl); const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), o = l - c / 2, [R, G, B] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(R + o) * 255, (G + o) * 255, (B + o) * 255];
}
export const shiftHex = (n, t) => { const [r, g, b] = shift((n >> 16) & 255, (n >> 8) & 255, n & 255, t); return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b); };
export const recolor = (css, t) => css.replace(/#([0-9a-f]{6})\b|rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)([^)]*)\)/gi, (m, hex, r, g, b, rest) => { if (hex) return `#${shiftHex(parseInt(hex, 16), t).toString(16).padStart(6, '0')}`; const c = shift(+r, +g, +b, t).map(Math.round).join(', '); return /[\d.]/.test(rest) ? `rgba(${c}, ${rest.replace(/^[\s,/]+/, '')})` : `rgb(${c})`; });
export function retint(t) {
  const walk = (rules) => { for (const r of rules) { if (r.style) for (const k of [...r.style]) { const v = r.style.getPropertyValue(k); if (/#[0-9a-f]{6}\b|rgb/i.test(v) && !/url\(/.test(v)) { const n = recolor(v, t); if (n !== v) r.style.setProperty(k, n, r.style.getPropertyPriority(k)); } } if (r.cssRules?.length) walk(r.cssRules); } };
  document.querySelectorAll('#top [stop-color],#nav [stop-color]').forEach((e) => e.setAttribute('stop-color', recolor(e.getAttribute('stop-color'), t)));
  for (const s of document.styleSheets) { try { walk(s.cssRules); } catch { /* ورقة خارجية */ } } const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = recolor(m.content, t);
}
