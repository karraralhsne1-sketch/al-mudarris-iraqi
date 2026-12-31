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
  admin: { at: 'home', p: [3.2, 5.6, 17], l: [0.5, 3.4, 0], s: [0.1, 0.05] },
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
  home: { fog: 0x36166e, top: 0x6038ae, key: 0xf9f4ff, keyI: 2.5, sky: 0xa48cdc, ground: 0x1d0838, hemiI: 0.42, env: 0.5, rim: 0x954dff, rimI: 170, fill: 120, floor: 0x2a0d58, win: 0.95, chain: 0xe1d6ee },
  stages: { fog: 0x3a1378, top: 0x6b30c0, key: 0xf9f4ff, keyI: 2.4, sky: 0xa680ec, ground: 0x1b0734, hemiI: 0.42, env: 0.5, rim: 0x8d48ff, rimI: 165, fill: 120, floor: 0x260b50, win: 0.92, chain: 0xd4c6e8 },
  library: { fog: 0x32106a, top: 0x5e28b0, key: 0xf5efff, keyI: 2.2, sky: 0x9b74e4, ground: 0x16052c, hemiI: 0.4, env: 0.48, rim: 0x9455ff, rimI: 180, fill: 140, floor: 0x210948, win: 0.9, chain: 0xe1d6ee },
  tests: { fog: 0x38127a, top: 0x6530bc, key: 0xf8f3ff, keyI: 2.2, sky: 0x9f7cea, ground: 0x180630, hemiI: 0.4, env: 0.5, rim: 0x854dff, rimI: 180, fill: 130, floor: 0x240a4c, win: 0.9, chain: 0xdcd0ec },
  admissions: { fog: 0x421688, top: 0x7638cc, key: 0xfaf5ff, keyI: 2.3, sky: 0xaf8cf2, ground: 0x1e0939, hemiI: 0.42, env: 0.5, rim: 0x9b58ff, rimI: 170, fill: 150, floor: 0x2b0e5a, win: 0.95, chain: 0xe1d6ee },
  results: { fog: 0x341070, top: 0x612ab6, key: 0xf8f3ff, keyI: 2.2, sky: 0x9d78e8, ground: 0x17052e, hemiI: 0.4, env: 0.5, rim: 0x8850ff, rimI: 180, fill: 140, floor: 0x230a4a, win: 0.9, chain: 0xe1d6ee },
  news: { fog: 0x391274, top: 0x682ebe, key: 0xf8f3ff, keyI: 2.2, sky: 0xa27ee8, ground: 0x1a0632, hemiI: 0.4, env: 0.5, rim: 0x9050ff, rimI: 180, fill: 130, floor: 0x250b4e, win: 0.9, chain: 0xdcd0ec },
};

export function resolveView(name, subject, portrait) {
  const pk = portrait ? 1.3 : 1;
  if (name === 'subject') {
    const w = SUBJECT_WORLDS[subject];
    return {
      name, subject, room: true, x: ROOM.x,
      pos: [ROOM.x + (portrait ? 0 : 1.2), portrait ? 5 : 4.5, ROOM.z + 13 * (portrait ? 1.32 : 1)], look: [ROOM.x, 3.3, ROOM.z],
      shift: portrait ? [0, 0.23] : [0.2, 0.02], tone: 'dark',
      mood: { ...MOODS.library, fog: w.bg, top: w.bg, topK: 1.7, key: w.key, keyI: 2.2, sky: w.key, hemiI: 0.62, env: 0.5, rim: w.rim, rimI: 260, fill: 170, chain: w.chain },
    };
  }
  const v = VIEWS[name], x = X[v.at];
  return {
    name, room: false, station: v.at, x, tone: STATIONS.find((s) => s.id === v.at).tone,
    pos: [x + v.p[0] * (portrait ? 0.5 : 1), v.p[1] + (portrait ? 0.4 : 0), v.p[2] * pk], look: [x + v.l[0], v.l[1], v.l[2]],
    shift: portrait ? [0, v.at === 'home' ? 0.265 : 0.23] : v.s, mood: { topK: 1, ...MOODS[v.at] },
  };
}
