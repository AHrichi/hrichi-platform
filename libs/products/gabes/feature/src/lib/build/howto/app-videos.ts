// Written by tools/gabes-demo-videos/publish.mjs: do not edit by hand.
import type { AppVideo, AppVideoId } from './app-video.model';
import type { Lang } from '@ah/products/gabes/domain';

/** The languages whose videos are read aloud; the others have captions only. */
export const SPOKEN: Readonly<Record<Lang, boolean>> = {
  en: true,
  fr: true,
  ar: false,
};

export const APP_VIDEOS: readonly AppVideo[] = [
  {
    id: 'find-your-way',
    file: '01-find-your-way',
    title: {
      en: 'Find your way around',
      fr: 'Prendre ses repères',
      ar: 'تعرّف على التطبيق',
    },
    lead: {
      en: 'One website for your visitors, one app for your team.',
      fr: 'Un site pour vos visiteurs, une appli pour votre équipe.',
      ar: 'موقع واحد لزوّارك، وتطبيق واحد لفريقك.',
    },
    seconds: { en: 56, fr: 59, ar: 58 },
    bytes: { en: 5479341, fr: 6060683, ar: 4573793 },
  },
  {
    id: 'change-the-words',
    file: '02-change-the-words',
    title: {
      en: 'Change the words on your website',
      fr: 'Changer les textes de votre site',
      ar: 'غيّر نصوص موقعك',
    },
    lead: {
      en: 'In three languages, without breaking anything.',
      fr: 'Dans les trois langues, sans rien casser.',
      ar: 'باللغات الثلاث، ومن دون أن تفسد شيئًا.',
    },
    seconds: { en: 61, fr: 61, ar: 60 },
    bytes: { en: 6322732, fr: 6619688, ar: 5468556 },
  },
  {
    id: 'change-the-look',
    file: '03-change-the-look',
    title: {
      en: 'Give the website a new look',
      fr: 'Donner un nouveau visage au site',
      ar: 'امنح الموقع مظهرًا جديدًا',
    },
    lead: {
      en: 'Seasons, sections and announcements.',
      fr: 'Les saisons, les sections et les annonces.',
      ar: 'المواسم والأقسام والإعلانات.',
    },
    seconds: { en: 61, fr: 63, ar: 61 },
    bytes: { en: 7245972, fr: 7215121, ar: 5798448 },
  },
  {
    id: 'open-day',
    file: '04-open-day',
    title: {
      en: 'Announce an open day',
      fr: 'Annoncer des portes ouvertes',
      ar: 'أعلن عن يوم الأبواب المفتوحة',
    },
    lead: {
      en: 'With a countdown, and a list of who is coming.',
      fr: 'Avec un compte à rebours et la liste de ceux qui viennent.',
      ar: 'مع عدّ تنازلي وقائمة بمن سيأتي.',
    },
    seconds: { en: 59, fr: 62, ar: 68 },
    bytes: { en: 6860484, fr: 7506773, ar: 6111249 },
  },
  {
    id: 'movie-night',
    file: '05-movie-night',
    title: {
      en: 'Plan a movie night',
      fr: 'Préparer une soirée cinéma',
      ar: 'خطّط لسهرة سينما',
    },
    lead: {
      en: 'From the idea to a page where people pick their seats.',
      fr: 'De l’idée à la page où l’on choisit sa place.',
      ar: 'من الفكرة إلى صفحة يختار فيها الناس مقاعدهم.',
    },
    seconds: { en: 51, fr: 56, ar: 52 },
    bytes: { en: 4854866, fr: 5398942, ar: 4092628 },
  },
  {
    id: 'book-seats',
    file: '06-book-seats',
    title: {
      en: 'How a visitor books a film',
      fr: 'Comment un visiteur réserve un film',
      ar: 'كيف يحجز الزائر فيلمًا',
    },
    lead: {
      en: 'Three steps on a phone, and the ticket is there.',
      fr: 'Trois étapes sur un téléphone, et le billet est là.',
      ar: 'ثلاث خطوات على الهاتف، والتذكرة جاهزة.',
    },
    seconds: { en: 48, fr: 48, ar: 50 },
    bytes: { en: 5237642, fr: 5707830, ar: 4884856 },
  },
  {
    id: 'film-evening',
    file: '07-film-evening',
    title: {
      en: 'The evening of the film',
      fr: 'Le soir du film',
      ar: 'ليلة العرض',
    },
    lead: {
      en: 'Tickets, payments, and the gate.',
      fr: 'Les billets, les paiements et l’entrée.',
      ar: 'التذاكر والدفع والمدخل.',
    },
    seconds: { en: 61, fr: 65, ar: 62 },
    bytes: { en: 6682860, fr: 7381270, ar: 5993961 },
  },
  {
    id: 'visit-requests',
    file: '08-visit-requests',
    title: {
      en: 'Answer a visit request',
      fr: 'Répondre à une demande de visite',
      ar: 'أجب عن طلب زيارة',
    },
    lead: {
      en: 'A company, a school or a birthday asks to come.',
      fr: 'Une entreprise, une école ou une famille veut venir.',
      ar: 'شركة أو مدرسة أو عائلة تريد الحضور.',
    },
    seconds: { en: 54, fr: 55, ar: 56 },
    bytes: { en: 5932522, fr: 6293295, ar: 4959507 },
  },
  {
    id: 'camping',
    file: '09-camping',
    title: { en: 'Run a camp', fr: 'Organiser un camp', ar: 'نظّم مخيّمًا' },
    lead: {
      en: 'Bookings, tents, and everything to bring.',
      fr: 'Les réservations, les tentes et tout le matériel.',
      ar: 'الحجوزات والخيام وكل ما يجب إحضاره.',
    },
    seconds: { en: 64, fr: 67, ar: 66 },
    bytes: { en: 8676519, fr: 9626135, ar: 7368814 },
  },
  {
    id: 'courses',
    file: '10-courses',
    title: {
      en: 'Teach a course',
      fr: 'Donner une formation',
      ar: 'قدّم دورة تدريبية',
    },
    lead: {
      en: 'Dates, requests, and certificates.',
      fr: 'Les dates, les demandes et les attestations.',
      ar: 'المواعيد والطلبات والشهادات.',
    },
    seconds: { en: 53, fr: 55, ar: 56 },
    bytes: { en: 6898483, fr: 7487296, ar: 6031699 },
  },
];

export const APP_VIDEO_IDS: readonly AppVideoId[] = APP_VIDEOS.map((v) => v.id);
