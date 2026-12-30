import { getCatalog, getSettings } from './data/store.js';
import * as L from './ui/learn.js';
import { closedScreen } from './ui/notices.js';
import { quizScreen } from './ui/quiz.js';
import { admissionsScreen } from './ui/admissions.js';
import { newsScreen } from './ui/news.js';
import { errorsScreen, meScreen, setupScreen, syncScreen } from './ui/me.js';
import { readerScreen } from './ui/reader.js';
import { resultsGradeScreen, resultsScreen } from './ui/results.js';

// المسار بعد # يحدد الشاشة، وموضع الكاميرا (view)، ومحطة شريط التنقل (nav).
const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
export async function resolveRoute(hash) {
  let raw = hash.replace(/^#\/?/, ''); try { raw = decodeURI(raw); } catch { raw = ''; }
  const p = raw.split('/').filter(Boolean), c = await getCatalog();
  const grade = c.grades.find((g) => g.id === p[1]), stage = c.stages.find((s) => s.id === p[1]);
  const closed = (await getSettings()).closed || {};
  const R = (path, view, nav, load, params = {}, extra = {}) => ({ path, view, nav, load: () => (closed[nav] && p[0] !== 'admin' && p[0] !== 'me' ? closedScreen(nav, closed[nav]) : load(params)), ...extra });
  switch (p[0]) {
    case undefined: case 'home': return R('#/', 'home', 'home', L.homeScreen);
    case 'stages': return stage ? R(`#/stages/${stage.id}`, 'grades', 'stages', L.gradesScreen, { stage: stage.id }, { stage: stage.id }) : R('#/stages', 'stages', 'stages', L.stagesScreen);
    case 'library': return R('#/library', 'library', 'library', L.libraryScreen);
    case 'class':
      if (!grade) break;
      if (p[2] === 'subject') { if (!grade.subjects.includes(p[3])) break; return R(`#/class/${grade.id}/subject/${p[3]}`, 'subject', 'library', L.subjectScreen, { grade: grade.id, subject: p[3] }, { subject: p[3] }); }
      return R(`#/class/${grade.id}${p[2] ? `/${p[2]}` : ''}`, 'class', 'library', L.classScreen, { grade: grade.id, tab: p[2] });
    case 'tests': return R(`#/tests${grade ? `/${grade.id}` : ''}`, 'tests', 'tests', L.testsScreen, { grade: grade?.id });
    case 'quiz': { if (!grade?.subjects.includes(p[2])) break; const m = p[3] === 'run' ? 'run' : ''; return R(`#/quiz/${grade.id}/${p[2]}${m ? '/run' : p[3] === 'unit' ? `/unit/${p[4]}` : ''}`, 'quiz', 'tests', quizScreen, { grade: grade.id, subject: p[2], mode: m, unit: p[3] === 'unit' ? p[4] : '' }); }
    case 'read': return R(`#/read/${p[1]}`, 'class', 'library', readerScreen, { id: p[1] }, { reading: true });
    case 'me': { const S = { setup: setupScreen, errors: errorsScreen, sync: syncScreen, restore: syncScreen }[p[1]]; return R(`#/me${S ? `/${p[1]}${p[1] === 'restore' ? `/${p[2]}` : ''}` : ''}`, 'me', 'home', S || meScreen, { code: p[1] === 'restore' ? p[2] : '' }); }
    case 'admissions': { const q = dec(p[3] || ''); return R(`#/admissions${p[1] ? `/${p[1]}` : ''}${p[2] ? `/${p[2]}` : ''}${q ? `/${encodeURIComponent(q)}` : ''}`, 'admissions', 'admissions', admissionsScreen, { tab: p[1], src: p[2], q }); }
    case 'results': return ['third', 'sixth'].includes(p[1]) ? R(`#/results/${p[1]}`, 'results-grade', 'results', resultsGradeScreen, { grade: p[1] }) : R('#/results', 'results', 'results', resultsScreen);
    case 'news': return R('#/news', 'news', 'news', newsScreen);
    case 'admin': return R('#/admin', 'class', 'library', async () => (await import('./ui/admin/index.js')).adminScreen());
    case 'share': return R('#/share', 'share', 'home', L.shareScreen);
  }
  return R('#/', 'home', 'home', L.homeScreen);
}
