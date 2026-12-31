// إعدادات عامة. عدّل هنا دون لمس بقية الكود.
export const SITE_URL = 'https://karraralhsne1-sketch.github.io/al-mudarris-iraqi/';

// kind: 'bot' يستخدم رابط ?start= ، و'user' يستخدم ?text= لأن الحسابات العادية لا تدعم start.
export const BOT = { username: 'uyebot', kind: 'bot', url: 'https://t.me/uyebot' };

export const VERSION = '14';

// قنوات وزارة التربية الرسمية. رابط واتساب منشور في القناة الموثقة للوزارة نفسها.
export const MINISTRY = { wa: 'https://whatsapp.com/channel/0029Va8OwXw8fewk4n6ufK1J', tg: 'https://t.me/s/Educationiq', fb: 'https://www.facebook.com/Iraq.Ministry.of.Education/' };

// محطات القاعة بالترتيب. الكاميرا تتحرك من اليمين إلى اليسار (اتجاه القراءة العربي).
export const STATIONS = [
  { id: 'home', label: 'الرئيسية', icon: 'home', tone: 'dark' },
  { id: 'stages', label: 'المراحل', icon: 'layers', tone: 'dark' },
  { id: 'library', label: 'المكتبة', icon: 'book', tone: 'dark' },
  { id: 'tests', label: 'الاختبارات', icon: 'check', tone: 'dark' },
  { id: 'admissions', label: 'القبولات', icon: 'university', tone: 'dark' },
  { id: 'results', label: 'النتائج', icon: 'chart', tone: 'dark' },
  { id: 'news', label: 'الأخبار', icon: 'news', tone: 'dark' },
];

// النصوص الأصلية. يغيّرها المالك من لوحة الإدارة دون تعديل هذا الملف.
export const HOME = { title: 'شدّ حيلك،\nوخلّ التميّز عادتك.', lead: 'صفك وموادك واختباراتك وقبولك الجامعي في مكان واحد.', cta: { label: 'ابدأ من مرحلتك', url: '#/stages' }, gates: ['stages', 'library', 'tests', 'admissions'] };
export const GATES = {
  stages: ['layers', 'المراحل الدراسية', '15 صفاً وفرعاً', '#/stages'], library: ['book', 'المكتبة التعليمية', 'كتب وملازم حسب الصف', '#/library'], tests: ['check', 'بنك الأسئلة', 'اختبارات لكل صف ومادة مع الشرح', '#/tests'], admissions: ['university', 'مساعد القبول', 'خياراتك حسب معدلك وفرعك', '#/admissions'],
  results: ['chart', 'النتائج الوزارية', 'حسب السنة والدور', '#/results'], news: ['news', 'أخبار التربية', 'من الوزارة ووكالات الأنباء', '#/news'], me: ['user', 'مساحة الطالب', 'خطتك وتقدمك وأخطاؤك', '#/me'],
};
export const HEADS = {
  stages: ['اختر مرحلتك', ''], library: ['المكتبة التعليمية', 'اختر الصف لفتح كتبه وملازمه وملخصاته ودروسه.'], tests: ['بنك الأسئلة والاختبارات', 'بنك مستقل لكل صف ومادة: قصير وشامل وحسب المحور، مع شرح بعد كل إجابة.'],
  admissions: ['القبولات الجامعية', 'اكتب معدلك وقارن خياراتك من ملفات وزارة التعليم العالي المنشورة.'], results: ['النتائج الوزارية', ''], news: ['أخبار التربية والتعليم', 'منشورات الوزارة وأخبار التعليم من وكالات الأنباء، ومع كل خبر مصدره ورابطه الأصلي.'],
};
export const QUIZ = { short: 5, unit: 10, full: 20 };
