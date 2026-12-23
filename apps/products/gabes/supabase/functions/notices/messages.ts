/**
 * What a notice says, in the device's language. Pure, so the tests can
 * read every message without a server. No visitor's name or phone: it
 * shows on a locked screen.
 */
export type Lang = 'ar' | 'fr' | 'en';
export type NoticeTopic =
  'requests' | 'cinema' | 'open-day' | 'camps' | 'courses';

export interface NoticeText {
  readonly title: string;
  readonly body: string;
  /** The team app's page, opened by a tap. */
  readonly url: string;
}

type Facts = Readonly<Record<string, unknown>>;

const TIME_ZONE = 'Africa/Tunis';
const LOCALE: Readonly<Record<Lang, string>> = {
  ar: 'ar-TN',
  fr: 'fr-FR',
  en: 'en-GB',
};

const COMMA: Readonly<Record<Lang, string>> = { ar: '،', fr: ',', en: ',' };

/** "Sat 26 December", from `2026-12-26`; '' when it isn't a day. */
export function dayText(lang: Lang, day: unknown): string {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return '';
  return new Intl.DateTimeFormat(LOCALE[lang], {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${day}T12:00:00Z`));
}

/** The same with the park's clock, from a moment. */
export function momentText(lang: Lang, iso: unknown): string {
  const at = typeof iso === 'string' ? new Date(iso) : null;
  if (!at || Number.isNaN(at.getTime())) return '';
  const day = new Intl.DateTimeFormat(LOCALE[lang], {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    timeZone: TIME_ZONE,
  }).format(at);
  const time = new Intl.DateTimeFormat(LOCALE[lang], {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: TIME_ZONE,
  }).format(at);
  return `${day}${COMMA[lang]} ${time}`;
}

const KINDS: Readonly<Record<Lang, Readonly<Record<string, string>>>> = {
  fr: {
    family: 'Famille',
    friends: 'Entre amis',
    'team-building': 'Team building',
    birthday: 'Anniversaire',
    school: 'École ou colonie',
    other: 'Visite',
  },
  en: {
    family: 'Family',
    friends: 'Friends',
    'team-building': 'Team building',
    birthday: 'Birthday',
    school: 'School or camp',
    other: 'Visit',
  },
  ar: {
    family: 'عائلة',
    friends: 'أصدقاء',
    'team-building': 'بناء الفريق',
    birthday: 'عيد ميلاد',
    school: 'مدرسة أو مخيّم',
    other: 'زيارة',
  },
};

const SLOTS: Readonly<Record<Lang, Readonly<Record<string, string>>>> = {
  fr: { morning: 'matin', afternoon: 'après-midi', evening: 'soir' },
  en: { morning: 'morning', afternoon: 'afternoon', evening: 'evening' },
  ar: { morning: 'صباحًا', afternoon: 'بعد الظهر', evening: 'مساءً' },
};

const TITLES: Readonly<Record<Lang, Readonly<Record<NoticeTopic, string>>>> = {
  fr: {
    requests: 'Nouvelle demande de réservation',
    cinema: 'Nouvelle réservation cinéma',
    'open-day': 'Nouvelle inscription aux portes ouvertes',
    camps: 'Nouvelle réservation camping',
    courses: 'Nouvelle demande de formation',
  },
  en: {
    requests: 'New booking request',
    cinema: 'New movie booking',
    'open-day': 'New open-day sign-up',
    camps: 'New camping booking',
    courses: 'New course request',
  },
  ar: {
    requests: 'طلب حجز جديد',
    cinema: 'حجز سينما جديد',
    'open-day': 'تسجيل جديد لليوم المفتوح',
    camps: 'حجز تخييم جديد',
    courses: 'طلب دورة تدريبية جديد',
  },
};

const TEST: Readonly<Record<Lang, NoticeText>> = {
  fr: {
    title: 'Les avis fonctionnent',
    body: 'Cet appareil vous préviendra des nouvelles réservations.',
    url: '/notifications',
  },
  en: {
    title: 'Notices work',
    body: 'This device will tell you about new bookings.',
    url: '/notifications',
  },
  ar: {
    title: 'الإشعارات تعمل',
    body: 'سيُعلمك هذا الجهاز بالحجوزات الجديدة.',
    url: '/notifications',
  },
};

function people(lang: Lang, n: unknown): string {
  const count = typeof n === 'number' && n > 0 ? Math.trunc(n) : 0;
  if (!count) return '';
  if (lang === 'fr') return count === 1 ? '1 personne' : `${count} personnes`;
  if (lang === 'en') return count === 1 ? '1 person' : `${count} people`;
  // Arabic counts in its own way: one, two, 3–10, then 11 and up.
  if (count === 1) return 'شخص واحد';
  if (count === 2) return 'شخصان';
  const last = count % 100;
  return last >= 3 && last <= 10 ? `${count} أشخاص` : `${count} شخصًا`;
}

function line(...parts: (string | undefined)[]): string {
  return parts.filter(Boolean).join(' · ');
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** A course's name is in three languages: the device's, or one it has. */
function named(lang: Lang, v: unknown): string {
  if (!v || typeof v !== 'object') return '';
  const t = v as Record<string, unknown>;
  return str(t[lang]) || str(t['fr']) || str(t['en']) || str(t['ar']);
}

export function noticeText(
  topic: NoticeTopic,
  facts: Facts,
  lang: Lang,
): NoticeText {
  const title = TITLES[lang][topic];
  const count = people(lang, facts['people']);
  switch (topic) {
    case 'requests': {
      const slot = SLOTS[lang][str(facts['slot'])];
      const day = dayText(lang, facts['day']);
      return {
        title,
        body: line(
          KINDS[lang][str(facts['kind'])] ?? KINDS[lang]['other'],
          count,
          slot && day ? `${day}${COMMA[lang]} ${slot}` : day,
        ),
        url: '/requests?view=requests',
      };
    }
    case 'cinema':
      return {
        title,
        body: line(
          str(facts['title']),
          count,
          momentText(lang, facts['startsAt']),
        ),
        url: '/requests?view=bookings',
      };
    case 'open-day':
      return {
        title,
        body: line(count, dayText(lang, facts['day'])),
        url: '/requests?view=openday',
      };
    case 'camps':
      return {
        title,
        body: line(str(facts['title']), count, dayText(lang, facts['day'])),
        url: str(facts['camp']) ? `/camps/${str(facts['camp'])}` : '/camps',
      };
    case 'courses':
      return {
        title,
        body: line(
          named(lang, facts['title']),
          count,
          dayText(lang, facts['day']),
        ),
        url: str(facts['session'])
          ? `/courses/${str(facts['session'])}`
          : '/courses',
      };
  }
}

export function testText(lang: Lang): NoticeText {
  return TEST[lang];
}

/**
 * The message the team app's service worker shows (Angular's format): the
 * park's logo, and a tap that opens the page, in the app if it is open.
 */
export function noticePayload(
  text: NoticeText,
  tag: string,
  lang: Lang,
): string {
  return JSON.stringify({
    notification: {
      title: text.title,
      body: text.body,
      lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      icon: '/icons/icon-192x192-v2.png',
      badge: '/icons/badge-96x96-v2.png',
      tag,
      data: {
        onActionClick: {
          default: { operation: 'navigateLastFocusedOrOpen', url: text.url },
        },
      },
    },
  });
}
