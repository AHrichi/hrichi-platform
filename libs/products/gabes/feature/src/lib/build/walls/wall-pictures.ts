import type { Localized } from '@ah/products/gabes/domain';

/** A photo for the climbing wall's library, credited where it is shown. */
export interface WallPicture {
  /** The library entry it shows (`WALL_LIBRARY`). */
  readonly entry: string;
  /** `public/wall-pictures/<file>.jpg`. */
  readonly file: string;
  readonly kind: 'use' | 'item';
  readonly width: number;
  readonly height: number;
  readonly caption: Localized;
  readonly title: string;
  readonly author: string;
  readonly licence: string;
  /** The picture's page on Wikimedia Commons, with its full licence. */
  readonly source: string;
}

/**
 * Photos of holds and walls (ADR-0037, climbing wall addendum): from
 * Wikimedia Commons under free licences, chosen and checked by eye on
 * 2026-12-17, shrunk to 560 px and stripped of their metadata. Each is
 * credited where it is shown, as its licence asks. CC BY-SA photos stay
 * under that licence (they are only scaled down).
 */
export const WALL_PICTURES: readonly WallPicture[] = [
  {
    entry: 'wall-jug',
    file: 'wall-jug-1',
    kind: 'use',
    width: 426,
    height: 478,
    caption: {
      en: 'A hand closed on a jug.',
      fr: 'Une main refermée sur un bac.',
      ar: 'يد منغلقة على جَغ.',
    },
    title: 'Thomasp obergriff.jpg',
    author: 'ThomasP',
    licence: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Thomasp_obergriff.jpg',
  },
  {
    entry: 'wall-jug',
    file: 'wall-jug-2',
    kind: 'item',
    width: 525,
    height: 700,
    caption: {
      en: 'A jug bolted to a wall.',
      fr: 'Un bac boulonné sur un mur.',
      ar: 'جَغ مثبّت بمسمار على جدار.',
    },
    title: 'Prise escalade résine moulée jaune sur mur artificiel.jpg',
    author: 'Marcus Povey',
    licence: 'CC BY 2.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Prise_escalade_r%C3%A9sine_moul%C3%A9e_jaune_sur_mur_artificiel.jpg',
  },
  {
    entry: 'wall-crimp',
    file: 'wall-crimp-1',
    kind: 'use',
    width: 560,
    height: 348,
    caption: {
      en: 'Crimping: fingertips on a thin edge.',
      fr: 'Arquer : le bout des doigts sur une réglette.',
      ar: 'الإمساك بالحافة: أطراف الأصابع على حافة رفيعة.',
    },
    title: 'BW 2012-08-26 Anna Stoehr AUS 0601-ZoomDoigtsArqués.jpg',
    author: 'Henning Schlottmann; edited by O.Taris',
    licence: 'CC BY 1.0',
    source:
      'https://commons.wikimedia.org/wiki/File:BW_2012-08-26_Anna_Stoehr_AUS_0601-ZoomDoigtsArqu%C3%A9s.jpg',
  },
  {
    entry: 'wall-sloper',
    file: 'wall-sloper-1',
    kind: 'use',
    width: 526,
    height: 578,
    caption: {
      en: 'A sloper: the open hand presses on it.',
      fr: 'Un plat : la main ouverte appuie dessus.',
      ar: 'المقبض المائل: تضغط عليه اليد المفتوحة.',
    },
    title: 'Thomasp auflegegriff.jpg',
    author: 'ThomasP',
    licence: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Thomasp_auflegegriff.jpg',
  },
  {
    entry: 'wall-sloper',
    file: 'wall-sloper-2',
    kind: 'use',
    width: 560,
    height: 420,
    caption: {
      en: 'Big slopers in a competition.',
      fr: 'De grands plats en compétition.',
      ar: 'مقابض مائلة كبيرة في مسابقة.',
    },
    title: 'BW 2012-08-26 Dmitrii Sherafutdinov RUS 0755-ZoomDoigtsTendus.jpg',
    author: 'Henning Schlottmann; edited by O.Taris',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:BW_2012-08-26_Dmitrii_Sherafutdinov_RUS_0755-ZoomDoigtsTendus.jpg',
  },
  {
    entry: 'wall-pinch',
    file: 'wall-pinch-1',
    kind: 'use',
    width: 560,
    height: 620,
    caption: {
      en: 'A pinch: thumb on one side, fingers on the other.',
      fr: 'Une pince : le pouce d’un côté, les doigts de l’autre.',
      ar: 'مقبض القرص: الإبهام من جهة والأصابع من الأخرى.',
    },
    title: 'Thomasp zangengriff.jpg',
    author: 'ThomasP',
    licence: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Thomasp_zangengriff.jpg',
  },
  {
    entry: 'wall-foot',
    file: 'wall-foot-1',
    kind: 'item',
    width: 560,
    height: 420,
    caption: {
      en: 'A small hold, for the feet.',
      fr: 'Une petite prise, pour les pieds.',
      ar: 'مقبض صغير للقدمين.',
    },
    title: 'Speed climbing hold small.jpg',
    author: 'Polarbear24',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Speed_climbing_hold_small.jpg',
  },
  {
    entry: 'wall-large',
    file: 'wall-large-1',
    kind: 'item',
    width: 560,
    height: 420,
    caption: {
      en: 'A big hold, with its bolt hole and a screw hole that stops it turning.',
      fr: 'Une grosse prise, avec son trou de boulon et un trou de vis contre la rotation.',
      ar: 'مقبض كبير، بثقب المسمار وثقب برغي يمنعه من الدوران.',
    },
    title: 'Speed climbing hold large.jpg',
    author: 'Polarbear24',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Speed_climbing_hold_large.jpg',
  },
  {
    entry: 'wall-volume',
    file: 'wall-volume-1',
    kind: 'use',
    width: 560,
    height: 354,
    caption: {
      en: 'Volumes on a competition wall.',
      fr: 'Des volumes sur un mur de compétition.',
      ar: 'كتل على جدار مسابقة.',
    },
    title: 'Boulder Worldcup Vienna 28-05-2010 quali-w082 Morgane Aveline.jpg',
    author: 'Manfred Werner - Tsui',
    licence: 'CC BY-SA 3.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Boulder_Worldcup_Vienna_28-05-2010_quali-w082_Morgane_Aveline.jpg',
  },
  {
    entry: 'wall-volume',
    file: 'wall-volume-2',
    kind: 'use',
    width: 560,
    height: 315,
    caption: {
      en: 'A volume with holds on it.',
      fr: 'Un volume avec des prises dessus.',
      ar: 'كتلة عليها مقابض.',
    },
    title: 'ClimbingHolds 20211103 145113.jpg',
    author: 'Ka23 13',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:ClimbingHolds_20211103_145113.jpg',
  },
  {
    entry: 'wall-holds',
    file: 'wall-holds-1',
    kind: 'item',
    width: 560,
    height: 490,
    caption: {
      en: 'A set of holds before they go up.',
      fr: 'Un lot de prises avant la pose.',
      ar: 'مجموعة مقابض قبل تركيبها.',
    },
    title: 'VariousClimbingHolds.jpg',
    author: 'Gohnarch',
    licence: 'CC BY 2.5',
    source: 'https://commons.wikimedia.org/wiki/File:VariousClimbingHolds.jpg',
  },
  {
    entry: 'wall-holds',
    file: 'wall-holds-2',
    kind: 'item',
    width: 560,
    height: 420,
    caption: {
      en: 'Wooden holds, cut and sanded.',
      fr: 'Des prises en bois, découpées et poncées.',
      ar: 'مقابض خشبية، مقطوعة ومصقولة.',
    },
    title: 'Série de prise escalade en bois coupé.jpg',
    author: 'slopjop',
    licence: 'CC BY-SA 2.0',
    source:
      'https://commons.wikimedia.org/wiki/File:S%C3%A9rie_de_prise_escalade_en_bois_coup%C3%A9.jpg',
  },
  {
    entry: 'wall-holds',
    file: 'wall-holds-3',
    kind: 'use',
    width: 560,
    height: 365,
    caption: {
      en: 'A hold held against the wall, to choose which way it turns.',
      fr: 'Une prise tenue contre le mur, pour choisir son orientation.',
      ar: 'مقبض يُمسك على الجدار لاختيار اتجاهه.',
    },
    title: 'Indoor Climbing Holds 2.jpg',
    author: 'uncarved block',
    licence: 'CC BY 2.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Indoor_Climbing_Holds_2.jpg',
  },
  {
    entry: 'wall-fixings',
    file: 'wall-fixings-1',
    kind: 'item',
    width: 560,
    height: 336,
    caption: {
      en: 'M10 hold bolts and wood screws.',
      fr: 'Boulons M10 et vis à bois pour les prises.',
      ar: 'مسامير M10 وبراغي خشب للمقابض.',
    },
    title: 'ClimbingHoldsM10andSPAX.jpg',
    author: 'Gohnarch',
    licence: 'CC BY 2.5',
    source:
      'https://commons.wikimedia.org/wiki/File:ClimbingHoldsM10andSPAX.jpg',
  },
  {
    entry: 'wall-panels',
    file: 'wall-panels-1',
    kind: 'use',
    width: 536,
    height: 700,
    caption: {
      en: 'A panel wall: T-nuts in a grid, and the joins between sheets.',
      fr: 'Un mur en panneaux : inserts en grille, et joints entre panneaux.',
      ar: 'جدار من ألواح: صواميل في شبكة، وفواصل بين الألواح.',
    },
    title: 'Climbing Wall (13517015133).jpg',
    author: 'XoMEoX',
    licence: 'CC BY 2.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Climbing_Wall_(13517015133).jpg',
  },
  {
    entry: 'wall-panels',
    file: 'wall-panels-2',
    kind: 'use',
    width: 560,
    height: 388,
    caption: {
      en: 'A wall in a gym, mats at its foot.',
      fr: 'Un mur en salle, des tapis au pied.',
      ar: 'جدار في قاعة، وعند قاعدته فرش.',
    },
    title: 'Woodstock Climbing Wall (5274355312).jpg',
    author: 'Paul Hamilton',
    licence: 'CC BY-SA 2.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Woodstock_Climbing_Wall_(5274355312).jpg',
  },
  {
    entry: 'wall-tower',
    file: 'wall-tower-1',
    kind: 'use',
    width: 560,
    height: 420,
    caption: {
      en: 'A high-ropes tower: a climbing wall can go on one of its sides.',
      fr: 'Une tour de parcours en hauteur : un mur d’escalade peut aller sur l’un de ses côtés.',
      ar: 'برج مسار حبال عالٍ: يمكن وضع جدار تسلق على أحد جوانبه.',
    },
    title: 'Kristallturm Hochseilgarten Flughafen München.jpg',
    author: 'Strubbl',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Kristallturm_Hochseilgarten_Flughafen_M%C3%BCnchen.jpg',
  },
  {
    entry: 'wall-tower',
    file: 'wall-tower-2',
    kind: 'use',
    width: 560,
    height: 420,
    caption: {
      en: 'A shaped wall with an overhang.',
      fr: 'Un mur sculpté avec un dévers.',
      ar: 'جدار منحوت فيه ميل إلى الخارج.',
    },
    title: 'Climber on top of a climbing wall in Melbourne VIC Australia.jpg',
    author: 'KeepActive Australia from Melbourne, VIC, Australia',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Climber_on_top_of_a_climbing_wall_in_Melbourne_VIC_Australia.jpg',
  },
];

export function wallPicturesFor(entryId: string): readonly WallPicture[] {
  return WALL_PICTURES.filter((p) => p.entry === entryId);
}

export function wallPictureUrl(p: WallPicture): string {
  return `/wall-pictures/${p.file}.jpg`;
}
