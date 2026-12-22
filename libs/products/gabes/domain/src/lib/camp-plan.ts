import {
  byTime,
  type Camp,
  type CampPlan,
  type CheckMoment,
  newRowId,
  type ProgrammeItem,
  type Supply,
  type SupplyPer,
} from './camps';
import type { Lang } from './models';
import type { CampSettings, Facility } from './site/camping';

/**
 * A plan to start from (ADR-0050), so nobody faces an empty page: the days
 * hour by hour, what to pack and to buy, who does what, and the checks.
 * Quantities are starting values from ordinary camping practice, counted
 * per person, tent or night; the team changes every line.
 */
type Line = Readonly<Record<Lang, string>>;
const T = (fr: string, ar: string, en: string): Line => ({ fr, ar, en });

/** `+30`: half an hour after they arrive. */
const DAY_ONE: readonly (readonly [string, Line])[] = [
  [
    '+0',
    T(
      'Accueil, appel et tour du site',
      'الاستقبال والمناداة وجولة في الموقع',
      'Welcome, roll call and a look around',
    ),
  ],
  [
    '+30',
    T(
      'Installation dans les tentes',
      'الاستقرار في الخيام',
      'Settle into the tents',
    ),
  ],
  [
    '+60',
    T(
      'Consignes : feu, eau, nuit, qui appeler',
      'التعليمات: النار والماء والليل وبمن نتصل',
      'The rules: fire, water, night, who to call',
    ),
  ],
  ['19:30', T('Dîner', 'العشاء', 'Dinner')],
  ['21:00', T('Feu de camp', 'نار المخيّم', 'Campfire')],
];

const EVENING: readonly (readonly [string, Line])[] = [
  ['19:30', T('Dîner', 'العشاء', 'Dinner')],
  ['21:00', T('Veillée', 'السهرة', 'An evening together')],
];

const NIGHT = T(
  'Feu éteint, appel du soir, calme',
  'إطفاء النار ومناداة المساء والهدوء',
  'Fire out, evening roll call, quiet',
);

const MORNING: readonly (readonly [string, Line])[] = [
  [
    '08:00',
    T(
      'Appel du matin et petit déjeuner',
      'مناداة الصباح وفطور الصباح',
      'Morning roll call and breakfast',
    ),
  ],
  ['09:30', T('Activité du parc', 'نشاط في المنتزه', 'A park activity')],
];

const LUNCH = T('Déjeuner', 'الغداء', 'Lunch');

const PACK = T(
  'Rangement, objets oubliés, appel du départ',
  'الترتيب والأغراض المنسية ومناداة المغادرة',
  'Pack up, lost property, departure roll call',
);

interface ReadySupply {
  readonly list: Supply['list'];
  readonly name: Line;
  readonly each: number;
  readonly per: SupplyPer;
  readonly unit?: Line;
  /** Only where the site has it. */
  readonly needs?: Facility;
}

const SUPPLIES: readonly ReadySupply[] = [
  {
    list: 'kit',
    name: T(
      'Tapis de sol ou matelas',
      'فرشات أو مراتب',
      'Sleeping mats or mattresses',
    ),
    each: 1,
    per: 'person',
  },
  {
    list: 'kit',
    name: T('Lampe par tente', 'مصباح لكل خيمة', 'A lamp for each tent'),
    each: 1,
    per: 'tent',
  },
  {
    list: 'kit',
    name: T(
      'Lampes frontales de l’équipe',
      'مصابيح رأس للفريق',
      'Head torches for the team',
    ),
    each: 2,
    per: 'ten-people',
  },
  {
    list: 'kit',
    name: T(
      'Sardines et maillet de rechange',
      'أوتاد ومطرقة احتياطية',
      'Spare pegs and a mallet',
    ),
    each: 1,
    per: 'camp',
  },
  {
    list: 'kit',
    name: T(
      'Trousse de premiers secours, vérifiée',
      'حقيبة إسعافات أولية مُراجَعة',
      'First-aid kit, checked',
    ),
    each: 1,
    per: 'camp',
  },
  {
    list: 'kit',
    name: T(
      'Extincteur et seau de sable près du feu',
      'مطفأة ودلو رمل قرب النار',
      'Extinguisher and a bucket of sand by the fire',
    ),
    each: 1,
    per: 'camp',
    needs: 'fire',
  },
  {
    list: 'kit',
    name: T('Bois pour le feu', 'حطب للنار', 'Firewood'),
    each: 15,
    per: 'night',
    unit: T('kg', 'كغ', 'kg'),
    needs: 'fire',
  },
  {
    list: 'kit',
    name: T('Sacs poubelle', 'أكياس نفايات', 'Rubbish bags'),
    each: 2,
    per: 'night',
  },
  {
    list: 'kit',
    name: T(
      'Papier toilette et savon',
      'ورق حمام وصابون',
      'Toilet paper and soap',
    ),
    each: 1,
    per: 'ten-people',
  },
  {
    list: 'food',
    name: T('Eau à boire', 'ماء للشرب', 'Drinking water'),
    each: 3,
    per: 'person-night',
    unit: T('L', 'ل', 'L'),
  },
  {
    list: 'food',
    name: T('Dîners', 'وجبات عشاء', 'Dinners'),
    each: 1,
    per: 'person-night',
  },
  {
    list: 'food',
    name: T('Petits déjeuners', 'وجبات فطور الصباح', 'Breakfasts'),
    each: 1,
    per: 'person-night',
  },
  {
    list: 'food',
    name: T('Pain', 'خبز', 'Bread'),
    each: 1,
    per: 'person-night',
  },
  {
    list: 'food',
    name: T('Fruits', 'غلال', 'Fruit'),
    each: 2,
    per: 'person-night',
  },
  {
    list: 'food',
    name: T('Thé, sucre, menthe', 'شاي وسكر ونعناع', 'Tea, sugar, mint'),
    each: 1,
    per: 'night',
  },
];

interface ReadyShift {
  readonly task: Line;
  /** Every night, or once for the whole camp. */
  readonly nightly: boolean;
  readonly from: string;
  readonly to: string;
}

const SHIFTS: readonly ReadyShift[] = [
  {
    task: T('Responsable du camp', 'مسؤول المخيّم', 'Camp leader'),
    nightly: false,
    from: '',
    to: '',
  },
  {
    task: T('Premiers secours', 'الإسعافات الأولية', 'First aid'),
    nightly: false,
    from: '',
    to: '',
  },
  {
    task: T('Cuisine', 'الطبخ', 'Cooking'),
    nightly: true,
    from: '18:00',
    to: '20:30',
  },
  {
    task: T(
      'Veille de nuit, première moitié',
      'حراسة الليل، النصف الأول',
      'Night watch, first half',
    ),
    nightly: true,
    from: '23:00',
    to: '03:00',
  },
  {
    task: T(
      'Veille de nuit, seconde moitié',
      'حراسة الليل، النصف الثاني',
      'Night watch, second half',
    ),
    nightly: true,
    from: '03:00',
    to: '07:00',
  },
];

const CHECKS: readonly (readonly [CheckMoment, Line])[] = [
  [
    'before',
    T(
      'Autorisations et assurance en règle',
      'التراخيص والتأمين في وضع قانوني',
      'Permits and insurance in order',
    ),
  ],
  [
    'before',
    T(
      'Vent et pluie prévus : regardés',
      'الاطلاع على توقعات الرياح والأمطار',
      'Wind and rain forecast looked at',
    ),
  ],
  [
    'before',
    T(
      'Tentes montées, tendues et vérifiées',
      'نصب الخيام وشدّها وفحصها',
      'Tents up, taut and checked',
    ),
  ],
  [
    'before',
    T(
      'Allergies et traitements demandés à chaque groupe',
      'سؤال كل مجموعة عن الحساسيات والأدوية',
      'Each group asked about allergies and medicines',
    ),
  ],
  [
    'before',
    T(
      'Accord des parents pour chaque mineur venu seul',
      'موافقة الولي لكل قاصر غير مرافَق',
      'A parent’s agreement for each child who comes alone',
    ),
  ],
  [
    'before',
    T(
      'Chemin des toilettes éclairé',
      'إنارة الطريق إلى دورات المياه',
      'The way to the toilets is lit',
    ),
  ],
  [
    'before',
    T(
      'Numéros d’urgence affichés, un téléphone chargé',
      'أرقام الطوارئ معلّقة وهاتف مشحون',
      'Emergency numbers up, a phone charged',
    ),
  ],
  [
    'evening',
    T(
      'Feu éteint et arrosé',
      'إطفاء النار ورشّها بالماء',
      'Fire out and doused',
    ),
  ],
  [
    'evening',
    T(
      'Appel du soir : tout le monde est là',
      'مناداة المساء: الجميع حاضر',
      'Evening roll call: everyone is here',
    ),
  ],
  [
    'evening',
    T(
      'Accès aux activités fermé pour la nuit',
      'إغلاق الوصول إلى الأنشطة ليلًا',
      'The activities are closed off for the night',
    ),
  ],
  ['morning', T('Appel du matin', 'مناداة الصباح', 'Morning roll call')],
  [
    'morning',
    T(
      'Tentes et cordes regardées',
      'فحص الخيام والحبال',
      'Tents and ropes looked at',
    ),
  ],
  [
    'after',
    T(
      'Matériel compté, séché, rangé',
      'عدّ المعدات وتجفيفها وترتيبها',
      'Kit counted, dried, put away',
    ),
  ],
  [
    'after',
    T(
      'Cendres froides, site propre',
      'الرماد بارد والموقع نظيف',
      'Ashes cold, site clean',
    ),
  ],
  [
    'after',
    T(
      'Objets oubliés gardés à l’accueil',
      'حفظ الأغراض المنسية في الاستقبال',
      'Lost property kept at the desk',
    ),
  ],
];

function later(clock: string, minutes: number): string {
  const [h = 0, m = 0] = clock.split(':').map(Number);
  const t = Math.min(23 * 60 + 59, h * 60 + m + minutes);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(t / 60))}:${two(t % 60)}`;
}

/** The ready-made plan for this camp, in the team's language. */
export function readyPlan(
  camp: Pick<Camp, 'nights' | 'arrive' | 'leave'>,
  settings: Pick<CampSettings, 'quietFrom' | 'facilities'>,
  lang: Lang,
  id: () => string = newRowId,
): CampPlan {
  const programme: ProgrammeItem[] = [];
  const add = (day: number, at: string, what: Line) =>
    programme.push({ id: id(), day, at, what: what[lang], who: '' });
  for (let day = 0; day < camp.nights; day++) {
    if (day > 0) {
      for (const [at, what] of MORNING) add(day, at, what);
      add(day, '13:00', LUNCH);
    }
    for (const [at, what] of day === 0 ? DAY_ONE : EVENING) {
      const clock = at.startsWith('+') ? later(camp.arrive, Number(at)) : at;
      add(day, clock, what);
    }
    add(day, settings.quietFrom, NIGHT);
  }
  for (const [at, what] of MORNING) {
    if (at < camp.leave) add(camp.nights, at, what);
  }
  add(camp.nights, camp.leave, PACK);

  return {
    programme: byTime(programme, (p) => p.at),
    supplies: SUPPLIES.filter(
      (s) => !s.needs || settings.facilities.includes(s.needs),
    ).map((s) => ({
      id: id(),
      list: s.list,
      name: s.name[lang],
      each: s.each,
      per: s.per,
      unit: s.unit?.[lang] ?? '',
      done: false,
    })),
    shifts: SHIFTS.flatMap((s) =>
      Array.from({ length: s.nightly ? camp.nights : 1 }, (_, day) => ({
        id: id(),
        task: s.task[lang],
        who: '',
        // Three in the morning of the first night is already the second day.
        day: s.from && s.from < '12:00' ? day + 1 : day,
        from: s.from,
        to: s.to,
      })),
    ),
    checks: CHECKS.map(([when, text]) => ({
      id: id(),
      when,
      text: text[lang],
      doneAt: null,
      doneBy: '',
    })),
  };
}

/** The ready-made lists, only where the camp's own are empty. */
export function fillPlan(plan: CampPlan, ready: CampPlan): CampPlan {
  return {
    programme: plan.programme.length ? plan.programme : ready.programme,
    supplies: plan.supplies.length ? plan.supplies : ready.supplies,
    shifts: plan.shifts.length ? plan.shifts : ready.shifts,
    checks: plan.checks.length ? plan.checks : ready.checks,
  };
}

/** Another camp's plan for this one: the same lines, nothing ticked. */
export function planAgain(
  plan: CampPlan,
  id: () => string = newRowId,
): CampPlan {
  return {
    programme: plan.programme.map((r) => ({ ...r, id: id() })),
    supplies: plan.supplies.map((r) => ({ ...r, id: id(), done: false })),
    shifts: plan.shifts.map((r) => ({ ...r, id: id(), who: '' })),
    checks: plan.checks.map((r) => ({
      ...r,
      id: id(),
      doneAt: null,
      doneBy: '',
    })),
  };
}
