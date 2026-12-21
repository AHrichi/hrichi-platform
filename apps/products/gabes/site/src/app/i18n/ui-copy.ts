import type {
  DaySlot,
  Lang,
  RequestStatus,
  SelectionProblem,
  VisitKind,
  ZoneKind,
} from '@ah/products/gabes/domain/site';
import type { SiteErrorKind } from '../data/site-api';

/**
 * The site's own words: menus, buttons, form labels, messages. Everything
 * about the park itself (texts, activities, offers, FAQ) comes from the
 * content the owner edits; these are the frame around it.
 */
export interface UiCopy {
  readonly skip: string;
  readonly nav: {
    readonly home: string;
    readonly activities: string;
    readonly cinema: string;
    readonly groups: string;
    readonly info: string;
    readonly book: string;
    readonly check: string;
    readonly myBooking: string;
    readonly booked: string;
    readonly menu: string;
    readonly close: string;
    readonly language: string;
  };
  readonly common: {
    readonly more: string;
    readonly bookThis: string;
    readonly askQuote: string;
    readonly allActivities: string;
    readonly askUs: string;
    readonly from: (price: string) => string;
    readonly minAge: (n: number) => string;
    readonly minHeight: (n: number) => string;
    readonly duration: (min: number) => string;
    readonly whatsapp: string;
    readonly call: string;
    readonly directions: string;
    readonly included: string;
    readonly inOffer: string;
    readonly related: string;
    readonly back: string;
    readonly loading: string;
    readonly tryAgain: string;
    readonly payOnSite: string;
    readonly facts: string;
  };
  readonly home: {
    readonly scroll: string;
    readonly nextNight: string;
    readonly noNights: string;
    readonly seeProgramme: string;
  };
  readonly hours: {
    readonly week: string;
    readonly closed: string;
    readonly special: string;
    readonly prices: string;
    readonly noHours: string;
    readonly noPrices: string;
    readonly wholePark: string;
    readonly days: readonly string[];
  };
  readonly cinema: {
    readonly programme: string;
    readonly trailer: string;
    readonly trailerOf: (title: string) => string;
    readonly closeTrailer: string;
    readonly pickSeats: string;
    readonly soldOut: string;
    readonly notOpen: string;
    readonly left: (n: number) => string;
    readonly pickZone: string;
    readonly pickZoneHint: string;
    readonly screen: string;
    readonly backToMap: string;
    readonly free: (n: number) => string;
    readonly perSeat: (price: string) => string;
    readonly forTwo: string;
    readonly yourSeats: string;
    readonly none: string;
    readonly people: (n: number) => string;
    readonly total: string;
    readonly seat: (row: string, n: number) => string;
    readonly seatTaken: string;
    readonly seatChosen: string;
    readonly continue: string;
    readonly yourName: string;
    readonly yourPhone: string;
    readonly phoneHint: string;
    readonly consent: string;
    readonly getTicket: string;
    readonly booking: string;
    readonly zoneKinds: Readonly<Record<ZoneKind, string>>;
    readonly problems: Readonly<Record<SelectionProblem, string>>;
    readonly notFound: string;
    readonly legend: {
      readonly free: string;
      readonly taken: string;
      readonly chosen: string;
    };
  };
  readonly ticket: {
    readonly title: string;
    readonly code: string;
    readonly show: string;
    readonly seats: string;
    readonly saveHint: string;
    readonly share: string;
    readonly print: string;
    readonly notFound: string;
    readonly lookup: string;
    readonly lookupButton: string;
    readonly status: Readonly<Record<'booked' | 'cancelled' | 'used', string>>;
  };
  readonly book: {
    readonly who: string;
    readonly what: string;
    readonly whatHint: string;
    readonly when: string;
    readonly day: string;
    readonly slot: string;
    readonly people: string;
    readonly contact: string;
    readonly name: string;
    readonly phone: string;
    readonly note: string;
    readonly notePlaceholder: string;
    readonly consent: string;
    readonly send: string;
    readonly sending: string;
    readonly sent: string;
    readonly sentBody: (ref: string) => string;
    readonly alsoWhatsapp: string;
    readonly follow: string;
    readonly kinds: Readonly<Record<VisitKind, string>>;
    readonly slots: Readonly<Record<DaySlot, string>>;
    readonly problems: Readonly<Record<string, string>>;
    readonly fallback: string;
    readonly whatsappMessage: (summary: string) => string;
  };
  readonly check: {
    readonly title: string;
    readonly lead: string;
    readonly ref: string;
    readonly button: string;
    readonly notFound: string;
    readonly yourRequest: string;
    readonly day: string;
    readonly slot: string;
    readonly people: string;
    readonly visit: string;
    readonly status: Readonly<Record<RequestStatus, string>>;
    readonly next: Readonly<Record<RequestStatus, string>>;
    readonly write: string;
    readonly again: string;
    readonly mine: string;
  };
  readonly errors: Readonly<Record<SiteErrorKind, string>>;
  readonly footer: {
    readonly follow: string;
    readonly contact: string;
    readonly explore: string;
    readonly rights: (year: number, name: string) => string;
  };
  readonly notFound: {
    readonly title: string;
    readonly body: string;
    readonly home: string;
  };
  readonly crumbs: { readonly home: string; readonly label: string };
}

const FR: UiCopy = {
  skip: 'Aller au contenu',
  nav: {
    home: 'Accueil',
    activities: 'Activités',
    cinema: 'Cinéma',
    groups: 'Team building',
    info: 'Infos pratiques',
    book: 'Réserver',
    check: 'Suivre ma réservation',
    myBooking: 'Ma réservation',
    booked: 'Déjà réservé ? Suivez votre réservation avec sa référence.',
    menu: 'Menu',
    close: 'Fermer',
    language: 'Langue',
  },
  common: {
    more: 'Découvrir',
    bookThis: 'Réserver cette activité',
    askQuote: 'Demander un devis',
    allActivities: 'Toutes les activités',
    askUs: 'Demandez-nous',
    from: (p) => `dès ${p}`,
    minAge: (n) => `dès ${n} ans`,
    minHeight: (n) => `taille min. ${n} cm`,
    duration: (m) =>
      m >= 60 ? `${Math.round((m / 60) * 10) / 10} h` : `${m} min`,
    whatsapp: 'WhatsApp',
    call: 'Appeler',
    directions: 'Itinéraire',
    included: 'Au programme',
    inOffer: 'Les activités de cette offre',
    related: 'À découvrir aussi',
    back: 'Retour',
    loading: 'Chargement…',
    tryAgain: 'Réessayer',
    payOnSite: 'À payer à l’entrée',
    facts: 'Bon à savoir',
  },
  home: {
    scroll: 'Voir les activités',
    nextNight: 'Prochaine séance',
    noNights: 'Le programme des prochaines séances arrive bientôt.',
    seeProgramme: 'Voir le programme',
  },
  hours: {
    week: 'Horaires de la semaine',
    closed: 'Fermé',
    special: 'Jours particuliers',
    prices: 'Tarifs',
    noHours:
      'Les horaires seront publiés très bientôt. Appelez-nous ou écrivez-nous.',
    noPrices: 'Les tarifs sont donnés sur demande.',
    wholePark: 'Parc',
    days: [
      'Lundi',
      'Mardi',
      'Mercredi',
      'Jeudi',
      'Vendredi',
      'Samedi',
      'Dimanche',
    ],
  },
  cinema: {
    programme: 'Programme',
    trailer: 'Bande-annonce',
    trailerOf: (title) => `Bande-annonce : ${title}`,
    closeTrailer: 'Fermer',
    pickSeats: 'Choisir mes places',
    soldOut: 'Complet',
    notOpen: 'Réservation bientôt ouverte',
    left: (n) => `${n} places restantes`,
    pickZone: 'Choisissez votre zone',
    pickZoneHint: 'Touchez une zone pour vous y placer.',
    screen: 'Écran',
    backToMap: 'Vue d’ensemble',
    free: (n) => `${n} libres`,
    perSeat: (p) => `${p} la place`,
    forTwo: 'pour deux',
    yourSeats: 'Vos places',
    none: 'Aucune place choisie',
    people: (n) => (n > 1 ? `${n} personnes` : '1 personne'),
    total: 'Total',
    seat: (r, n) => `Rang ${r}, place ${n}`,
    seatTaken: 'prise',
    seatChosen: 'choisie',
    continue: 'Continuer',
    yourName: 'Votre nom',
    yourPhone: 'Téléphone (WhatsApp)',
    phoneHint: 'Pour vous prévenir si la séance change.',
    consent:
      'J’accepte que Gabès Adventure garde mon nom et mon numéro pour cette réservation.',
    getTicket: 'Obtenir mon billet',
    booking: 'Réservation…',
    zoneKinds: {
      beanbag: 'Pouf',
      deckchair: 'Transat',
      daybed: 'Lit pour deux',
      chair: 'Chaise',
    },
    problems: {
      empty: 'Choisissez au moins une place.',
      'too-many': 'Huit places au plus par réservation.',
      'unknown-seat': 'Cette place n’existe pas.',
      taken: 'Une de vos places vient d’être prise. Choisissez-en une autre.',
      'over-capacity':
        'Il ne reste pas assez de places pour autant de personnes.',
    },
    notFound: 'Cette séance n’est pas (ou plus) au programme.',
    legend: { free: 'Libre', taken: 'Prise', chosen: 'Votre choix' },
  },
  ticket: {
    title: 'Votre billet',
    code: 'Code',
    show: 'Montrez ce code à l’entrée.',
    seats: 'Places',
    saveHint: 'Gardez cette page : son adresse est votre billet.',
    share: 'Envoyer sur WhatsApp',
    print: 'Imprimer',
    notFound: 'Aucun billet ne porte ce code.',
    lookup: 'Retrouver un billet',
    lookupButton: 'Afficher',
    status: { booked: 'Valable', cancelled: 'Annulé', used: 'Déjà utilisé' },
  },
  book: {
    who: 'Vous venez…',
    what: 'Pour quelles activités ?',
    whatHint: 'Facultatif : choisissez-en autant que vous voulez.',
    when: 'Quand ?',
    day: 'Date',
    slot: 'Moment de la journée',
    people: 'Nombre de personnes',
    contact: 'Vos coordonnées',
    name: 'Nom',
    phone: 'Téléphone (WhatsApp)',
    note: 'Un message ?',
    notePlaceholder: 'Âge des enfants, repas, besoin particulier…',
    consent:
      'J’accepte que Gabès Adventure garde ces informations pour répondre à ma demande.',
    send: 'Envoyer ma demande',
    sending: 'Envoi…',
    sent: 'Demande envoyée !',
    sentBody: (ref) =>
      `Merci ! Notre équipe vous rappelle ou vous écrit sur WhatsApp pour confirmer. Votre référence : ${ref}.`,
    alsoWhatsapp: 'Nous écrire aussi sur WhatsApp',
    follow: 'Suivre ma demande',
    kinds: {
      family: 'En famille',
      friends: 'Entre amis',
      'team-building': 'Team building',
      birthday: 'Anniversaire',
      school: 'École / colonie',
      other: 'Autre',
    },
    slots: {
      morning: 'Matin',
      afternoon: 'Après-midi',
      evening: 'Soirée',
      any: 'Peu importe',
    },
    problems: {
      'missing-kind': 'Dites-nous avec qui vous venez.',
      'bad-day': 'Choisissez une date.',
      'past-day': 'Cette date est passée.',
      'too-far': 'Réservations jusqu’à six mois à l’avance.',
      'bad-people': 'Indiquez combien vous serez (1 à 500).',
      'missing-name': 'Votre nom, s’il vous plaît.',
      'bad-phone':
        'Un numéro tunisien à 8 chiffres, ou avec l’indicatif (+33…).',
      'too-long': 'Le message est trop long.',
      'no-consent': 'Cochez la case pour que nous puissions vous répondre.',
    },
    fallback:
      'La réservation en ligne n’est pas disponible pour le moment. Envoyez-nous votre demande sur WhatsApp :',
    whatsappMessage: (s) =>
      `Bonjour Gabès Adventure ! Je voudrais réserver : ${s}`,
  },
  check: {
    title: 'Suivre ma réservation',
    lead: 'Tapez la référence reçue après votre demande, ou le code de votre billet de cinéma.',
    ref: 'Référence ou code billet',
    button: 'Vérifier',
    notFound:
      'Aucune demande ni billet ne porte cette référence. Vérifiez les 8 caractères.',
    yourRequest: 'Votre demande',
    day: 'Jour',
    slot: 'Moment',
    people: 'Personnes',
    visit: 'Visite',
    status: {
      new: 'Reçue',
      confirmed: 'Confirmée',
      declined: 'Pas possible',
      done: 'Terminée',
    },
    next: {
      new: 'Notre équipe l’a bien reçue et vous contacte bientôt pour confirmer.',
      confirmed: 'C’est confirmé : on vous attend !',
      declined:
        'Nous ne pouvons pas vous accueillir ce jour-là. Écrivez-nous pour trouver une autre date.',
      done: 'Merci de votre visite, à bientôt !',
    },
    write: 'Nous écrire sur WhatsApp',
    again: 'Vérifier une autre référence',
    mine: 'Vos demandes depuis ce téléphone',
  },
  errors: {
    offline: 'Pas de connexion. Vérifiez votre réseau et réessayez.',
    unavailable: 'Le service est momentanément indisponible.',
    closed: 'La réservation est fermée pour cette séance.',
    taken: 'Une de vos places vient d’être prise.',
    full: 'La séance est complète.',
    limit:
      'Vous avez déjà fait plusieurs réservations aujourd’hui. Contactez-nous.',
    bad: 'Quelque chose ne va pas dans la demande. Vérifiez et réessayez.',
  },
  footer: {
    follow: 'Suivez-nous',
    contact: 'Contact',
    explore: 'Explorer',
    rights: (y, n) => `© ${y} ${n}`,
  },
  notFound: {
    title: 'Page introuvable',
    body: 'Cette page n’existe pas ou a changé d’adresse.',
    home: 'Retour à l’accueil',
  },
  crumbs: { home: 'Accueil', label: 'Fil d’Ariane' },
};

const EN: UiCopy = {
  skip: 'Skip to content',
  nav: {
    home: 'Home',
    activities: 'Activities',
    cinema: 'Cinema',
    groups: 'Team building',
    info: 'Plan your visit',
    book: 'Book',
    check: 'Track my booking',
    myBooking: 'My booking',
    booked: 'Already booked? Track it with its reference.',
    menu: 'Menu',
    close: 'Close',
    language: 'Language',
  },
  common: {
    more: 'Discover',
    bookThis: 'Book this activity',
    askQuote: 'Ask for a quote',
    allActivities: 'All activities',
    askUs: 'Ask us',
    from: (p) => `from ${p}`,
    minAge: (n) => `age ${n}+`,
    minHeight: (n) => `min. height ${n} cm`,
    duration: (m) =>
      m >= 60 ? `${Math.round((m / 60) * 10) / 10} h` : `${m} min`,
    whatsapp: 'WhatsApp',
    call: 'Call',
    directions: 'Directions',
    included: 'What’s included',
    inOffer: 'Activities in this offer',
    related: 'You may also like',
    back: 'Back',
    loading: 'Loading…',
    tryAgain: 'Try again',
    payOnSite: 'Pay at the gate',
    facts: 'Good to know',
  },
  home: {
    scroll: 'See the activities',
    nextNight: 'Next screening',
    noNights: 'The next screenings will be announced soon.',
    seeProgramme: 'See the programme',
  },
  hours: {
    week: 'Opening hours',
    closed: 'Closed',
    special: 'Special days',
    prices: 'Prices',
    noHours: 'Opening hours are coming soon. Call or message us.',
    noPrices: 'Prices on request.',
    wholePark: 'Park',
    days: [
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ],
  },
  cinema: {
    programme: 'Programme',
    trailer: 'Trailer',
    trailerOf: (title) => `Trailer: ${title}`,
    closeTrailer: 'Close',
    pickSeats: 'Pick my seats',
    soldOut: 'Sold out',
    notOpen: 'Booking opens soon',
    left: (n) => `${n} places left`,
    pickZone: 'Pick your zone',
    pickZoneHint: 'Tap a zone to step into it.',
    screen: 'Screen',
    backToMap: 'Overview',
    free: (n) => `${n} free`,
    perSeat: (p) => `${p} per seat`,
    forTwo: 'for two',
    yourSeats: 'Your seats',
    none: 'No seat picked yet',
    people: (n) => (n > 1 ? `${n} people` : '1 person'),
    total: 'Total',
    seat: (r, n) => `Row ${r}, seat ${n}`,
    seatTaken: 'taken',
    seatChosen: 'picked',
    continue: 'Continue',
    yourName: 'Your name',
    yourPhone: 'Phone (WhatsApp)',
    phoneHint: 'So we can tell you if the night changes.',
    consent:
      'I agree that Gabès Adventure keeps my name and number for this booking.',
    getTicket: 'Get my ticket',
    booking: 'Booking…',
    zoneKinds: {
      beanbag: 'Bean bag',
      deckchair: 'Deckchair',
      daybed: 'Daybed for two',
      chair: 'Chair',
    },
    problems: {
      empty: 'Pick at least one seat.',
      'too-many': 'Eight seats at most per booking.',
      'unknown-seat': 'That seat doesn’t exist.',
      taken: 'One of your seats was just taken. Pick another one.',
      'over-capacity': 'There aren’t enough places left for that many people.',
    },
    notFound: 'This screening isn’t (or is no longer) on the programme.',
    legend: { free: 'Free', taken: 'Taken', chosen: 'Your pick' },
  },
  ticket: {
    title: 'Your ticket',
    code: 'Code',
    show: 'Show this code at the gate.',
    seats: 'Seats',
    saveHint: 'Keep this page: its address is your ticket.',
    share: 'Send on WhatsApp',
    print: 'Print',
    notFound: 'No ticket has this code.',
    lookup: 'Find a ticket',
    lookupButton: 'Show',
    status: { booked: 'Valid', cancelled: 'Cancelled', used: 'Already used' },
  },
  book: {
    who: 'You’re coming…',
    what: 'Which activities?',
    whatHint: 'Optional: pick as many as you like.',
    when: 'When?',
    day: 'Date',
    slot: 'Time of day',
    people: 'How many people',
    contact: 'Your details',
    name: 'Name',
    phone: 'Phone (WhatsApp)',
    note: 'A message?',
    notePlaceholder: 'Children’s ages, meals, special needs…',
    consent:
      'I agree that Gabès Adventure keeps these details to answer my request.',
    send: 'Send my request',
    sending: 'Sending…',
    sent: 'Request sent!',
    sentBody: (ref) =>
      `Thank you! Our team will call you or write on WhatsApp to confirm. Your reference: ${ref}.`,
    alsoWhatsapp: 'Message us on WhatsApp too',
    follow: 'Track my request',
    kinds: {
      family: 'With family',
      friends: 'With friends',
      'team-building': 'Team building',
      birthday: 'Birthday',
      school: 'School / camp',
      other: 'Other',
    },
    slots: {
      morning: 'Morning',
      afternoon: 'Afternoon',
      evening: 'Evening',
      any: 'Any time',
    },
    problems: {
      'missing-kind': 'Tell us who you’re coming with.',
      'bad-day': 'Pick a date.',
      'past-day': 'That date has passed.',
      'too-far': 'Bookings up to six months ahead.',
      'bad-people': 'How many will you be (1 to 500)?',
      'missing-name': 'Your name, please.',
      'bad-phone':
        'An 8-digit Tunisian number, or one with its country code (+44…).',
      'too-long': 'The message is too long.',
      'no-consent': 'Tick the box so we can answer you.',
    },
    fallback:
      'Online booking isn’t available right now. Send us your request on WhatsApp:',
    whatsappMessage: (s) => `Hello Gabès Adventure! I would like to book: ${s}`,
  },
  check: {
    title: 'Track my booking',
    lead: 'Type the reference you got after your request, or your cinema ticket code.',
    ref: 'Reference or ticket code',
    button: 'Check',
    notFound:
      'No request or ticket has this reference. Check the 8 characters.',
    yourRequest: 'Your request',
    day: 'Day',
    slot: 'Time',
    people: 'People',
    visit: 'Visit',
    status: {
      new: 'Received',
      confirmed: 'Confirmed',
      declined: 'Not possible',
      done: 'Done',
    },
    next: {
      new: 'Our team has it and will contact you soon to confirm.',
      confirmed: 'It’s confirmed: see you there!',
      declined:
        'We can’t welcome you that day. Write to us to find another date.',
      done: 'Thank you for coming, see you soon!',
    },
    write: 'Write to us on WhatsApp',
    again: 'Check another reference',
    mine: 'Your requests from this phone',
  },
  errors: {
    offline: 'No connection. Check your network and try again.',
    unavailable: 'The service is unavailable for a moment.',
    closed: 'Booking has closed for this screening.',
    taken: 'One of your seats was just taken.',
    full: 'The screening is full.',
    limit: 'You have already booked several times today. Please contact us.',
    bad: 'Something in the request isn’t right. Check and try again.',
  },
  footer: {
    follow: 'Follow us',
    contact: 'Contact',
    explore: 'Explore',
    rights: (y, n) => `© ${y} ${n}`,
  },
  notFound: {
    title: 'Page not found',
    body: 'This page doesn’t exist or has moved.',
    home: 'Back to home',
  },
  crumbs: { home: 'Home', label: 'Breadcrumb' },
};

const AR: UiCopy = {
  skip: 'انتقل إلى المحتوى',
  nav: {
    home: 'الرئيسية',
    activities: 'الأنشطة',
    cinema: 'السينما',
    groups: 'بناء روح الفريق',
    info: 'معلومات الزيارة',
    book: 'احجز',
    check: 'تتبّع حجزي',
    myBooking: 'حجزي',
    booked: 'حجزت من قبل؟ تابع حجزك برقمه المرجعي.',
    menu: 'القائمة',
    close: 'إغلاق',
    language: 'اللغة',
  },
  common: {
    more: 'اكتشف',
    bookThis: 'احجز هذا النشاط',
    askQuote: 'اطلب عرض سعر',
    allActivities: 'كل الأنشطة',
    askUs: 'اسألونا',
    from: (p) => `ابتداءً من ${p}`,
    minAge: (n) => `من ${n} سنوات`,
    minHeight: (n) => `الطول الأدنى ${n} سم`,
    duration: (m) =>
      m >= 60 ? `${Math.round((m / 60) * 10) / 10} ساعة` : `${m} دقيقة`,
    whatsapp: 'واتساب',
    call: 'اتصل',
    directions: 'الاتجاهات',
    included: 'البرنامج',
    inOffer: 'أنشطة هذا العرض',
    related: 'اكتشف أيضًا',
    back: 'رجوع',
    loading: 'جارٍ التحميل…',
    tryAgain: 'أعد المحاولة',
    payOnSite: 'الدفع عند المدخل',
    facts: 'معلومات مفيدة',
  },
  home: {
    scroll: 'شاهد الأنشطة',
    nextNight: 'العرض القادم',
    noNights: 'سيُعلن برنامج العروض القادمة قريبًا.',
    seeProgramme: 'شاهد البرنامج',
  },
  hours: {
    week: 'أوقات العمل',
    closed: 'مغلق',
    special: 'أيام خاصة',
    prices: 'الأسعار',
    noHours: 'ستُنشر أوقات العمل قريبًا. اتصلوا بنا أو راسلونا.',
    noPrices: 'الأسعار عند الطلب.',
    wholePark: 'المنتزه',
    days: [
      'الإثنين',
      'الثلاثاء',
      'الأربعاء',
      'الخميس',
      'الجمعة',
      'السبت',
      'الأحد',
    ],
  },
  cinema: {
    programme: 'البرنامج',
    trailer: 'الإعلان',
    trailerOf: (title) => `إعلان: ${title}`,
    closeTrailer: 'إغلاق',
    pickSeats: 'اختر مقاعدي',
    soldOut: 'كامل العدد',
    notOpen: 'الحجز يُفتح قريبًا',
    left: (n) => `${n} أماكن متبقية`,
    pickZone: 'اختر منطقتك',
    pickZoneHint: 'المس منطقة لتدخلها.',
    screen: 'الشاشة',
    backToMap: 'النظرة العامة',
    free: (n) => `${n} شاغرة`,
    perSeat: (p) => `${p} للمقعد`,
    forTwo: 'لشخصين',
    yourSeats: 'مقاعدك',
    none: 'لم تختر أي مقعد بعد',
    people: (n) => (n > 1 ? `${n} أشخاص` : 'شخص واحد'),
    total: 'المجموع',
    seat: (r, n) => `الصف ${r}، المقعد ${n}`,
    seatTaken: 'محجوز',
    seatChosen: 'مختار',
    continue: 'متابعة',
    yourName: 'اسمك',
    yourPhone: 'الهاتف (واتساب)',
    phoneHint: 'لنعلمك إذا تغيّر العرض.',
    consent: 'أوافق على أن تحتفظ Gabès Adventure باسمي ورقمي لهذا الحجز.',
    getTicket: 'احصل على تذكرتي',
    booking: 'جارٍ الحجز…',
    zoneKinds: {
      beanbag: 'بوف',
      deckchair: 'كرسي استلقاء',
      daybed: 'سرير لشخصين',
      chair: 'كرسي',
    },
    problems: {
      empty: 'اختر مقعدًا واحدًا على الأقل.',
      'too-many': 'ثمانية مقاعد على الأكثر في الحجز الواحد.',
      'unknown-seat': 'هذا المقعد غير موجود.',
      taken: 'حُجز أحد مقاعدك للتو. اختر مقعدًا آخر.',
      'over-capacity': 'لم تعد هناك أماكن كافية لهذا العدد.',
    },
    notFound: 'هذا العرض غير موجود في البرنامج.',
    legend: { free: 'شاغر', taken: 'محجوز', chosen: 'اختيارك' },
  },
  ticket: {
    title: 'تذكرتك',
    code: 'الرمز',
    show: 'قدّم هذا الرمز عند المدخل.',
    seats: 'المقاعد',
    saveHint: 'احتفظ بهذه الصفحة: عنوانها هو تذكرتك.',
    share: 'أرسل عبر واتساب',
    print: 'اطبع',
    notFound: 'لا توجد تذكرة بهذا الرمز.',
    lookup: 'ابحث عن تذكرة',
    lookupButton: 'اعرض',
    status: { booked: 'صالحة', cancelled: 'ملغاة', used: 'مستعملة' },
  },
  book: {
    who: 'ستأتون…',
    what: 'أي الأنشطة؟',
    whatHint: 'اختياري: اختر ما تشاء.',
    when: 'متى؟',
    day: 'التاريخ',
    slot: 'وقت اليوم',
    people: 'عدد الأشخاص',
    contact: 'بياناتك',
    name: 'الاسم',
    phone: 'الهاتف (واتساب)',
    note: 'رسالة؟',
    notePlaceholder: 'أعمار الأطفال، الوجبات، حاجة خاصة…',
    consent: 'أوافق على أن تحتفظ Gabès Adventure بهذه المعلومات للرد على طلبي.',
    send: 'أرسل طلبي',
    sending: 'جارٍ الإرسال…',
    sent: 'تم إرسال الطلب!',
    sentBody: (ref) =>
      `شكرًا! سيتصل بك فريقنا أو يراسلك على واتساب للتأكيد. رقم طلبك: ${ref}.`,
    alsoWhatsapp: 'راسلنا أيضًا على واتساب',
    follow: 'تتبّع طلبي',
    kinds: {
      family: 'مع العائلة',
      friends: 'مع الأصدقاء',
      'team-building': 'بناء روح الفريق',
      birthday: 'عيد ميلاد',
      school: 'مدرسة / مخيم',
      other: 'أخرى',
    },
    slots: {
      morning: 'صباحًا',
      afternoon: 'بعد الظهر',
      evening: 'مساءً',
      any: 'لا يهم',
    },
    problems: {
      'missing-kind': 'أخبرنا مع من ستأتي.',
      'bad-day': 'اختر تاريخًا.',
      'past-day': 'هذا التاريخ مضى.',
      'too-far': 'الحجز حتى ستة أشهر مسبقًا.',
      'bad-people': 'كم سيكون عددكم (من 1 إلى 500)؟',
      'missing-name': 'اسمك من فضلك.',
      'bad-phone': 'رقم تونسي من 8 أرقام، أو رقم مع رمز البلد (+33…).',
      'too-long': 'الرسالة طويلة جدًا.',
      'no-consent': 'ضع علامة في المربع لنتمكن من الرد عليك.',
    },
    fallback: 'الحجز عبر الإنترنت غير متاح حاليًا. أرسل لنا طلبك على واتساب:',
    whatsappMessage: (s) => `مرحبًا Gabès Adventure! أريد الحجز: ${s}`,
  },
  check: {
    title: 'تتبّع حجزي',
    lead: 'اكتب رقم الطلب الذي وصلك بعد إرساله، أو رمز تذكرة السينما.',
    ref: 'رقم الطلب أو رمز التذكرة',
    button: 'تحقّق',
    notFound: 'لا يوجد طلب ولا تذكرة بهذا الرقم. تحقّق من الأحرف الثمانية.',
    yourRequest: 'طلبك',
    day: 'اليوم',
    slot: 'الوقت',
    people: 'الأشخاص',
    visit: 'الزيارة',
    status: {
      new: 'وصلنا',
      confirmed: 'مؤكَّد',
      declined: 'غير ممكن',
      done: 'انتهى',
    },
    next: {
      new: 'وصل طلبك إلى فريقنا وسنتصل بك قريبًا للتأكيد.',
      confirmed: 'تمّ التأكيد: نحن في انتظارك!',
      declined: 'لا يمكننا استقبالك في ذلك اليوم. راسلنا لنجد موعدًا آخر.',
      done: 'شكرًا على زيارتك، إلى اللقاء!',
    },
    write: 'راسلنا على واتساب',
    again: 'تحقّق من رقم آخر',
    mine: 'طلباتك من هذا الهاتف',
  },
  errors: {
    offline: 'لا يوجد اتصال. تحقق من الشبكة وأعد المحاولة.',
    unavailable: 'الخدمة غير متاحة مؤقتًا.',
    closed: 'أُغلق الحجز لهذا العرض.',
    taken: 'حُجز أحد مقاعدك للتو.',
    full: 'العرض كامل العدد.',
    limit: 'قمت بعدة حجوزات اليوم. تواصل معنا.',
    bad: 'هناك خطأ في الطلب. تحقق وأعد المحاولة.',
  },
  footer: {
    follow: 'تابعونا',
    contact: 'اتصل بنا',
    explore: 'استكشف',
    rights: (y, n) => `© ${y} ${n}`,
  },
  notFound: {
    title: 'الصفحة غير موجودة',
    body: 'هذه الصفحة غير موجودة أو تغيّر عنوانها.',
    home: 'العودة إلى الرئيسية',
  },
  crumbs: { home: 'الرئيسية', label: 'مسار التنقل' },
};

export const UI: Readonly<Record<Lang, UiCopy>> = { fr: FR, en: EN, ar: AR };

/** Each language's name in itself, for the switch. */
export const LANG_NAMES: Readonly<Record<Lang, string>> = {
  fr: 'Français',
  ar: 'العربية',
  en: 'English',
};

export const LANG_SHORT: Readonly<Record<Lang, string>> = {
  fr: 'FR',
  ar: 'ع',
  en: 'EN',
};

/** Arabic keeps Latin digits, as the platform's other apps do (ADR-0018). */
export const LOCALES: Readonly<Record<Lang, string>> = {
  fr: 'fr-TN',
  ar: 'ar-TN-u-nu-latn',
  en: 'en-GB',
};
