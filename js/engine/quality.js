// يختار مستوى الجودة ثم يراقب زمن الإطار ويخفض الدقة أو المؤثرات عند الحاجة.
const TIERS = {
  low: { name: 'low', dprMax: 1.25, dprMin: 0.7, shadows: 0, reflection: 0, chainLinks: 64, chainSeg: [20, 6], books: 0.45, dust: 60, antialias: false },
  mid: { name: 'mid', dprMax: 1.6, dprMin: 0.8, shadows: 1024, reflection: 0.35, chainLinks: 88, chainSeg: [32, 8], books: 0.75, dust: 140, antialias: true },
  high: { name: 'high', dprMax: 2, dprMin: 1, shadows: 2048, reflection: 0.6, chainLinks: 116, chainSeg: [48, 12], books: 1, dust: 240, antialias: true },
};

export function detectTier(want = '') {
  const forced = new URLSearchParams(location.search).get('q') || want;
  if (TIERS[forced]) return { ...TIERS[forced] };
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { /* يبقى التقدير على المعالج والذاكرة */ }
  const software = /swiftshader|llvmpipe|software/i.test(gpu);
  const weakGpu = /mali-(4|t|g3|g5[0-2])|adreno.*\b[3-5]\d\d\b|powervr|intel.*hd graphics/i.test(gpu);
  if (software || weakGpu || cores <= 3 || memory <= 2) return { ...TIERS.low };
  if (phone || cores <= 6 || memory <= 4) return { ...TIERS.mid };
  return { ...TIERS.high };
}

export class FrameGovernor {
  constructor(tier, { setPixelRatio, degrade }) {
    this.tier = tier;
    this.set = setPixelRatio;
    this.degrade = degrade;
    this.dpr = Math.min(devicePixelRatio || 1, tier.dprMax);
    this.sum = 0; this.n = 0; this.good = 0; this.slowAtMin = 0;
    this.set(this.dpr);
  }
  sample(ms) {
    if (ms > 250) return; // تبويب عاد من الخلفية
    this.sum += ms; this.n += 1;
    if (this.n < 50) return;
    const avg = this.sum / this.n; this.sum = 0; this.n = 0; this.average = avg;
    if (avg > 24) {
      this.good = 0;
      if (this.dpr > this.tier.dprMin) { this.dpr = Math.max(this.tier.dprMin, this.dpr * 0.85); this.set(this.dpr); }
      else if (++this.slowAtMin >= 2) { this.slowAtMin = 0; this.degrade(); }
    } else if (avg < 17.5) {
      const max = Math.min(devicePixelRatio || 1, this.tier.dprMax);
      if (++this.good >= 6 && this.dpr < max) { this.good = 0; this.dpr = Math.min(max, this.dpr * 1.1); this.set(this.dpr); }
    } else this.good = 0;
  }
}
