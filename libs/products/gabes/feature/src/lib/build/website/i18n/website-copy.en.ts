import type {
  OpenDayEntry,
  OpenDaySignupStatus,
  BookingStatus,
  ButtonTarget,
  CustomLayout,
  SectionAlign,
  SectionSpace,
  SectionTemplateId,
  SectionTone,
  SectionWidth,
  SiteCorners,
  SiteFont,
  CardStyle,
  ContentProblemKind,
  DaySlot,
  HeroStyle,
  ParticleLevel,
  RequestStatus,
  SectionId,
  SiteActivityKind,
  SiteTexts,
  VisitKind,
  ZoneKind,
  ZoneProblem,
} from '@ah/products/gabes/domain/site';

/** The fields a "To fix" line may name. */
export type FixField =
  | 'brandName'
  | 'logoUrl'
  | 'heroImage'
  | 'title'
  | 'body'
  | 'short'
  | 'keywords'
  | 'points'
  | 'name'
  | 'slug'
  | 'image'
  | 'minAge'
  | 'minHeightCm'
  | 'durationMin'
  | 'day'
  | 'to'
  | 'at'
  | 'endsOn'
  | 'limit'
  | 'perSignup'
  | 'priceMillimes'
  | 'wasMillimes'
  | 'banner'
  | 'q'
  | 'a'
  | 'phone'
  | 'whatsapp'
  | 'email'
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'mapsUrl'
  | 'lat'
  | 'description'
  | 'shareImage'
  | 'fixed'
  | 'windows'
  | 'heroImages'
  | 'sections';

/** The Texts tab's parts, as the home page runs top to bottom. */
export type TextGroup =
  'top' | 'activities' | 'cinema' | 'offers' | 'why' | 'hours' | 'book';

/** The words of the Website and Requests pages (ADR-0041). */
export interface WebsiteCopy {
  readonly title: string;
  readonly lead: string;
  readonly view: string;
  /** The four parts of the page, each a few tabs (ADR-0052). */
  readonly groups: Readonly<
    Record<'look' | 'words' | 'cinema' | 'practical', string>
  >;
  readonly tabs: Readonly<
    Record<
      | 'theme'
      | 'layout'
      | 'texts'
      | 'activities'
      | 'offers'
      | 'events'
      | 'faq'
      | 'contact'
      | 'cinema'
      | 'tickets'
      | 'guide',
      string
    >
  >;
  readonly status: {
    readonly never: string;
    readonly published: (version: string, when: string) => string;
    readonly draftSaved: (when: string) => string;
    readonly unsaved: string;
    readonly saved: string;
    readonly publishedNow: (version: string) => string;
    readonly rebuildNote: string;
  };
  readonly save: string;
  readonly guideButton: string;
  readonly publish: string;
  readonly saving: string;
  readonly undo: string;
  readonly problemsTitle: string;
  readonly fix: {
    readonly hint: string;
    readonly showMe: string;
    readonly more: (n: string) => string;
    readonly less: string;
    readonly showFirst: (n: string) => string;
    readonly write: string;
    readonly writeIn: (lang: string) => string;
    readonly shorten: string;
    readonly shortenIn: (lang: string) => string;
    readonly badImage: string;
    readonly photo: (n: string) => string;
    readonly dates: {
      readonly day: string;
      readonly to: string;
      readonly at: string;
      readonly endsOn: string;
    };
    readonly numbers: {
      readonly limit: string;
      readonly perSignup: string;
      readonly priceMillimes: string;
      readonly wasMillimes: string;
      readonly minAge: string;
      readonly minHeightCm: string;
      readonly durationMin: string;
    };
    readonly contact: {
      readonly phone: string;
      readonly email: string;
      readonly link: string;
      readonly lat: string;
    };
    readonly fields: Readonly<Record<FixField, string>>;
  };
  readonly problems: Readonly<Record<ContentProblemKind, string>>;
  readonly zoneProblems: Readonly<Record<ZoneProblem, string>>;
  readonly langs: {
    readonly ar: string;
    readonly fr: string;
    readonly en: string;
  };
  readonly missing: string;
  readonly written: string;
  readonly notWritten: string;
  readonly writeIn: string;
  readonly writeInAll: string;
  readonly writeInHint: string;
  readonly add: string;
  readonly remove: string;
  readonly up: string;
  readonly down: string;
  readonly image: {
    readonly choose: string;
    readonly replace: string;
    readonly remove: string;
    readonly uploading: string;
    readonly alt: string;
    readonly altHint: string;
    readonly none: string;
    readonly failed: string;
  };
  readonly theme: {
    readonly title: string;
    readonly lead: string;
    readonly mode: string;
    readonly auto: string;
    readonly autoHint: string;
    readonly fixed: string;
    readonly fixedHint: string;
    readonly now: (name: string) => string;
    readonly windows: string;
    readonly windowsLead: string;
    readonly season: string;
    readonly from: string;
    readonly to: string;
    readonly suggest: (year: string) => string;
    readonly suggestNote: string;
    readonly greeting: string;
    readonly greetingHint: string;
    readonly heroImage: string;
    readonly decor: string;
    readonly particles: string;
    readonly particleLevels: Readonly<Record<ParticleLevel, string>>;
    readonly particlesHint: string;
    readonly motifs: string;
    readonly motifsHint: string;
    readonly decorNow: (name: string) => string;
    readonly windowProblems: Readonly<
      Record<'bad-date' | 'backwards' | 'too-long', string>
    >;
  };
  readonly layout: {
    readonly title: string;
    readonly lead: string;
    readonly hero: string;
    readonly heroStyles: Readonly<Record<HeroStyle, string>>;
    readonly cards: string;
    readonly cardStyles: Readonly<Record<CardStyle, string>>;
    readonly sections: Readonly<Record<SectionId, string>>;
    readonly shown: string;
  };
  readonly builder: {
    readonly title: string;
    readonly lead: string;
    readonly look: string;
    readonly font: string;
    readonly fonts: Readonly<Record<SiteFont, string>>;
    readonly corners: string;
    readonly cornerKinds: Readonly<Record<SiteCorners, string>>;
    readonly add: string;
    readonly addHint: string;
    readonly templates: Readonly<
      Record<
        SectionTemplateId,
        { readonly name: string; readonly hint: string }
      >
    >;
    readonly page: string;
    readonly pageHint: string;
    readonly top: string;
    readonly yours: string;
    readonly hidden: string;
    readonly edit: string;
    readonly drop: (position: number) => string;
    readonly drag: string;
    readonly moved: (name: string, position: number) => string;
    readonly added: (name: string) => string;
    readonly full: string;
    readonly preview: string;
    readonly previewHint: string;
    readonly nothing: string;
    readonly editing: (name: string) => string;
    readonly close: string;
    readonly tone: string;
    readonly tones: Readonly<Record<SectionTone, string>>;
    readonly width: string;
    readonly widths: Readonly<Record<SectionWidth, string>>;
    readonly space: string;
    readonly spaces: Readonly<Record<SectionSpace, string>>;
    readonly align: string;
    readonly aligns: Readonly<Record<SectionAlign, string>>;
    readonly layout: string;
    readonly layouts: Readonly<Record<CustomLayout, string>>;
    readonly heading: string;
    readonly quoteBy: string;
    readonly body: string;
    readonly bodyHint: string;
    readonly quote: string;
    readonly photo: string;
    readonly cards: string;
    readonly card: (n: number) => string;
    readonly addCard: string;
    readonly removeCard: string;
    readonly cardTitle: string;
    readonly cardBody: string;
    readonly cardPhoto: string;
    readonly withButton: string;
    readonly buttonLabel: string;
    readonly target: string;
    readonly targets: Readonly<Record<ButtonTarget, string>>;
    readonly url: string;
    readonly urlBad: string;
    readonly noNumber: string;
    readonly duplicate: string;
    readonly remove: string;
    readonly copyOf: (name: string) => string;
  };
  readonly brand: {
    readonly title: string;
    readonly name: string;
    readonly logo: string;
    readonly ownLogo: string;
    readonly builtInLogo: string;
    readonly heroImage: string;
    readonly gallery: string;
    readonly galleryLead: string;
  };
  readonly texts: {
    readonly title: string;
    readonly lead: string;
    readonly names: Readonly<Record<keyof SiteTexts, string>>;
    readonly bannerHint: string;
    readonly groups: Readonly<Record<TextGroup, string>>;
    readonly toFinish: (n: string) => string;
    readonly allWritten: string;
  };
  readonly activities: {
    readonly readyTitle: string;
    readonly readyHint: string;
    readonly readyAdded: (name: string) => string;
    readonly title: string;
    readonly lead: string;
    readonly slug: string;
    readonly slugHint: string;
    readonly newSlug: string;
    readonly kind: string;
    readonly kinds: Readonly<Record<SiteActivityKind, string>>;
    readonly link: string;
    readonly linkHint: string;
    readonly noLink: string;
    readonly name: string;
    readonly short: string;
    readonly body: string;
    readonly bodyHint: string;
    readonly minAge: string;
    readonly minHeight: string;
    readonly duration: string;
    readonly keywords: string;
    readonly keywordsHint: string;
    readonly visible: string;
    readonly featured: string;
    readonly hidden: string;
  };
  readonly offers: {
    readonly title: string;
    readonly lead: string;
    readonly points: string;
    readonly pointsHint: string;
    readonly activities: string;
    readonly activitiesHint: string;
  };
  readonly why: {
    readonly title: string;
    readonly itemTitle: string;
    readonly itemBody: string;
  };
  readonly faq: {
    readonly title: string;
    readonly q: string;
    readonly a: string;
  };
  readonly contact: {
    readonly title: string;
    readonly phone: string;
    readonly whatsapp: string;
    readonly whatsappHint: string;
    readonly email: string;
    readonly instagram: string;
    readonly facebook: string;
    readonly tiktok: string;
    readonly address: string;
    readonly maps: string;
    readonly mapsHint: string;
    readonly lat: string;
    readonly lng: string;
  };
  readonly seo: {
    readonly title: string;
    readonly lead: string;
    readonly pageTitle: string;
    readonly description: string;
    readonly descriptionHint: string;
    readonly keywords: string;
    readonly keywordsHint: string;
    readonly shareImage: string;
    readonly preview: string;
  };
  readonly cinema: {
    readonly title: string;
    readonly lead: string;
    readonly zone: string;
    readonly id: string;
    readonly name: string;
    readonly blurb: string;
    readonly kind: string;
    readonly kinds: Readonly<Record<ZoneKind, string>>;
    readonly price: string;
    readonly priceHint: string;
    readonly rows: string;
    readonly layout: string;
    readonly blockCount: string;
    readonly blockCountHint: string;
    /** Block `b` of `n`: "Left block" when there are two. */
    readonly blockSeats: (b: number, n: number) => string;
    readonly aisle: string;
    readonly aisleUnit: string;
    readonly aisleHint: string;
    readonly layoutSum: (rows: string, blocks: string, seats: string) => string;
    readonly facing: string;
    readonly seatsPer: string;
    readonly color: string;
    readonly capacity: (seats: string, people: string) => string;
  };
  readonly nights: {
    readonly isOn: string;
    readonly isOff: string;
    readonly defaultTicket: string;
    readonly ownTicket: string;
    readonly designTicket: string;
    readonly title: string;
    readonly lead: string;
    readonly plan: string;
    readonly none: string;
    readonly published: string;
    readonly publishedHint: string;
    readonly noLicence: string;
    readonly cancelled: string;
    readonly booked: (people: string, capacity: string) => string;
    readonly poster: string;
    readonly synopsis: string;
    readonly saveNight: string;
    readonly savedNight: string;
    readonly nowOnSite: (title: string) => string;
    readonly offSite: (title: string) => string;
    readonly onSiteCount: (on: string, all: string) => string;
    readonly trailer: string;
    readonly trailerHint: string;
    readonly youtube: string;
    readonly youtubeBad: string;
    readonly upload: string;
    readonly uploading: string;
    readonly tooBig: string;
    readonly notMp4: string;
    readonly removeTrailer: string;
    readonly hasVideo: string;
    readonly storage: (used: string, limit: string, percent: string) => string;
    readonly storageHigh: string;
    readonly payWithin: string;
    readonly payWithinHint: string;
    readonly payNone: string;
    readonly payHours: (hours: number) => string;
  };
  readonly chairs: {
    readonly open: string;
    readonly title: string;
    readonly lead: string;
    readonly free: (free: string, total: string) => string;
    /** The film's own limit, when it is lower than the free chairs. */
    readonly limit: (n: string) => string;
    readonly allFree: string;
    readonly clear: string;
    readonly row: (letter: string) => string;
    readonly print: (n: string) => string;
    readonly holding: string;
    readonly skipped: (seats: string) => string;
    readonly ready: (n: string) => string;
    readonly printOn: string;
    readonly printOnModes: { readonly tickets: string; readonly sheet: string };
    readonly pageSize: (w: string, h: string) => string;
    readonly printSheet: string;
    readonly reprint: (n: string) => string;
    readonly back: string;
    readonly legendFree: string;
    readonly legendTaken: string;
    readonly legendChosen: string;
    readonly chair: string;
    readonly admits: (n: string) => string;
    readonly scan: string;
    readonly printed: string;
    readonly noPlan: string;
  };
  readonly requests: {
    readonly unknownFilm: string;
    readonly pastFilms: (count: string) => string;
    readonly title: string;
    readonly lead: string;
    readonly tabRequests: string;
    readonly tabBookings: string;
    /** The cinema tickets' filters: by state, and by a name, phone or code. */
    readonly tickets: {
      readonly show: string;
      readonly states: Readonly<
        Record<
          'to-pay' | 'paid' | 'booked' | 'used' | 'cancelled' | 'expired',
          string
        >
      >;
      readonly search: string;
      readonly searchHint: string;
      readonly none: string;
      readonly showing: (shown: string, all: string) => string;
      readonly reset: string;
    };
    readonly filterAll: string;
    readonly none: string;
    readonly people: (n: string) => string;
    readonly kinds: Readonly<Record<VisitKind, string>>;
    readonly slots: Readonly<Record<DaySlot, string>>;
    readonly statuses: Readonly<Record<RequestStatus, string>>;
    readonly bookingStatuses: Readonly<Record<BookingStatus, string>>;
    readonly note: string;
    readonly staffNote: string;
    readonly whatsapp: string;
    readonly call: string;
    readonly confirm: string;
    readonly decline: string;
    readonly undo: string;
    readonly more: string;
    readonly mark: (status: string) => string;
    readonly staffNoteHint: string;
    readonly confirmedNow: (name: string) => string;
    readonly declinedNow: (name: string) => string;
    readonly replyConfirm: (name: string, day: string) => string;
    readonly replyAsk: (name: string) => string;
    readonly received: (when: string) => string;
    readonly seats: string;
    readonly code: string;
    readonly night: string;
    readonly cancel: string;
    readonly restore: string;
    readonly markUsed: string;
    readonly saveNote: string;
    readonly refresh: string;
    readonly lang: string;
    readonly tabOpenDay: string;
    readonly openDayCount: (people: string, limit: string) => string;
    readonly signupStatuses: Readonly<Record<OpenDaySignupStatus, string>>;
    readonly markCame: string;
    readonly cancelSignup: string;
    readonly noSignups: string;
    readonly replyOpenDay: (name: string, day: string, ref: string) => string;
    readonly payBy: (when: string) => string;
    readonly paid: string;
    readonly markPaid: string;
    readonly unmarkPaid: string;
    readonly remindPay: string;
    readonly replyPay: (name: string, code: string, when: string) => string;
  };
  readonly events: {
    readonly lead: string;
    readonly openDay: string;
    readonly enabled: string;
    readonly enabledHint: string;
    readonly day: string;
    readonly from: string;
    readonly to: string;
    readonly title: string;
    readonly body: string;
    readonly entry: string;
    readonly entries: Readonly<Record<OpenDayEntry, string>>;
    readonly specialPrice: string;
    readonly limit: string;
    readonly perSignup: string;
    readonly limitHint: string;
    readonly banner: string;
    readonly seeSignups: string;
    readonly soon: string;
    readonly soonLead: string;
    readonly untitled: string;
    readonly at: string;
    readonly visible: string;
    readonly add: string;
    readonly deal: string;
    readonly dealHint: string;
    readonly price: string;
    readonly was: string;
    readonly endsOn: string;
    readonly priceNote: string;
    readonly priceNoteHint: string;
  };
  readonly errors: {
    readonly offline: string;
    readonly auth: string;
    readonly rejected: string;
    readonly server: string;
  };
}

export const WEBSITE_EN: WebsiteCopy = {
  title: 'Public website',
  lead: 'What visitors see on the park’s website: texts, photos, the order of the home page, the season’s look, the activities and offers, the movie nights. Save a draft as you go; Publish puts it online.',
  view: 'Open the website',
  guideButton: 'How to use this page',
  groups: {
    look: 'Look',
    words: 'Content',
    cinema: 'Cinema',
    practical: 'Practical',
  },
  tabs: {
    theme: 'Seasons',
    layout: 'Layout and photos',
    texts: 'Texts',
    activities: 'Activities',
    offers: 'Offers',
    events: 'Open day and coming soon',
    faq: 'Questions',
    contact: 'Contact and search',
    cinema: 'Seats and films',
    guide: 'Guide',
    tickets: 'Tickets',
  },
  status: {
    never: 'Nothing published yet: the website shows its built-in texts.',
    published: (v, when) => `Version ${v} online since ${when}.`,
    draftSaved: (when) => `Draft saved ${when}.`,
    unsaved: 'Changes not saved yet.',
    saved: 'Draft saved.',
    publishedNow: (v) => `Published: version ${v}.`,
    rebuildNote:
      'Visitors see it at once; search engines read it after the next site build.',
  },
  save: 'Save draft',
  publish: 'Publish',
  saving: 'Saving…',
  undo: 'Undo changes',
  problemsTitle: 'To fix before publishing',
  fix: {
    hint: 'A tap on a line takes you to the box: it glows and says what to add.',
    showMe: 'Show me',
    more: (n) => `Show all ${n}`,
    less: 'Show fewer',
    showFirst: (n) => `What to fix (${n})`,
    write: 'Write it.',
    writeIn: (l) => `Write it in ${l}.`,
    shorten: 'Too long: shorten it.',
    shortenIn: (l) => `Too long in ${l}: shorten it.`,
    badImage: 'This picture didn’t upload well: choose it again.',
    photo: (n) => `Photo ${n}`,
    dates: {
      day: 'Pick the date.',
      to: 'Write the start and end times; the end must come after the start.',
      at: 'Pick the day and the time it counts down to.',
      endsOn: 'Pick a real last day, or leave it empty.',
    },
    numbers: {
      limit: 'Write how many places: a whole number, at least 1.',
      perSignup: 'Write how many people one sign-up may bring: at least 1.',
      priceMillimes: 'Write a price, like 15 or 12.500.',
      wasMillimes: 'Write the price before, higher than the new one.',
      minAge: 'Write an age in years, or leave it empty.',
      minHeightCm: 'Write a height in centimetres, or leave it empty.',
      durationMin: 'Write a duration in minutes, or leave it empty.',
    },
    contact: {
      phone: 'Write a phone number, like +216 20 000 000.',
      email: 'Write an e-mail address, like contact@example.com.',
      link: 'A link must start with https://.',
      lat: 'Latitude between −90 and 90, longitude between −180 and 180.',
    },
    fields: {
      brandName: 'Park name',
      logoUrl: 'Logo',
      heroImage: 'Big photo',
      title: 'Title',
      body: 'Text',
      short: 'Short text',
      keywords: 'Search words',
      points: 'What’s included',
      name: 'Name',
      slug: 'Address',
      image: 'Picture',
      minAge: 'Minimum age',
      minHeightCm: 'Minimum height',
      durationMin: 'Duration',
      day: 'Date',
      to: 'Times',
      at: 'Date and time',
      endsOn: 'Last day',
      limit: 'Places',
      perSignup: 'Places per sign-up',
      priceMillimes: 'Price',
      wasMillimes: 'Price before',
      banner: 'Banner',
      q: 'Question',
      a: 'Answer',
      phone: 'Phone',
      whatsapp: 'WhatsApp',
      email: 'Email',
      instagram: 'Instagram',
      facebook: 'Facebook',
      tiktok: 'TikTok',
      mapsUrl: 'Map link',
      lat: 'Place on the map',
      description: 'Description',
      shareImage: 'Picture when shared',
      fixed: 'Season',
      windows: 'Season dates',
      heroImages: 'Season photo',
      sections: 'Home page parts',
    },
  },
  problems: {
    'missing-text': 'A text is missing in one language',
    'too-long': 'A text is too long',
    'bad-slug': 'An address word is not valid (a–z, 0–9, dashes)',
    'duplicate-slug': 'Two pages have the same address',
    'bad-image': 'A photo address is not valid',
    'bad-number': 'A number is not valid',
    'too-many': 'Too many items in a list',
    'bad-season': 'A season’s dates are not valid',
    'bad-contact': 'A contact detail is not valid',
    'bad-cinema': 'The seating plan has a problem',
    'bad-link': 'A button’s link must start with https://',
    'bad-date': 'A date or time is not valid',
    'bad-ticket': 'The ticket design has a problem (see the Tickets tab)',
  },
  zoneProblems: {
    'missing-name': 'Every zone needs a name in the three languages.',
    'bad-id': 'A zone’s code: lower case letters, digits, dashes.',
    'bad-size':
      'Rows 1–12, seats per row 1–24, people per seat 1–4, at most 6 zones.',
    'bad-price': 'A price is not valid.',
    'duplicate-id': 'Two zones have the same code.',
  },
  langs: { ar: 'العربية', fr: 'Français', en: 'English' },
  missing: 'missing',
  written: 'written',
  notWritten: 'not written',
  writeIn: 'Write in',
  writeInAll: 'All three',
  writeInHint:
    'Each text shows one box, in this language. The others are the chips under its name: ✓ written, ! missing; a tap opens one.',
  add: 'Add',
  remove: 'Remove',
  up: 'Move up',
  down: 'Move down',
  image: {
    choose: 'Choose a photo',
    replace: 'Replace',
    remove: 'Remove the photo',
    uploading: 'Sending the photo…',
    alt: 'What the photo shows',
    altHint: 'Read aloud to blind visitors and by search engines.',
    none: 'No photo: the drawing shows instead.',
    failed: 'The photo could not be sent.',
  },
  theme: {
    title: 'Seasons and themes',
    lead: 'The website takes the season’s colours, decoration and greeting: New Year, Ramadan, Eid, the Mawlid, summer…',
    mode: 'How the theme is chosen',
    auto: 'By the calendar',
    autoHint: 'The season whose dates hold today; the usual look otherwise.',
    fixed: 'Always one theme',
    fixedHint: 'The one picked below, whatever the date.',
    now: (name) => `Showing now: ${name}`,
    windows: 'Dates',
    windowsLead:
      'When each season shows. A shorter one wins when two overlap (Eid inside summer).',
    season: 'Season',
    from: 'From',
    to: 'To',
    suggest: (year) => `Suggest the dates for ${year}`,
    suggestNote:
      'Hijri dates are estimates: check them against the official announcement and adjust a day if needed.',
    greeting: 'Greeting',
    greetingHint: 'Empty: the built-in greeting.',
    heroImage: 'Its own top photo',
    decor: 'Decoration',
    particles: 'Floating over the page',
    particleLevels: { off: 'None', light: 'A little', lively: 'More' },
    particlesHint:
      'Snow at Christmas, gold sparkles at New Year, stars in Ramadan, jasmine in summer. Never on booking, seats or tickets, and never for visitors who asked their phone for less motion.',
    motifs: 'Season drawings',
    motifsHint:
      'A small drawing by the greeting, over the home page titles and along the footer.',
    decorNow: (name) => `${name}: its drawings`,
    windowProblems: {
      'bad-date': 'A date is missing.',
      backwards: 'Ends before it starts.',
      'too-long': 'Longer than 100 days.',
    },
  },
  builder: {
    title: 'Page builder',
    lead: 'Put the home page together: drag the sections into the order you want, add your own from the ready-made ones, and choose how each looks. Visitors see it when you publish.',
    look: 'The whole site',
    font: 'Headings',
    fonts: { sans: 'Clean', rounded: 'Rounded', serif: 'Classic' },
    corners: 'Corners',
    cornerKinds: { sharp: 'Square', soft: 'Soft', round: 'Round' },
    add: 'Add a section',
    addHint:
      'Drag one onto the page, or tap it to add it after the section you are editing.',
    templates: {
      announcement: {
        name: 'Announcement',
        hint: 'One line in the season’s colour, with a button',
      },
      story: { name: 'Text and photo', hint: 'Your story beside a picture' },
      highlights: { name: 'Highlights', hint: 'Up to six cards side by side' },
      quote: { name: 'Quote', hint: 'What a visitor said' },
      call: {
        name: 'Call to action',
        hint: 'A dark band with a WhatsApp button',
      },
      text: { name: 'Text', hint: 'A title and paragraphs' },
    },
    page: 'Your home page',
    pageHint:
      'The handle moves a section: drag it, or focus it and use the arrow keys.',
    top: 'Always at the top',
    yours: 'Yours',
    hidden: 'Hidden',
    edit: 'Edit',
    drop: (position) => `Drop to add it as section ${position}`,
    drag: 'Drag to move, or use the arrow keys',
    moved: (name, position) => `${name}: now section ${position}`,
    added: (name) => `${name} added. Change its words below.`,
    full: 'The page has as many sections of your own as it can take.',
    preview: 'Preview',
    previewHint:
      'A sketch of the page with your choices. Tap a section to edit it.',
    nothing: 'Pick a section on the page to change how it looks.',
    editing: (name) => `Editing: ${name}`,
    close: 'Done',
    tone: 'Background',
    tones: {
      auto: 'Its own',
      sand: 'Sand',
      paper: 'White',
      soft: 'Tinted',
      accent: 'Season colour',
      dark: 'Night',
    },
    width: 'Width',
    widths: { narrow: 'Narrow', normal: 'Normal', wide: 'Wide' },
    space: 'Room around it',
    spaces: { compact: 'Tight', normal: 'Normal', roomy: 'Airy' },
    align: 'Text',
    aligns: { start: 'Aligned', center: 'Centred' },
    layout: 'Layout',
    layouts: {
      text: 'Text',
      'photo-start': 'Photo first',
      'photo-end': 'Photo after',
      banner: 'Banner',
      cards: 'Cards',
      quote: 'Quote',
    },
    heading: 'Title',
    quoteBy: 'Who said it',
    body: 'Text',
    bodyHint: 'A blank line starts a new paragraph.',
    quote: 'The words',
    photo: 'Photo',
    cards: 'Cards',
    card: (n) => `Card ${n}`,
    addCard: 'Add a card',
    removeCard: 'Remove this card',
    cardTitle: 'Card title',
    cardBody: 'Card text',
    cardPhoto: 'Card photo',
    withButton: 'A button',
    buttonLabel: 'Button words',
    target: 'Goes to',
    targets: {
      book: 'Booking page',
      cinema: 'Movie nights',
      activities: 'Activities',
      check: 'Check a booking',
      whatsapp: 'WhatsApp',
      phone: 'Phone call',
      url: 'A web address',
    },
    url: 'Web address (https://…)',
    urlBad: 'It must start with https://',
    noNumber:
      'The site shows this button once the number is filled in (Contact and search tab).',
    duplicate: 'Duplicate',
    remove: 'Remove from the page',
    copyOf: (name) => `${name} (copy)`,
  },
  layout: {
    title: 'Home page layout',
    lead: 'Which parts show, in which order, and how.',
    hero: 'Top of the page',
    heroStyles: {
      cinematic: 'Full screen',
      split: 'Text and photo',
      centered: 'Centred',
    },
    cards: 'Activity cards',
    cardStyles: { grid: 'Grid', rail: 'One row that scrolls' },
    sections: {
      hero: 'Top (title and photo)',
      openday: 'Open day (shows only when it is on)',
      activities: 'Activities',
      cinema: 'Movie nights',
      offers: 'Groups and offers',
      why: 'Why us',
      gallery: 'Photos',
      hours: 'Hours',
      faq: 'Questions',
      location: 'How to find us',
      soon: 'Coming soon (countdowns)',
    },
    shown: 'Shown',
  },
  brand: {
    title: 'Name and photos',
    name: 'Park name',
    logo: 'Logo',
    ownLogo:
      'Your logo, on the site and the tickets. Remove it to go back to the park’s own.',
    builtInLogo:
      'The park’s own logo, built into the site and the tickets. Upload another to replace it.',
    heroImage: 'Top photo',
    gallery: 'Photos',
    galleryLead: 'Real photos of the park, as many as you like (at most 40).',
  },
  texts: {
    title: 'Texts',
    lead: 'The words on the home page, in the three languages.',
    names: {
      tagline: 'Tagline',
      heroTitle: 'Big title',
      heroSubtitle: 'Line under the title',
      heroCta: 'Main button',
      activitiesTitle: 'Activities: title',
      activitiesIntro: 'Activities: introduction',
      cinemaTitle: 'Cinema: title',
      cinemaIntro: 'Cinema: introduction',
      offersTitle: 'Groups: title',
      offersIntro: 'Groups: introduction',
      whyTitle: 'Why us: title',
      galleryTitle: 'Photos: title',
      hoursTitle: 'Hours: title',
      hoursNote: 'Hours: note',
      faqTitle: 'Questions: title',
      locationTitle: 'How to find us: title',
      bookTitle: 'Booking: title',
      bookIntro: 'Booking: introduction',
      banner: 'Banner at the very top',
    },
    bannerHint: 'Empty: no banner. For news: “Closed on Friday for the wind”.',
    groups: {
      top: 'Top of the page',
      activities: 'Activities',
      cinema: 'Movie nights',
      offers: 'Groups',
      why: 'Why us and photos',
      hours: 'Hours and questions',
      book: 'Finding us and booking',
    },
    toFinish: (n) => `${n} to finish`,
    allWritten: 'All written',
  },
  activities: {
    readyTitle: 'Ready to add',
    readyHint:
      'Not on your site yet, with texts already written in three languages. Tap one, look it over, then publish.',
    readyAdded: (name: string) =>
      `“${name}” is added at the end of the list. Publish to show it.`,
    title: 'Activities',
    lead: 'Each has its own page that search engines find. Prices come from the park’s price list when the activity is linked.',
    slug: 'Address',
    slugHint: 'In the link: /fr/activites/<address>. Lower case, no spaces.',
    newSlug: 'New activity’s address',
    kind: 'Drawing',
    kinds: {
      ropes: 'Ropes course',
      zipline: 'Zipline',
      climbing: 'Climbing',
      archery: 'Archery',
      paintball: 'Paintball',
      'mini-golf': 'Mini golf',
      cinema: 'Cinema',
      camping: 'Camping',
      other: 'Other',
    },
    link: 'Linked to the park’s activity',
    linkHint: 'For its prices.',
    noLink: 'Not linked',
    name: 'Name',
    short: 'One line',
    body: 'Description',
    bodyHint: 'An empty line starts a new paragraph.',
    minAge: 'Minimum age',
    minHeight: 'Minimum height (cm)',
    duration: 'Duration (minutes)',
    keywords: 'Search words',
    keywordsHint:
      'What people type to find it, with commas: zipline Gabès, tyrolienne Tunisie…',
    visible: 'On the website',
    featured: 'Put first',
    hidden: 'hidden',
  },
  offers: {
    title: 'Groups and offers',
    lead: 'Team building, birthdays, schools… each has its own page.',
    points: 'What’s included',
    pointsHint: 'One per line.',
    activities: 'Activities in this offer',
    activitiesHint:
      'Tap the ones it includes. They show on its page and are already picked when a group asks for a quote. None picked: the page shows the park’s activities.',
  },
  why: { title: 'Why us', itemTitle: 'Title', itemBody: 'Text' },
  faq: { title: 'Questions', q: 'Question', a: 'Answer' },
  contact: {
    title: 'Contact',
    phone: 'Phone',
    whatsapp: 'WhatsApp number',
    whatsappHint: 'With the country: +216…',
    email: 'Email',
    instagram: 'Instagram link',
    facebook: 'Facebook link',
    tiktok: 'TikTok link',
    address: 'Address',
    maps: 'Google Maps link',
    mapsHint: 'The gate on Google Maps, Share, Copy link.',
    lat: 'Latitude',
    lng: 'Longitude',
  },
  seo: {
    title: 'Search engines',
    lead: 'What Google shows for the home page. Each activity and offer has its own from its texts and search words.',
    pageTitle: 'Title in the results',
    description: 'Description in the results',
    descriptionHint: 'About 150 characters.',
    keywords: 'Search words for the whole site',
    keywordsHint: 'parc aventure Gabès, team building Tunisie, accrobranche…',
    shareImage: 'Picture when the link is shared',
    preview: 'Preview',
  },
  cinema: {
    title: 'Cinema seating plan',
    lead: 'The zones visitors pick from, front to back. A night can have its own plan later.',
    zone: 'Zone',
    id: 'Code',
    name: 'Name',
    blurb: 'What it is like',
    kind: 'Seats',
    kinds: {
      beanbag: 'Bean bags',
      deckchair: 'Deckchairs',
      daybed: 'Daybeds',
      chair: 'Chairs',
    },
    price: 'Price per seat (DT)',
    priceHint: 'Empty: paid at the gate.',
    rows: 'Rows',
    layout: 'How the seats stand',
    blockCount: 'Blocks in each row',
    blockCountHint: 'Two blocks: an aisle down the middle.',
    blockSeats: (b, n) =>
      n === 1
        ? 'Seats per row'
        : n === 2
          ? b === 1
            ? 'Left block: seats per row'
            : 'Right block: seats per row'
          : `Block ${b}: seats per row`,
    aisle: 'Aisle width between blocks',
    aisleUnit: 'seats',
    aisleHint: 'Drawn this wide on the plan visitors see.',
    layoutSum: (rows, blocks, seats) =>
      `${rows} rows × (${blocks}) = ${seats} seats`,
    facing:
      'Seen from the back, facing the screen. Seats are numbered left to right across the row.',
    seatsPer: 'People per seat',
    color: 'Colour',
    capacity: (seats, people) => `${seats} seats, ${people} people`,
  },
  nights: {
    isOn: 'On the website',
    isOff: 'Not on the website',
    defaultTicket: 'Prints the default ticket',
    ownTicket: 'Prints its own ticket',
    designTicket: 'Design its ticket',
    title: 'Movie nights on the website',
    lead: 'Tap a night to change its poster, story and trailer.',
    plan: 'Plan a movie night',
    none: 'No movie night coming. Add one on the Movie nights page.',
    published: 'On the website, booking open',
    publishedHint: 'Booking needs the screening licence.',
    noLicence: 'No licence yet: booking stays closed.',
    cancelled: 'Cancelled',
    booked: (p, c) => `${p} of ${c} places booked`,
    poster: 'Poster',
    synopsis: 'Story',
    saveNight: 'Save this night',
    savedNight: 'Night saved.',
    nowOnSite: (t) => `“${t}” is on the website now.`,
    offSite: (t) => `“${t}” is off the website.`,
    onSiteCount: (on, all) => `${on} of ${all} coming nights on the website.`,
    trailer: 'Trailer',
    trailerHint:
      'A YouTube link, which loads only when a visitor taps play, or an MP4 you upload, up to 50 MB.',
    youtube: 'YouTube link',
    youtubeBad: 'This isn’t a YouTube video link.',
    upload: 'Upload an MP4',
    uploading: 'Uploading the video…',
    tooBig:
      'Larger than 50 MB: shorten it, or put it on YouTube and paste the link.',
    notMp4: 'Only MP4 videos play on every phone.',
    removeTrailer: 'Remove the trailer',
    hasVideo: 'Uploaded video',
    storage: (used, limit, percent) =>
      `File storage: ${used} of the free ${limit} used (${percent}%).`,
    storageHigh:
      'Storage is nearly full: remove an old trailer or use a YouTube link.',
    payWithin: 'Time to pay',
    payWithinHint:
      'Website bookings must be paid (at the desk or by transfer) within this time, or their chairs go back on sale. Never later than the start of the film.',
    payNone: 'No limit: paid at the gate',
    payHours: (h) => `${h} h`,
  },
  chairs: {
    open: 'Print chair tickets',
    title: 'Chair tickets',
    lead: 'Pick the chairs to print. Each ticket has its own QR code, and printing holds the chair, so the website can’t sell it again.',
    free: (free, total) => `${free} of ${total} chairs free`,
    limit: (n) =>
      `This night lets in ${n} more people: the limit set on the film, lower than the free chairs.`,
    allFree: 'All free chairs',
    clear: 'None',
    row: (letter) => `Row ${letter}`,
    print: (n) => `Print ${n} tickets`,
    holding: 'Holding the chairs…',
    skipped: (seats) => `Already taken, not printed: ${seats}`,
    ready: (n) =>
      `${n} tickets ready, chairs held. Print the sheet, then cut along the dashes.`,
    printOn: 'Print on',
    printOnModes: {
      tickets: 'Ticket-size paper, one a page',
      sheet: 'A4 sheets, to cut',
    },
    pageSize: (w, h) => `Each page: ${w} × ${h} mm, the ticket’s size`,
    printSheet: 'Print the sheet',
    reprint: (n) => `Sheet of the ${n} printed tickets`,
    back: 'Back to the tickets',
    legendFree: 'Free',
    legendTaken: 'Taken',
    legendChosen: 'To print',
    chair: 'Chair',
    admits: (n) => (n === '1' ? 'Admits 1' : `Admits ${n}`),
    scan: 'Show at the entrance',
    printed: 'Printed at the park',
    noPlan:
      'This night has no chairs in its plan yet: draw them on the Website page, Cinema tab.',
  },
  events: {
    lead: 'A day the park opens to everyone, and the new things coming, each with a countdown on the website.',
    openDay: 'Open day',
    enabled: 'The open day is on',
    enabledHint:
      'On: the website shows it with a countdown and visitors sign up. Off: nothing shows and sign-ups are refused.',
    day: 'Day',
    from: 'From',
    to: 'Until',
    title: 'Title',
    body: 'What it is',
    entry: 'Entry',
    entries: { free: 'Free', special: 'Special price' },
    specialPrice: 'Price per person (DT)',
    limit: 'Places, everyone together',
    perSignup: 'People per sign-up, at most',
    limitHint:
      'Once the places are taken, the website says it is full. A phone signs up once.',
    banner: 'A line with the countdown at the top of every page',
    seeSignups: 'See the sign-ups',
    soon: 'Coming soon',
    soonLead:
      'A new ride, a season opening, an event: each gets a card with a countdown on the home page, until a day after.',
    untitled: 'New countdown',
    at: 'When (Tunis time)',
    visible: 'On the website',
    add: 'Add a countdown',
    deal: 'Price and end (bundle)',
    dealHint:
      'Optional. With the activities above, a price makes this offer a bundle; a price before shows the saving. After its last day the offer leaves the website.',
    price: 'Price (DT)',
    was: 'Price before (DT)',
    endsOn: 'Last day',
    priceNote: 'Price is for',
    priceNoteHint: 'per person, for 4, per group…',
  },
  requests: {
    unknownFilm: 'A film that is no longer listed',
    pastFilms: (count) => `Past films (${count})`,
    title: 'Requests and tickets',
    lead: 'What visitors asked for on the website, and the cinema seats they booked. Answer on WhatsApp, then mark it.',
    tabRequests: 'Requests',
    tabBookings: 'Cinema tickets',
    tickets: {
      show: 'Show tickets',
      states: {
        'to-pay': 'To pay',
        paid: 'Paid',
        booked: 'Pay at the park',
        used: 'Used',
        cancelled: 'Cancelled',
        expired: 'Expired',
      },
      search: 'Find a ticket',
      searchHint: 'Name, phone or code',
      none: 'No ticket matches these filters.',
      showing: (shown, all) => `${shown} of ${all} tickets`,
      reset: 'Show all',
    },
    filterAll: 'All',
    none: 'Nothing here.',
    people: (n) => (n === '1' ? '1 person' : `${n} people`),
    kinds: {
      family: 'Family',
      friends: 'Friends',
      'team-building': 'Team building',
      birthday: 'Birthday',
      school: 'School or camp',
      other: 'Other',
    },
    slots: {
      morning: 'Morning',
      afternoon: 'Afternoon',
      evening: 'Evening',
      any: 'Any time',
    },
    statuses: {
      new: 'New',
      confirmed: 'Confirmed',
      declined: 'Declined',
      done: 'Done',
    },
    bookingStatuses: {
      booked: 'Valid',
      cancelled: 'Cancelled',
      used: 'Used',
      expired: 'Expired',
    },
    note: 'Their message',
    staffNote: 'Team note',
    whatsapp: 'Answer on WhatsApp',
    call: 'Call',
    confirm: 'Confirm',
    decline: 'Decline',
    undo: 'Undo',
    more: 'Phone, note and more',
    mark: (status) => `Mark as ${status.toLowerCase()}`,
    staffNoteHint: 'Only the team sees this note, never the visitor.',
    confirmedNow: (name) => `${name}: confirmed. Tell them on WhatsApp.`,
    declinedNow: (name) => `${name}: declined. Tell them on WhatsApp.`,
    replyConfirm: (name, day) =>
      `Hello ${name}, this is Gabès Adventure. Your visit on ${day} is confirmed. See you soon!`,
    replyAsk: (name) =>
      `Hello ${name}, this is Gabès Adventure, about your booking request.`,
    received: (when) => `Received ${when}`,
    seats: 'Seats',
    code: 'Ticket',
    night: 'Night',
    cancel: 'Cancel the ticket',
    restore: 'Make it valid again',
    markUsed: 'Mark as used',
    saveNote: 'Save the note',
    refresh: 'Refresh',
    lang: 'Language',
    tabOpenDay: 'Open day',
    openDayCount: (people, limit) => `${people} of ${limit} places taken`,
    signupStatuses: {
      signed: 'Signed up',
      came: 'Came',
      cancelled: 'Cancelled',
    },
    markCame: 'Came',
    cancelSignup: 'Cancel the sign-up',
    noSignups: 'No sign-up yet.',
    replyOpenDay: (name, day, ref) =>
      `Hello ${name}, this is Gabès Adventure: you are signed up for our open day on ${day}. Your reference: ${ref}. See you there!`,
    payBy: (when) => `To pay by ${when}`,
    paid: 'Paid',
    markPaid: 'Mark paid',
    unmarkPaid: 'Mark as not paid',
    remindPay: 'Remind on WhatsApp',
    replyPay: (name, code, when) =>
      `Hello ${name}, this is Gabès Adventure. Your movie seats (ticket ${code}) are held until ${when}: please pay at the front desk or by transfer before then, or they go back on sale. Thank you!`,
  },
  errors: {
    offline: 'No connection. Try again when the phone has signal.',
    auth: 'Your session has ended: sign in again.',
    rejected:
      'The server refused it: you may not have the right, or something is not valid.',
    server: 'The server had a problem. Try again in a moment.',
  },
};
