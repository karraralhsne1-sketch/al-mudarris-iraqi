import { STATIONS } from '../config.js';
import { bayX, DOOR_BAY, stationX } from './hall.js';
import { SUBJECT_WORLDS } from './subjects.js';

const X = Object.fromEntries(STATIONS.map((s, i) => [s.id, stationX(i)]));
export const ROOM = { x: bayX(DOOR_BAY), z: -62 };

// p: موضع الكاميرا، l: نقطة النظر (نسبةً للمحطة)، s: إزاحة التكوين على الشاشة العريضة لإفساح مكان للنص.
const VIEWS = {
  home: { at: 'home', p: [0.6, 4.2, 15.6], l: [0, 4.25, 0], s: [0.17, 0.015] },
  share: { at: 'home', p: [-6.4, 3.0, 11.5], l: [0, 4.6, 0], s: [0.2, 0] },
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
  home: { fog: 0xb6a1e2, top: 0xe9dffb, key: 0xffe6c4, keyI: 3.1, sky: 0xd9ccff, ground: 0x7a5fb8, hemiI: 0.62, env: 0.46, rim: 0x8b5bff, rimI: 110, gold: 90, floor: 0x8f7cc0, win: 1.15, chain: 0x4a3a78 },
  stages: { fog: 0x9279cf, top: 0xcdbcf2, key: 0xffecd2, keyI: 2.7, sky: 0xc9b8ff, ground: 0x5f46a0, hemiI: 0.55, env: 0.42, rim: 0x8d5bff, rimI: 90, gold: 60, floor: 0x7059ab, win: 1.05, chain: 0x5a3fa8 },
  library: { fog: 0x2b1a5c, top: 0x4d3592, key: 0xffdcae, keyI: 1.3, sky: 0x8f74d8, ground: 0x24123f, hemiI: 0.46, env: 0.42, rim: 0x9b6bff, rimI: 190, gold: 190, floor: 0x2d1c58, win: 0.75, chain: 0xe2bd7c },
  tests: { fog: 0x241858, top: 0x453a9c, key: 0xf0e8ff, keyI: 1.3, sky: 0x8a80e6, ground: 0x1e1344, hemiI: 0.46, env: 0.45, rim: 0x7f7bff, rimI: 200, gold: 150, floor: 0x261a54, win: 0.7, chain: 0xe9e4f6 },
  admissions: { fog: 0x3a2266, top: 0x7450a8, key: 0xffd9a4, keyI: 1.6, sky: 0xa886e0, ground: 0x2c1748, hemiI: 0.5, env: 0.45, rim: 0xb07bff, rimI: 190, gold: 260, floor: 0x3a2463, win: 0.95, chain: 0xc9b2f2 },
  results: { fog: 0x221659, top: 0x44349c, key: 0xffe9c6, keyI: 1.3, sky: 0x8776e0, ground: 0x1c1040, hemiI: 0.46, env: 0.45, rim: 0x8d5bff, rimI: 210, gold: 200, floor: 0x251852, win: 0.7, chain: 0xe2bd7c },
  news: { fog: 0x2f1b57, top: 0x5a3d99, key: 0xf6eaff, keyI: 1.3, sky: 0x9a7de0, ground: 0x231240, hemiI: 0.46, env: 0.45, rim: 0xa874ff, rimI: 210, gold: 170, floor: 0x2d1b54, win: 0.75, chain: 0xe9e4f6 },
};

export function resolveView(name, subject, portrait) {
  const pk = portrait ? 1.3 : 1;
  if (name === 'subject') {
    const w = SUBJECT_WORLDS[subject];
    return {
      name, subject, room: true, x: ROOM.x,
      pos: [ROOM.x + (portrait ? 0 : 1.2), portrait ? 5 : 4.5, ROOM.z + 13 * (portrait ? 1.32 : 1)], look: [ROOM.x, 3.3, ROOM.z],
      shift: portrait ? [0, 0.23] : [0.2, 0.02], tone: 'dark',
      mood: { ...MOODS.library, fog: w.bg, top: w.bg, topK: 2.1, key: w.key, keyI: 2.2, sky: w.key, hemiI: 0.62, env: 0.5, rim: w.rim, rimI: 260, gold: 170, chain: w.chain },
    };
  }
  const v = VIEWS[name], x = X[v.at];
  return {
    name, room: false, station: v.at, x, tone: STATIONS.find((s) => s.id === v.at).tone,
    pos: [x + v.p[0] * (portrait ? 0.5 : 1), v.p[1] + (portrait ? 0.4 : 0), v.p[2] * pk], look: [x + v.l[0], v.l[1], v.l[2]],
    shift: portrait ? [0, 0.23] : v.s, mood: { topK: 1, ...MOODS[v.at] },
  };
}
