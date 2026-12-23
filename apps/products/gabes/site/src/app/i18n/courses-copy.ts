import type {
  CourseAsker,
  CourseRequestProblem,
  Lang,
} from '@ah/products/gabes/domain/site';
import { counted, some } from './counted';

/**
 * The courses pages' words (ADR-0056), apart from the rest of the site's:
 * only those pages load them. What a course teaches, to whom and by whom
 * is the owner's own text, never here.
 */
export interface CoursesCopy {
  readonly title: string;
  /** In search results: the words people look for. */
  readonly seoTitle: string;
  readonly lead: string;
  readonly none: string;
  readonly gone: string;
  readonly all: string;
  readonly next: (day: string) => string;
  readonly toAgree: string;
  readonly person: (price: string) => string;
  readonly group: (price: string, people: number) => string;
  readonly askPrice: string;
  readonly about: string;
  readonly learn: string;
  readonly audience: string;
  readonly bring: string;
  readonly instructor: (name: string) => string;
  readonly certificate: string;
  readonly certificateBody: string;
  readonly ask: string;
  readonly when: string;
  readonly dates: string;
  readonly noDates: string;
  readonly span: (from: string, to: string) => string;
  readonly hours: (from: string, to: string, eachDay: boolean) => string;
  readonly left: (n: number) => string;
  readonly full: string;
  readonly otherDate: string;
  readonly otherDateHint: string;
  readonly day: string;
  readonly slot: string;
  readonly who: string;
  readonly askers: Readonly<Record<CourseAsker, string>>;
  readonly organisation: string;
  readonly people: string;
  readonly upTo: (n: number) => string;
  readonly bigger: string;
  readonly contact: string;
  readonly name: string;
  readonly phone: string;
  readonly note: string;
  readonly notePlaceholder: string;
  readonly consent: string;
  readonly total: (price: string) => string;
  readonly totalLater: string;
  readonly payLater: string;
  readonly send: string;
  readonly sending: string;
  readonly done: string;
  readonly doneLead: (people: number, course: string) => string;
  readonly doneNext: string;
  readonly ref: string;
  readonly follow: string;
  /** `no-when`: none of the dates, nor another, was chosen. */
  readonly problems: Readonly<Record<CourseRequestProblem | 'no-when', string>>;
  readonly closed: string;
  readonly fullNow: string;
  readonly limit: string;
}

export const COURSES: Readonly<Record<Lang, CoursesCopy>> = {
  fr: {
    title: 'Formations',
    seoTitle: 'Formations à Gabès',
    lead: 'Choisissez une formation, puis une date. Ou proposez la vôtre.',
    none: 'Aucune formation n’est ouverte pour le moment. Une question ? Écrivez-nous.',
    gone: 'Cette formation n’est plus proposée. Voici les autres.',
    all: 'Toutes les formations',
    next: (day) => `Prochaine date : ${day}`,
    toAgree: 'Date à convenir',
    person: (price) => `${price} par personne`,
    group: (price, n) =>
      `${price} pour un groupe, jusqu’à ${some(n, 'une personne', 'personnes')}`,
    askPrice: 'Prix sur demande',
    about: 'La formation',
    learn: 'Ce que vous apprendrez',
    audience: 'Pour qui',
    bring: 'À apporter',
    instructor: (name) => `Avec ${name}`,
    certificate: 'Attestation de présence',
    certificateBody:
      'Le parc vous remet une attestation de présence à la fin. Ce n’est pas un diplôme.',
    ask: 'Demander cette formation',
    when: 'Quand ?',
    dates: 'Les dates prévues',
    noDates: 'Aucune date n’est prévue : dites-nous quand vous arrange.',
    span: (from, to) => `du ${from} au ${to}`,
    hours: (from, to, eachDay) =>
      `de ${from} à ${to}${eachDay ? ' chaque jour' : ''}`,
    left: (n) => some(n, 'Plus qu’une place', 'places'),
    full: 'Complet',
    otherDate: 'Une autre date',
    otherDateHint: 'Nous en convenons ensemble.',
    day: 'Le jour qui vous arrange (facultatif)',
    slot: 'Moment de la journée',
    who: 'Pour qui ?',
    askers: { person: 'Moi et mes proches', group: 'Un groupe' },
    organisation: 'Entreprise, école ou association',
    people: 'Nombre de personnes',
    upTo: (n) => `Jusqu’à ${some(n, 'une personne', 'personnes')}.`,
    bigger: 'Vous êtes plus ? Choisissez « Une autre date ».',
    contact: 'Vos coordonnées',
    name: 'Votre nom',
    phone: 'Votre téléphone (WhatsApp)',
    note: 'Un message ?',
    notePlaceholder: 'Une question, un besoin particulier…',
    consent:
      'J’accepte que Gabès Adventure garde ces informations pour organiser la formation.',
    total: (price) => `Total : ${price}`,
    totalLater: 'Nous vous donnons le prix en répondant.',
    payLater: 'Rien à payer maintenant : nous vous répondons d’abord.',
    send: 'Envoyer ma demande',
    sending: 'Envoi…',
    done: 'Demande envoyée !',
    doneLead: (n, course) =>
      `${some(n, '1 personne', 'personnes')} pour « ${course} ».`,
    doneNext: 'Nous vous contactons bientôt pour confirmer.',
    ref: 'Votre référence',
    follow: 'Suivre ma demande',
    problems: {
      'no-when': 'Choisissez une date, ou « Une autre date ».',
      'no-course': 'Cette formation n’est plus proposée.',
      'no-session': 'Cette date n’est plus ouverte. Choisissez-en une autre.',
      'missing-organisation': 'Indiquez le nom de votre groupe.',
      'bad-people': 'Indiquez combien vous serez.',
      'too-many': 'C’est plus que les places possibles ici.',
      'bad-day': 'Choisissez un jour à venir.',
      'missing-name': 'Indiquez votre nom.',
      'bad-phone': 'Vérifiez le numéro : 8 chiffres en Tunisie.',
      'too-long': 'Ce texte est trop long.',
      'no-consent': 'Cochez la case pour que nous puissions vous répondre.',
    },
    closed: 'Les demandes pour cette date viennent de fermer.',
    fullNow: 'Les dernières places viennent d’être prises.',
    limit:
      'Vous avez déjà envoyé plusieurs demandes aujourd’hui. Écrivez-nous plutôt.',
  },
  en: {
    title: 'Courses',
    seoTitle: 'Courses in Gabès',
    lead: 'Choose a course, then a date. Or suggest your own.',
    none: 'No course is open right now. A question? Write to us.',
    gone: 'This course is no longer offered. Here are the others.',
    all: 'All courses',
    next: (day) => `Next date: ${day}`,
    toAgree: 'Date to agree',
    person: (price) => `${price} per person`,
    group: (price, n) =>
      `${price} for a group, up to ${some(n, 'one person', 'people')}`,
    askPrice: 'Price on request',
    about: 'The course',
    learn: 'What you will learn',
    audience: 'Who it is for',
    bring: 'What to bring',
    instructor: (name) => `With ${name}`,
    certificate: 'Certificate of attendance',
    certificateBody:
      'The park gives you a certificate of attendance at the end. It is not a diploma.',
    ask: 'Ask for this course',
    when: 'When?',
    dates: 'Planned dates',
    noDates: 'No date is planned: tell us when suits you.',
    span: (from, to) => `${from} to ${to}`,
    hours: (from, to, eachDay) =>
      `${from} to ${to}${eachDay ? ' each day' : ''}`,
    left: (n) => some(n, 'One place left', 'places'),
    full: 'Full',
    otherDate: 'Another date',
    otherDateHint: 'We agree it together.',
    day: 'The day that suits you (optional)',
    slot: 'Time of day',
    who: 'Who is it for?',
    askers: { person: 'Me and people I know', group: 'A group' },
    organisation: 'Company, school or association',
    people: 'Number of people',
    upTo: (n) => `Up to ${some(n, 'one person', 'people')}.`,
    bigger: 'More of you? Choose “Another date”.',
    contact: 'Your details',
    name: 'Your name',
    phone: 'Your phone (WhatsApp)',
    note: 'A message?',
    notePlaceholder: 'A question, a special need…',
    consent:
      'I agree that Gabès Adventure keeps these details to organise the course.',
    total: (price) => `Total: ${price}`,
    totalLater: 'We tell you the price when we answer.',
    payLater: 'Nothing to pay now: we answer you first.',
    send: 'Send my request',
    sending: 'Sending…',
    done: 'Request sent!',
    doneLead: (n, course) =>
      `${some(n, '1 person', 'people')} for “${course}”.`,
    doneNext: 'We contact you soon to confirm.',
    ref: 'Your reference',
    follow: 'Follow my request',
    problems: {
      'no-when': 'Choose a date, or “Another date”.',
      'no-course': 'This course is no longer offered.',
      'no-session': 'This date is no longer open. Choose another.',
      'missing-organisation': 'Give your group’s name.',
      'bad-people': 'Say how many you will be.',
      'too-many': 'That is more than the places possible here.',
      'bad-day': 'Choose a day to come.',
      'missing-name': 'Give your name.',
      'bad-phone': 'Check the number: 8 digits in Tunisia.',
      'too-long': 'This text is too long.',
      'no-consent': 'Tick the box so we can answer you.',
    },
    closed: 'Requests for this date have just closed.',
    fullNow: 'The last places have just been taken.',
    limit:
      'You have already sent several requests today. Please write to us instead.',
  },
  ar: {
    title: 'الدورات التدريبية',
    seoTitle: 'دورات تدريبية في قابس',
    lead: 'اختاروا دورة ثم موعدًا، أو اقترحوا موعدًا يناسبكم.',
    none: 'لا توجد دورات مفتوحة حاليًا. لديكم سؤال؟ راسلونا.',
    gone: 'لم تعد هذه الدورة متاحة. إليكم الدورات الأخرى.',
    all: 'كل الدورات',
    next: (day) => `الموعد القادم: ${day}`,
    toAgree: 'الموعد بالاتفاق',
    person: (price) => `${price} للشخص`,
    group: (price, n) =>
      `${price} للمجموعة، حتى ${counted(n, 'شخص واحد', 'شخصين', 'أشخاص', 'شخصًا')}`,
    askPrice: 'السعر عند الطلب',
    about: 'عن الدورة',
    learn: 'ما ستتعلّمونه',
    audience: 'لمن هذه الدورة',
    bring: 'ما يجب إحضاره',
    instructor: (name) => `مع ${name}`,
    certificate: 'شهادة حضور',
    certificateBody:
      'تسلّمكم الحديقة شهادة حضور في نهاية الدورة. وهي ليست شهادة علمية.',
    ask: 'طلب هذه الدورة',
    when: 'متى؟',
    dates: 'المواعيد المحددة',
    noDates: 'لا يوجد موعد محدد: أخبرونا بما يناسبكم.',
    span: (from, to) => `من ${from} إلى ${to}`,
    hours: (from, to, eachDay) =>
      `من ${from} إلى ${to}${eachDay ? ' كل يوم' : ''}`,
    left: (n) => counted(n, 'بقي مكان واحد', 'بقي مكانان', 'أماكن', 'مكانًا'),
    full: 'اكتمل العدد',
    otherDate: 'موعد آخر',
    otherDateHint: 'نتفق عليه معًا.',
    day: 'اليوم الذي يناسبكم (اختياري)',
    slot: 'وقت اليوم',
    who: 'لمن؟',
    askers: { person: 'لي ولمعارفي', group: 'لمجموعة' },
    organisation: 'المؤسسة أو المدرسة أو الجمعية',
    people: 'عدد الأشخاص',
    upTo: (n) => `حتى ${counted(n, 'شخص واحد', 'شخصين', 'أشخاص', 'شخصًا')}.`,
    bigger: 'عددكم أكبر؟ اختاروا «موعد آخر».',
    contact: 'بيانات الاتصال',
    name: 'الاسم',
    phone: 'الهاتف (واتساب)',
    note: 'رسالة؟',
    notePlaceholder: 'سؤال أو حاجة خاصة…',
    consent: 'أوافق على أن تحتفظ Gabès Adventure بهذه المعلومات لتنظيم الدورة.',
    total: (price) => `المجموع: ${price}`,
    totalLater: 'نخبركم بالسعر عند الرد.',
    payLater: 'لا شيء للدفع الآن: نردّ عليكم أولًا.',
    send: 'إرسال الطلب',
    sending: 'جارٍ الإرسال…',
    done: 'تم إرسال الطلب!',
    doneLead: (n, course) =>
      `${counted(n, 'شخص واحد', 'شخصان', 'أشخاص', 'شخصًا')} في «${course}».`,
    doneNext: 'سنتصل بكم قريبًا للتأكيد.',
    ref: 'رقم طلبكم',
    follow: 'متابعة طلبي',
    problems: {
      'no-when': 'اختاروا موعدًا، أو «موعد آخر».',
      'no-course': 'لم تعد هذه الدورة متاحة.',
      'no-session': 'لم يعد هذا الموعد مفتوحًا. اختاروا موعدًا آخر.',
      'missing-organisation': 'اكتبوا اسم مجموعتكم.',
      'bad-people': 'أخبرونا كم سيكون عددكم.',
      'too-many': 'هذا أكثر من الأماكن الممكنة هنا.',
      'bad-day': 'اختاروا يومًا قادمًا.',
      'missing-name': 'اكتبوا اسمكم.',
      'bad-phone': 'تحققوا من الرقم: 8 أرقام في تونس.',
      'too-long': 'هذا النص طويل جدًا.',
      'no-consent': 'ضعوا علامة في المربع لنتمكن من الرد عليكم.',
    },
    closed: 'أُغلقت الطلبات لهذا الموعد للتو.',
    fullNow: 'حُجزت آخر الأماكن للتو.',
    limit: 'أرسلتم عدة طلبات اليوم. الأفضل أن تراسلونا.',
  },
};
