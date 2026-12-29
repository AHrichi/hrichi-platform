import type { Chapter } from '../course.model';

export const CHAPTER_11: Chapter = {
  id: 'ch11',
  title: 'الدليل المرئي الشامل لعلامات المرور',
  sections: [
    {
      kind: 'signs',
      id: 'ch11-sec1',
      title: 'علامات الخطر (A)',
      family: 'danger',
    },
    {
      kind: 'signs',
      id: 'ch11-sec2',
      title: 'علامات الأولوية (AB)',
      family: 'priority',
    },
    {
      kind: 'signs',
      id: 'ch11-sec3',
      title: 'علامات الخطر المؤقتة (AK)',
      family: 'temporary',
    },
    {
      kind: 'signs',
      id: 'ch11-sec4',
      title: 'علامات المنع (B)',
      family: 'ban',
    },
    {
      kind: 'signs',
      id: 'ch11-sec5',
      title: 'علامات الإجبار (B)',
      family: 'order',
    },
    {
      kind: 'signs',
      id: 'ch11-sec6',
      title: 'علامات نهاية المنع والإجبار (B)',
      family: 'end',
    },
    {
      kind: 'signs',
      id: 'ch11-sec7',
      title: 'علامات الإرشاد (C)',
      family: 'guide',
    },
    {
      kind: 'signs',
      id: 'ch11-sec8',
      title: 'علامات الخدمات (CE)',
      family: 'service',
    },
    {
      kind: 'signs',
      id: 'ch11-sec9',
      title: 'لوحات نقل المواد الخطرة (ADR)',
      family: 'goods',
    },
  ],
};
