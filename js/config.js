// إعدادات عامة. عدّل هنا دون لمس بقية الكود.
export const SITE_URL = 'https://karraralhsne1-sketch.github.io/al-mudarris-iraqi/';

// kind: 'bot' يستخدم رابط ?start= ، و'user' يستخدم ?text= لأن الحسابات العادية لا تدعم start.
export const BOT = { username: 'uyebot', kind: 'bot', url: 'https://t.me/uyebot' };

export const VERSION = '11';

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
