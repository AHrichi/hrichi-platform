/**
 * What a notice says, in the device's language. Pure, so the tests can
 * read every message without a server. No visitor's name or phone: it
 * shows on a locked screen. A nudge names the colleague it is from.
 */
export type Lang = 'ar' | 'fr' | 'en';
export type NoticeTopic =
  'requests' | 'cinema' | 'open-day' | 'camps' | 'courses' | 'nudges';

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

/** What is booked; a nudge's title is who it is from. */
type BookingTopic = Exclude<NoticeTopic, 'nudges'>;

const TITLES: Readonly<Record<Lang, Readonly<Record<BookingTopic, string>>>> = {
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
    body: 'Cet appareil recevra les notifications du parc.',
    url: '/notifications',
  },
  en: {
    title: 'Notices work',
    body: 'This device gets the park’s notifications.',
    url: '/notifications',
  },
  ar: {
    title: 'الإشعارات تعمل',
    body: 'سيستقبل هذا الجهاز إشعارات الحديقة.',
    url: '/notifications',
  },
};

/** A nudge between teammates (ADR-0066): five things to say, in three languages. */
interface NudgeWords {
  readonly nudged: (from: string) => string;
  /** The same nudge to everyone at once (ADR-0068). */
  readonly nudgedAll: (from: string) => string;
  readonly answered: (from: string) => string;
  readonly kinds: Readonly<Record<string, string>>;
  readonly answers: Readonly<Record<string, string>>;
}

const NUDGES: Readonly<Record<Lang, NudgeWords>> = {
  fr: {
    nudged: (from) => `${from} vous fait signe`,
    nudgedAll: (from) => `${from} à toute l’équipe`,
    answered: (from) => `${from} a répondu`,
    kinds: {
      hello: '👋 Coucou !',
      call: '📞 Appelez-moi, s’il vous plaît.',
      come: '🏃 Venez me voir, s’il vous plaît.',
      where: '📍 Où êtes-vous ? Partagez votre position.',
      ok: '👍 Tout va bien ?',
    },
    answers: {
      ok: '👍 D’accord',
      coming: '🏃 J’arrive',
      later: '⏳ Pas maintenant',
    },
  },
  en: {
    nudged: (from) => `${from} nudged you`,
    nudgedAll: (from) => `${from} to the whole team`,
    answered: (from) => `${from} answered`,
    kinds: {
      hello: '👋 Hello!',
      call: '📞 Call me, please.',
      come: '🏃 Come to me, please.',
      where: '📍 Where are you? Share your place.',
      ok: '👍 Everything OK?',
    },
    answers: {
      ok: '👍 OK',
      coming: '🏃 On my way',
      later: '⏳ Not now',
    },
  },
  ar: {
    nudged: (from) => `تنبيه من ${from}`,
    nudgedAll: (from) => `من ${from} إلى الفريق كلّه`,
    answered: (from) => `ردّ من ${from}`,
    kinds: {
      hello: '👋 مرحبًا!',
      call: '📞 اتّصل بي من فضلك.',
      come: '🏃 تعالَ إليّ من فضلك.',
      where: '📍 أين أنت؟ شارك موقعك.',
      ok: '👍 هل كلّ شيء بخير؟',
    },
    answers: {
      ok: '👍 حسنًا',
      coming: '🏃 أنا في الطريق',
      later: '⏳ ليس الآن',
    },
  },
};

/** In their own words (ADR-0067), as written, with a picture before them. */
function ownWords(words: string): string {
  return !words || /^\p{Extended_Pictographic}/u.test(words)
    ? words
    : `💬 ${words}`;
}

function nudgeText(facts: Facts, lang: Lang): NoticeText {
  const words = NUDGES[lang];
  const from = str(facts['from']);
  const who = str(facts['who']);
  const answer = words.answers[str(facts['answer'])];
  return {
    title: answer
      ? words.answered(from)
      : facts['everyone'] === true
        ? words.nudgedAll(from)
        : words.nudged(from),
    body:
      answer ??
      words.kinds[str(facts['kind'])] ??
      (ownWords(str(facts['words'])) || words.kinds['hello']),
    url: who ? `/today/teammates?who=${who}` : '/today/teammates',
  };
}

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
  if (topic === 'nudges') return nudgeText(facts, lang);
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
  topic?: NoticeTopic,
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
      // Someone is waiting for an answer: felt in a pocket.
      ...(topic === 'nudges' ? { vibrate: [200, 100, 200] } : {}),
      data: {
        onActionClick: {
          default: { operation: 'navigateLastFocusedOrOpen', url: text.url },
        },
      },
    },
  });
}
