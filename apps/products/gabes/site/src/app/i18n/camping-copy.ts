import type {
  CampBookingProblem,
  Facility,
  Lang,
} from '@ah/products/gabes/domain/site';

/**
 * The camping page's words (ADR-0050), apart from the rest of the site's:
 * only that page loads them.
 */
export interface CampingCopy {
  readonly camps: string;
  readonly campsLead: string;
  readonly none: string;
  readonly seeCamps: string;
  readonly ownGroup: string;
  readonly ownGroupBody: string;
  readonly ownGroupCta: string;
  readonly from: (day: string, time: string) => string;
  readonly until: (day: string, time: string) => string;
  readonly nights: (n: number) => string;
  readonly left: (n: number) => string;
  readonly full: string;
  readonly adult: (price: string) => string;
  readonly child: (price: string, under: number | null) => string;
  readonly askPrice: string;
  readonly choose: string;
  readonly chosen: string;
  readonly form: (camp: string) => string;
  readonly adults: string;
  readonly children: string;
  readonly childHint: (age: number) => string;
  readonly fewer: string;
  readonly more: string;
  readonly ownTent: string;
  readonly extras: string;
  readonly each: (price: string) => string;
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
  readonly doneLead: (people: number, camp: string) => string;
  readonly doneNext: string;
  readonly ref: string;
  readonly follow: string;
  readonly another: string;
  readonly problems: Readonly<Record<CampBookingProblem, string>>;
  readonly closed: string;
  readonly fullNow: string;
  readonly limit: string;
  readonly know: string;
  readonly hours: string;
  readonly arrive: (time: string) => string;
  readonly leave: (time: string) => string;
  readonly quiet: (from: string, to: string) => string;
  readonly included: string;
  readonly bring: string;
  readonly rules: string;
  readonly onSite: string;
  readonly facilities: Readonly<Record<Facility, string>>;
}

const people = (n: number, one: string, many: string) =>
  n === 1 ? one : `${n} ${many}`;

/** One, two, 3 to 10, 11 and up: Arabic counts in its own way. */
function counted(
  n: number,
  one: string,
  two: string,
  few: string,
  many: string,
): string {
  if (n === 1) return one;
  if (n === 2) return two;
  const last = n % 100;
  return last >= 3 && last <= 10 ? `${n} ${few}` : `${n} ${many}`;
}

export const CAMPING: Readonly<Record<Lang, CampingCopy>> = {
  fr: {
    camps: 'Les prochains camps',
    campsLead: 'Choisissez vos nuits et réservez votre place.',
    none: 'Aucun camp ouvert n’est prévu pour le moment. Vous êtes un groupe ? Demandez vos propres dates.',
    seeCamps: 'Voir les prochains camps',
    ownGroup: 'Vous êtes un groupe ?',
    ownGroupBody:
      'École, entreprise, famille : nous préparons un camp rien que pour vous, à vos dates.',
    ownGroupCta: 'Demander nos dates',
    from: (day, time) => `Du ${day} à ${time}`,
    until: (day, time) => `au ${day} à ${time}`,
    nights: (n) => people(n, '1 nuit', 'nuits'),
    left: (n) => people(n, 'Plus qu’une place', 'places'),
    full: 'Complet',
    adult: (price) => `${price} par adulte`,
    child: (price, under) =>
      under === null
        ? `${price} par enfant`
        : `${price} par enfant de moins de ${under} ans`,
    askPrice: 'Prix sur demande',
    choose: 'Réserver ce camp',
    chosen: 'Choisi',
    form: (camp) => `Réserver : ${camp}`,
    adults: 'Adultes',
    children: 'Enfants',
    childHint: (age) => `Moins de ${age} ans, avec un adulte.`,
    fewer: 'Un de moins',
    more: 'Un de plus',
    ownTent: 'Nous apportons notre tente',
    extras: 'À ajouter',
    each: (price) => `${price} l’unité`,
    name: 'Votre nom',
    phone: 'Votre téléphone (WhatsApp)',
    note: 'Un message ?',
    notePlaceholder: 'Arrivée tardive, question…',
    consent:
      'J’accepte que Gabès Adventure garde ces informations pour organiser le camp.',
    total: (price) => `Total : ${price}`,
    totalLater: 'Nous vous donnons le prix en confirmant.',
    payLater: 'Rien à payer maintenant : nous vous confirmons d’abord.',
    send: 'Réserver',
    sending: 'Envoi…',
    done: 'C’est réservé !',
    doneLead: (n, camp) =>
      `${people(n, '1 personne', 'personnes')} pour « ${camp} ».`,
    doneNext:
      'Nous vous écrivons sur WhatsApp pour confirmer, avec ce qu’il faut apporter.',
    ref: 'Votre référence',
    follow: 'Suivre ma réservation',
    another: 'Voir les autres camps',
    problems: {
      'no-camp': 'Ce camp n’est plus ouvert à la réservation.',
      'no-adult': 'Au moins un adulte doit venir.',
      'too-many': 'Il n’y a pas assez de places pour tout le monde.',
      'missing-name': 'Indiquez votre nom.',
      'bad-phone': 'Ce numéro ne semble pas valide.',
      'too-long': 'Raccourcissez votre message.',
      'no-consent': 'Cochez la case pour que nous puissions vous répondre.',
    },
    closed: 'Les réservations pour ce camp viennent de fermer.',
    fullNow: 'Les dernières places viennent d’être prises.',
    limit: 'Vous avez déjà réservé pour ce camp. Écrivez-nous pour en ajouter.',
    know: 'Avant de venir',
    hours: 'Horaires',
    arrive: (time) => `Arrivée à partir de ${time}`,
    leave: (time) => `Départ avant ${time}`,
    quiet: (from, to) => `Calme de ${from} à ${to}`,
    included: 'Ce qui est compris',
    bring: 'À apporter',
    rules: 'Les règles du camp',
    onSite: 'Sur place',
    facilities: {
      toilets: 'Toilettes',
      showers: 'Douches',
      water: 'Eau potable',
      electricity: 'Électricité',
      fire: 'Feu de camp',
      kitchen: 'Cuisine',
      lights: 'Éclairage la nuit',
      parking: 'Parking',
      prayer: 'Salle de prière',
      'first-aid': 'Premiers secours',
    },
  },
  en: {
    camps: 'The next camps',
    campsLead: 'Pick your nights and book your place.',
    none: 'No open camp is planned right now. Are you a group? Ask for your own dates.',
    seeCamps: 'See the next camps',
    ownGroup: 'Are you a group?',
    ownGroupBody:
      'A school, a company, a family: we run a camp just for you, on your dates.',
    ownGroupCta: 'Ask for our dates',
    from: (day, time) => `From ${day} at ${time}`,
    until: (day, time) => `to ${day} at ${time}`,
    nights: (n) => people(n, '1 night', 'nights'),
    left: (n) => people(n, 'One place left', 'places left'),
    full: 'Full',
    adult: (price) => `${price} per adult`,
    child: (price, under) =>
      under === null
        ? `${price} per child`
        : `${price} per child under ${under}`,
    askPrice: 'Price on request',
    choose: 'Book this camp',
    chosen: 'Chosen',
    form: (camp) => `Book: ${camp}`,
    adults: 'Adults',
    children: 'Children',
    childHint: (age) => `Under ${age}, with an adult.`,
    fewer: 'One fewer',
    more: 'One more',
    ownTent: 'We bring our own tent',
    extras: 'To add',
    each: (price) => `${price} each`,
    name: 'Your name',
    phone: 'Your phone (WhatsApp)',
    note: 'A message?',
    notePlaceholder: 'Late arrival, a question…',
    consent:
      'I agree that Gabès Adventure keeps these details to organise the camp.',
    total: (price) => `Total: ${price}`,
    totalLater: 'We give you the price when we confirm.',
    payLater: 'Nothing to pay now: we confirm with you first.',
    send: 'Book',
    sending: 'Sending…',
    done: 'You’re booked in!',
    doneLead: (n, camp) => `${people(n, '1 person', 'people')} for “${camp}”.`,
    doneNext: 'We message you on WhatsApp to confirm, with what to bring.',
    ref: 'Your reference',
    follow: 'Follow my booking',
    another: 'See the other camps',
    problems: {
      'no-camp': 'This camp is no longer open for booking.',
      'no-adult': 'At least one adult has to come.',
      'too-many': 'There aren’t enough places for everyone.',
      'missing-name': 'Tell us your name.',
      'bad-phone': 'This number doesn’t look right.',
      'too-long': 'Make your message shorter.',
      'no-consent': 'Tick the box so we can answer you.',
    },
    closed: 'Booking for this camp has just closed.',
    fullNow: 'The last places have just been taken.',
    limit: 'You have already booked for this camp. Write to us to add more.',
    know: 'Before you come',
    hours: 'Times',
    arrive: (time) => `Arrive from ${time}`,
    leave: (time) => `Leave by ${time}`,
    quiet: (from, to) => `Quiet from ${from} to ${to}`,
    included: 'What’s included',
    bring: 'What to bring',
    rules: 'The camp’s rules',
    onSite: 'On site',
    facilities: {
      toilets: 'Toilets',
      showers: 'Showers',
      water: 'Drinking water',
      electricity: 'Electricity',
      fire: 'Campfire',
      kitchen: 'Kitchen',
      lights: 'Lights at night',
      parking: 'Parking',
      prayer: 'Prayer room',
      'first-aid': 'First aid',
    },
  },
  ar: {
    camps: 'المخيّمات القادمة',
    campsLead: 'اختاروا لياليكم واحجزوا مكانكم.',
    none: 'لا يوجد مخيّم مفتوح حاليًا. أنتم مجموعة؟ اطلبوا تواريخكم الخاصة.',
    seeCamps: 'المخيّمات القادمة',
    ownGroup: 'هل أنتم مجموعة؟',
    ownGroupBody:
      'مدرسة أو شركة أو عائلة: نحضّر لكم مخيّمًا خاصًا بكم في التواريخ التي تناسبكم.',
    ownGroupCta: 'طلب تواريخنا',
    from: (day, time) => `من ${day} على الساعة ${time}`,
    until: (day, time) => `إلى ${day} على الساعة ${time}`,
    nights: (n) => counted(n, 'ليلة واحدة', 'ليلتان', 'ليالٍ', 'ليلة'),
    left: (n) =>
      counted(
        n,
        'بقي مكان واحد',
        'بقي مكانان',
        'أماكن متبقية',
        'مكانًا متبقيًا',
      ),
    full: 'اكتمل العدد',
    adult: (price) => `${price} للبالغ`,
    child: (price, under) =>
      under === null ? `${price} للطفل` : `${price} للطفل دون ${under} سنة`,
    askPrice: 'السعر عند الطلب',
    choose: 'حجز هذا المخيّم',
    chosen: 'تم اختياره',
    form: (camp) => `الحجز: ${camp}`,
    adults: 'البالغون',
    children: 'الأطفال',
    childHint: (age) => `دون ${age} سنة، مع شخص بالغ.`,
    fewer: 'أقل بواحد',
    more: 'أكثر بواحد',
    ownTent: 'نحضر خيمتنا معنا',
    extras: 'إضافات',
    each: (price) => `${price} للواحد`,
    name: 'اسمكم',
    phone: 'هاتفكم (واتساب)',
    note: 'رسالة؟',
    notePlaceholder: 'وصول متأخر، سؤال…',
    consent:
      'أوافق على أن تحتفظ Gabès Adventure بهذه المعلومات لتنظيم المخيّم.',
    total: (price) => `المجموع: ${price}`,
    totalLater: 'نعلمكم بالسعر عند التأكيد.',
    payLater: 'لا دفع الآن: نؤكد لكم الحجز أولًا.',
    send: 'احجز',
    sending: 'جارٍ الإرسال…',
    done: 'تم الحجز!',
    doneLead: (n, camp) =>
      `${counted(n, 'شخص واحد', 'شخصان', 'أشخاص', 'شخصًا')} في «${camp}».`,
    doneNext: 'نراسلكم على واتساب للتأكيد ولنخبركم بما يجب إحضاره.',
    ref: 'مرجعكم',
    follow: 'متابعة حجزي',
    another: 'المخيّمات الأخرى',
    problems: {
      'no-camp': 'لم يعد الحجز مفتوحًا لهذا المخيّم.',
      'no-adult': 'يجب أن يأتي شخص بالغ على الأقل.',
      'too-many': 'لا توجد أماكن كافية للجميع.',
      'missing-name': 'اكتبوا اسمكم.',
      'bad-phone': 'يبدو هذا الرقم غير صحيح.',
      'too-long': 'اختصروا رسالتكم.',
      'no-consent': 'ضعوا علامة في المربع لنتمكن من الرد عليكم.',
    },
    closed: 'أُغلق الحجز لهذا المخيّم للتو.',
    fullNow: 'حُجزت آخر الأماكن للتو.',
    limit: 'لديكم حجز في هذا المخيّم. راسلونا لإضافة أشخاص.',
    know: 'قبل المجيء',
    hours: 'الأوقات',
    arrive: (time) => `الوصول ابتداءً من ${time}`,
    leave: (time) => `المغادرة قبل ${time}`,
    quiet: (from, to) => `الهدوء من ${from} إلى ${to}`,
    included: 'ما تشمله الإقامة',
    bring: 'ما يجب إحضاره',
    rules: 'قواعد المخيّم',
    onSite: 'في الموقع',
    facilities: {
      toilets: 'دورات مياه',
      showers: 'أدشاش',
      water: 'ماء صالح للشرب',
      electricity: 'كهرباء',
      fire: 'نار المخيّم',
      kitchen: 'مطبخ',
      lights: 'إنارة ليلية',
      parking: 'موقف سيارات',
      prayer: 'مصلّى',
      'first-aid': 'إسعافات أولية',
    },
  },
};
