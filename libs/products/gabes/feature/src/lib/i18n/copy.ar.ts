import type { GabesCopy } from './copy.en';

// To be checked by a fluent reader before the venue uses it (review §6, Q9).
export const AR: GabesCopy = {
  app: {
    name: 'مغامرة قابس',
    skip: 'انتقل إلى المحتوى',
    nav: 'القائمة الرئيسية',
    board: 'لوحة الحالة',
    language: 'اللغة',
    demo: 'حديقة تجريبية: كل الأسماء والقراءات هنا وهمية.',
  },
  board: {
    title: 'اليوم في الحديقة',
    lead: 'ما يمكن تشغيله الآن. أيّ نقص أو شكّ يُبقي النشاط مغلقًا.',
    loading: 'جارٍ تحميل اليوم…',
    error: 'تعذّر تحميل معطيات اليوم.',
    retry: 'أعد المحاولة',
    open: 'مفتوح',
    paused: 'متوقّف مؤقتًا',
    closed: 'مغلق',
    onDuty: 'في المناوبة',
    nobody: 'لا أحد بعد',
    lastGust: 'آخر هبّة',
    gustAt: (gust: string, time: string) => `${gust} كم/س على الساعة ${time}`,
    noGust: 'لا توجد قراءة بعد',
    reportFault: 'الإبلاغ عن عطل',
    faultNote: 'أُبلغ عنه من لوحة الحالة',
    reportedFault: (activity: string) =>
      `تمّ الإبلاغ عن عطل: يبقى ${activity} مغلقًا حتى يرفعه شخص مخوّل.`,
  },
  reasons: {
    noOpeningCheck: 'قائمة فحص الافتتاح لم تُنجز بعد.',
    failedCheck: 'فشل أحد الفحوص. يجب أن يرفعه شخص مخوّل.',
    closedForDay: 'مغلق لبقية اليوم.',
    missingCrew: (roles: string) => `ينقص في المناوبة: ${roles}.`,
    noWindLimit: 'لم يُحدَّد حدّ للرياح. حدّده في لوحة الإدارة.',
    noWindReading: 'لا توجد قراءة للرياح بعد. خذ قراءة عند البرج.',
    staleWindReading: (minutes: string) =>
      `مرّت ${minutes} دقيقة على آخر قراءة للرياح.`,
    tooWindy: (gust: string, limit: string) =>
      `هبّات بسرعة ${gust} كم/س، فوق حدّه البالغ ${limit} كم/س.`,
  },
  roles: {
    'tower-operator': 'مشغّل البرج',
    'landing-operator': 'مشغّل نقطة الوصول',
    rescuer: 'المنقذ',
    'first-aider': 'المسعف',
    instructor: 'المدرّب',
    host: 'المضيف',
  },
};
