import type { SearchCopy } from './search-copy.en';

export const SEARCH_AR: SearchCopy = {
  title: 'بحث',
  close: 'إغلاق البحث',
  label: 'عمّ تبحث؟',
  hint: 'اسم أو رمز حجز أو رقم هاتف أو صفحة.',
  start: 'تُفتح كثيرًا',
  groups: {
    people: 'الأشخاص والحجوزات',
    planned: 'الأفلام والمخيمات والدورات والفعاليات',
    pages: 'الصفحات',
    guides: 'الأدلة والمواد',
    site: 'في الورشة',
  },
  found: (count) => `عدد النتائج: ${count}`,
  none: (typed) => `لا شيء عن «${typed}».`,
  noneHint: 'جرّب كلمة واحدة، أو بداية الرمز، أو آخر أربعة أرقام.',
  reading: 'البحث في الحجوزات…',
  offline: 'لا يوجد اتصال: لا يشمل البحث الحجوزات.',
  failed: 'تعذّرت قراءة الحجوزات: لا يشملها البحث.',
};
