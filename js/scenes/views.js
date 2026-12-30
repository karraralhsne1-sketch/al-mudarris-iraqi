import { STATIONS } from '../config.js';
import { bayX, DOOR_BAY, stationX } from './hall.js';
import { SUBJECT_WORLDS } from './subjects.js';

const X = Object.fromEntries(STATIONS.map((s, i) => [s.id, stationX(i)]));
export const ROOM = { x: bayX(DOOR_BAY), z: -62 };

// p: موضع الكاميرا، l: نقطة النظر (نسبةً للمحطة)، s: إزاحة التكوين على الشاشة العريضة لإفساح مكان للنص.
const VIEWS = {
  home: { at: 'home', p: [0.6, 4.6, 20], l: [0, 4.3, 0], s: [0.2, 0.115] },
  share: { at: 'home', p: [-6.4, 3.4, 14.5], l: [0, 4.4, 0], s: [0.2, 0.02] },
  me: { at: 'home', p: [-2.4, 3.2, 14.6], l: [-2.5, 2.4, 0], s: [0.2, 0.02] },
  stages: { at: 'stages', p: [0, 4.3, 15.5], l: [0, 3.5, 0], s: [0, 0.16] },
  grades: { at: 'stages', p: [1.6, 3.8, 11.4], l: [0, 3.0, 1], s: [0.2, 0.03] },
  library: { at: 'library', p: [0, 4.6, 14.6], l: [0, 3.5, 0], s: [0.2, 0.02] },
  class: { at: 'library', p: [-3.2, 4.4, 11.6], l: [0, 3.2, 0], s: [0.22, 0.02] },
  tests: { at: 'tests', p: [0, 4.0, 13.2], l: [0, 2.9, 0], s: [0.2, 0.02] },
  quiz: { at: 'tests', p: [2.6, 3.4, 10.4], l: [0, 2.8, 0], s: [0.23, 0.02] },
  admissions: { at: 'admissions', p: [0, 4.2, 16.5], l: [0, 3.7, 0], s: [0.2, 0.03] },
  results: { at: 'results', p: [0, 4.0, 14], l: [0, 3.0, 0], s: [0.2, 0.02] },
  'results-grade': { at: 'results', p: [-2.8, 3.6, 11.2], l: [0, 3.0, 0], s: [0.23, 0.02] },
  news: { at: 'news', p: [0, 4.0, 13.4], l: [0, 3.0, 0], s: [0.2, 0.02] },
};

export const MOODS = {
  home: { fog: 0x5a14d8, top: 0x9a45ff, key: 0xfaf4ff, keyI: 2.5, sky: 0xc79bff, ground: 0x3c0a9c, hemiI: 0.62, env: 0.55, rim: 0xc040ff, rimI: 220, fill: 190, floor: 0x4a0fb8, win: 1.05, chain: 0xf3eaff },
  stages: { fog: 0x5210cc, top: 0x9340ff, key: 0xfaf4ff, keyI: 2.3, sky: 0xbd8cff, ground: 0x38098f, hemiI: 0.6, env: 0.52, rim: 0xb045ff, rimI: 200, fill: 170, floor: 0x440dac, win: 1, chain: 0xc79bff },
  library: { fog: 0x4509b8, top: 0x7d2cf5, key: 0xf6ecff, keyI: 1.9, sky: 0xb27dff, ground: 0x2e0780, hemiI: 0.58, env: 0.5, rim: 0xa94dff, rimI: 230, fill: 230, floor: 0x390a98, win: 0.95, chain: 0xf3eaff },
  tests: { fog: 0x4a0cc6, top: 0x8433ff, key: 0xfff2ff, keyI: 1.9, sky: 0xb58aff, ground: 0x300886, hemiI: 0.58, env: 0.52, rim: 0xb84dff, rimI: 230, fill: 190, floor: 0x3c0aa0, win: 0.95, chain: 0xf0e2ff },
  admissions: { fog: 0x560fc4, top: 0x9a3cff, key: 0xf8f0ff, keyI: 2.0, sky: 0xc290ff, ground: 0x380a88, hemiI: 0.6, env: 0.52, rim: 0xc75cff, rimI: 220, fill: 280, floor: 0x450fa6, win: 1, chain: 0xe0c2ff },
  results: { fog: 0x4309be, top: 0x7a2cff, key: 0xf7f0ff, keyI: 1.9, sky: 0xb084ff, ground: 0x2c0780, hemiI: 0.58, env: 0.52, rim: 0xa44dff, rimI: 240, fill: 230, floor: 0x380a9a, win: 0.95, chain: 0xf3eaff },
  news: { fog: 0x500cc2, top: 0x8c36ff, key: 0xfaeeff, keyI: 1.9, sky: 0xbc8cff, ground: 0x340884, hemiI: 0.58, env: 0.52, rim: 0xc25cff, rimI: 240, fill: 200, floor: 0x400ca2, win: 0.95, chain: 0xf0e2ff },
};

export function resolveView(name, subject, portrait) {
  const pk = portrait ? 1.3 : 1;
  if (name === 'subject') {
    const w = SUBJECT_WORLDS[subject];
    return {
      name, subject, room: true, x: ROOM.x,
      pos: [ROOM.x + (portrait ? 0 : 1.2), portrait ? 5 : 4.5, ROOM.z + 13 * (portrait ? 1.32 : 1)], look: [ROOM.x, 3.3, ROOM.z],
      shift: portrait ? [0, 0.23] : [0.2, 0.02], tone: 'dark',
      mood: { ...MOODS.library, fog: w.bg, top: w.bg, topK: 2.1, key: w.key, keyI: 2.2, sky: w.key, hemiI: 0.62, env: 0.5, rim: w.rim, rimI: 260, fill: 170, chain: w.chain },
    };
  }
  const v = VIEWS[name], x = X[v.at];
  return {
    name, room: false, station: v.at, x, tone: STATIONS.find((s) => s.id === v.at).tone,
    pos: [x + v.p[0] * (portrait ? 0.5 : 1), v.p[1] + (portrait ? 0.4 : 0), v.p[2] * pk], look: [x + v.l[0], v.l[1], v.l[2]],
    shift: portrait ? [0, v.at === 'home' ? 0.265 : 0.23] : v.s, mood: { topK: 1, ...MOODS[v.at] },
  };
}
