import type { Lang } from '../models';

/**
 * Video how-tos (ADR-0037): other people's YouTube videos, chosen for the
 * build and checked to exist (2026-12-13, and 2026-12-17 for the gear and
 * the climbing wall: YouTube's oEmbed answered for each). Titles and
 * channels are as YouTube gives them. A video shows how a thing is
 * generally done; the maker's instructions for the exact product, and a
 * real training course for work at height, always win.
 */

export type TutorialTopic =
  | 'height'
  | 'rescue'
  | 'knots'
  | 'cable'
  | 'tools'
  | 'steel'
  | 'wood'
  | 'fixing'
  | 'wall';

export const TUTORIAL_TOPICS: readonly TutorialTopic[] = [
  'height',
  'rescue',
  'knots',
  'cable',
  'tools',
  'steel',
  'wood',
  'fixing',
  'wall',
];

export interface Tutorial {
  /** The YouTube video id. */
  readonly youtubeId: string;
  readonly title: string;
  readonly channel: string;
  /** The language spoken in it. */
  readonly lang: Lang;
  readonly topic: TutorialTopic;
  /** Safety guides it goes with. */
  readonly guideIds: readonly string[];
  /** Library items it shows. */
  readonly itemIds: readonly string[];
  /** Knots it shows (`knots.ts`). */
  readonly knotIds: readonly string[];
}

function v(
  youtubeId: string,
  lang: Lang,
  topic: TutorialTopic,
  title: string,
  channel: string,
  guideIds: readonly string[] = [],
  itemIds: readonly string[] = [],
  knotIds: readonly string[] = [],
): Tutorial {
  return {
    youtubeId,
    lang,
    topic,
    title,
    channel,
    guideIds,
    itemIds,
    knotIds,
  };
}

/** A knot video: it shows on that knot's card and under How-to → Knots. */
function k(
  youtubeId: string,
  lang: Lang,
  knotIds: readonly string[],
  title: string,
  channel: string,
): Tutorial {
  return {
    youtubeId,
    lang,
    topic: 'knots',
    title,
    channel,
    guideIds: [],
    itemIds: [],
    knotIds,
  };
}

const EIGHTS = ['knot-eight-follow', 'knot-eight-loop'];

const HARNESS = ['guide-harness', 'guide-ppe-check'];
const HARNESS_ITEMS = ['lib-harness', 'lib-lanyard'];

export const TUTORIALS: readonly Tutorial[] = [
  // ------------------------------------------------- work at height --
  v(
    '6bLZ-Fpk3Tg',
    'en',
    'height',
    'How To Properly Inspect And Don A Full Body Harness',
    'C.W. Hayden Co.',
    HARNESS,
    HARNESS_ITEMS,
  ),
  v(
    'D-IUiGv5_kk',
    'en',
    'height',
    'How to Put On a Full Body Safety Harness',
    'Paxton Patterson Labs',
    HARNESS,
    HARNESS_ITEMS,
    ['gear-full-body', 'mix-harness'],
  ),
  v(
    '6j58Ndf8Czs',
    'en',
    'height',
    'Work at Height Safety Training: How to Wear a Full Body Safety Harness with Double Lanyard',
    'Rope Skills',
    HARNESS,
    HARNESS_ITEMS,
  ),
  v(
    'PfoYR8YJA7o',
    'en',
    'height',
    'Vertical movement with fall arrest lanyard - Working at Height',
    'Height Safety Expert',
    ['guide-harness'],
    ['lib-lanyard', 'lib-connector-en362'],
  ),
  v(
    'qn_U_CHBQko',
    'en',
    'height',
    'Safety Video #58 - 100% Tie-Off',
    'Safety By Roo',
    ['guide-harness'],
    ['lib-lanyard'],
  ),
  v(
    'RxLbFcbkonM',
    'en',
    'height',
    'Working at Height Safety Training: Complete Guide for Workers',
    'Oxford Global Training Academy',
    ['guide-harness'],
  ),
  v(
    '25E6GUAi7yw',
    'en',
    'height',
    'Ladder Safety Training: How to Climb Safely (3-Point Contact)',
    'SafetyVideos.com',
    ['guide-ladder'],
  ),
  v(
    '0LEWhu8XaqA',
    'fr',
    'height',
    'Comment bien mettre son harnais de sécurité ?',
    'Matisere France',
    HARNESS,
    HARNESS_ITEMS,
    ['gear-full-body', 'mix-harness'],
  ),
  v(
    'wPclFWw61wQ',
    'fr',
    'height',
    'Comment enfiler harnais de sécurité selon les normes ?',
    'Luxant Corporation',
    HARNESS,
    HARNESS_ITEMS,
  ),
  v(
    'EMEfMIIvmMo',
    'fr',
    'height',
    'Minute Prévention : utilisation sécurisée du harnais antichute',
    'PreventionBTP',
    ['guide-harness'],
    HARNESS_ITEMS,
  ),
  v(
    'DxVkYc1LiYc',
    'fr',
    'height',
    'Formation travail en hauteur : prévenir les chutes',
    'ESE Formation',
    ['guide-harness'],
  ),
  v(
    'M7b6XCXHGco',
    'ar',
    'height',
    'العمل على ارتفاعات: كيفية ارتداء حزام السلامة',
    'QEHSTraining',
    HARNESS,
    HARNESS_ITEMS,
    ['gear-full-body', 'mix-harness'],
  ),
  v(
    'c5sA2BNc2h4',
    'ar',
    'height',
    'العمل على ارتفاعات: كيفية استخدام حزام الأمان',
    'QEHSTraining',
    ['guide-harness'],
    HARNESS_ITEMS,
  ),
  v(
    'VBFBE3pdYEo',
    'ar',
    'height',
    'العمل على ارتفاعات: فحص حزام الأمان',
    'QEHSTraining',
    ['guide-ppe-check'],
    HARNESS_ITEMS,
  ),
  v(
    'EFETVQ-Y0qg',
    'ar',
    'height',
    'طريقة لباس حزام السلامة لتفادي السقوط من الأماكن المرتفعة',
    'تعلم مع خالي يوسف',
    HARNESS,
    HARNESS_ITEMS,
  ),
  v(
    '7rQfgNyXV_E',
    'ar',
    'height',
    'وسائل وأنظمة الحماية من مخاطر السقوط أثناء العمل على الارتفاعات',
    'Safety Academy',
    ['guide-harness'],
  ),
  v(
    'JYkG7f_gt2E',
    'ar',
    'height',
    'دورة العمل على ارتفاعات (Working at Heights)',
    'تامر شراكى',
    ['guide-harness'],
  ),
  v(
    'kvNj6imjmEg',
    'ar',
    'height',
    'السلامة: العمل في الأماكن المرتفعة',
    'NozzhaAcademy',
    ['guide-harness'],
  ),

  // ---------------------------------------------- rescue from height --
  v(
    'KT_3VSfK7iw',
    'en',
    'rescue',
    'What is Suspension Trauma',
    'SAFETY FIRST LIFE',
    ['guide-rescue'],
  ),
  v(
    'jtluOCnxZCk',
    'en',
    'rescue',
    'How to Reduce Suspension Trauma',
    'CORE Safety Group',
    ['guide-rescue'],
  ),
  v(
    'AT7NHP_JDCg',
    'en',
    'rescue',
    'IRATA Level 2 - Rescue from Fall Arrest',
    'MAE Solutions',
    ['guide-rescue'],
  ),

  // ------------------------------------------------------- cable --
  v(
    'HKt6kswEAXo',
    'en',
    'cable',
    'Installing Wire Rope Clips - The Right Way',
    'E-Rigging.com',
    ['guide-wire-rope-clips'],
    ['lib-wire-rope-clip', 'lib-thimble'],
  ),
  v(
    'VvvSk-eLhJA',
    'en',
    'cable',
    'Crosby G-450 and G-429 Wire Rope Clips',
    'Crosby',
    ['guide-wire-rope-clips'],
    ['lib-wire-rope-clip'],
  ),
  v(
    'rpcnVif6F30',
    'en',
    'cable',
    'Wire rope discard criteria: when to eliminate wire rope',
    'Gyanmaint',
    ['guide-cable-inspection'],
    ['lib-wire-rope-6x19', 'lib-wire-rope-6x36'],
  ),
  v(
    's7DdaFYhSIA',
    'en',
    'cable',
    'Lift-All Wire Rope Sling Inspection',
    'Lift-All Company',
    ['guide-cable-inspection'],
    ['lib-wire-rope-6x19', 'lib-wire-rope-6x36'],
  ),
  v(
    'XkZXBgU_j2s',
    'en',
    'cable',
    'How to Operate a Cable Puller "Come-Along": Basic Tutorial',
    'DIYTechnician',
    ['guide-tensioning', 'guide-cable-puller'],
    ['lib-cable-puller'],
  ),
  v(
    'oNA-oswT0vc',
    'en',
    'cable',
    'How to Use Cable Pullers and Come Alongs - Tyler Tool',
    'E-Rigging.com',
    ['guide-tensioning', 'guide-cable-puller'],
    ['lib-cable-puller'],
  ),
  v(
    'm5VltxBXNoA',
    'fr',
    'cable',
    'Tendre un câble en acier',
    'Jameliore',
    ['guide-tensioning'],
    ['lib-turnbuckle', 'lib-wire-rope-clip'],
  ),

  // ------------------------------------------------------- tools --
  v(
    'nc6fqnF5T2A',
    'en',
    'tools',
    'Proper Use of Torque Wrenches & Drivers: Click Type',
    'Park Tool',
    ['guide-torque-wrench'],
    ['lib-torque-wrench'],
  ),
  v(
    '9knywFF7F-w',
    'en',
    'tools',
    'Torque Wrench Basics',
    'Haas Automation',
    ['guide-torque-wrench'],
    ['lib-torque-wrench'],
  ),
  v(
    'TW_1ZXCj_ik',
    'en',
    'tools',
    'Angle Grinder Safety',
    'Artisantraining',
    ['guide-angle-grinder'],
    ['lib-cutting-disc'],
  ),
  v(
    'u8VZVhyKPXg',
    'en',
    'tools',
    'Angle Grinder Safety',
    'Power Tool Institute',
    ['guide-angle-grinder'],
    ['lib-cutting-disc'],
  ),
  v(
    'P-6RB2i3Qg8',
    'en',
    'tools',
    'Angle Grinder Safety: Toolbox Talk',
    'Global EHS',
    ['guide-angle-grinder'],
    ['lib-cutting-disc'],
  ),

  // ------------------------------------------------------- steel --
  v(
    'pMtqDWUpJds',
    'en',
    'steel',
    'Stick Welding Basics for Beginners: How to Stick Weld',
    'TimWelds',
    ['guide-stick-welding'],
    ['lib-electrode-7018', 'lib-electrode-6013'],
  ),
  v(
    'KHDDtFgF2YU',
    'en',
    'steel',
    'How to Strike an Arc: Stick Welding Basics for Beginners',
    'TimWelds',
    ['guide-stick-welding'],
    ['lib-electrode-7018', 'lib-electrode-6013'],
  ),

  // -------------------------------------------------------- wood --
  v(
    'YMcIfDjexSw',
    'en',
    'wood',
    'How to Operate a Circular Saw for Beginners',
    'seejanedrill',
    ['guide-circular-saw'],
    ['lib-plank', 'lib-beam'],
  ),
  v(
    'vhcHG1RRgqY',
    'en',
    'wood',
    'How to use a Circular saw: A Beginner’s Guide',
    'Anika’s DIY Life',
    ['guide-circular-saw'],
    ['lib-plank', 'lib-beam'],
  ),

  // ------------------------------------------------------ fixing --
  v(
    'z6DBzrr1frs',
    'en',
    'fixing',
    'Chemical Anchoring Installation Video',
    'ChemfixProducts',
    ['guide-chemical-anchor'],
    ['lib-chemical-anchor', 'lib-threaded-rod'],
  ),
  v(
    'XOV3NmSekjI',
    'en',
    'fixing',
    'How to Use Resin Anchors to Fix Heavy Things to Brick, Block and Concrete',
    'The DIY Guy',
    ['guide-chemical-anchor'],
    ['lib-chemical-anchor', 'lib-threaded-rod'],
  ),
  // -------------------------------------- rescue on a ropes course --
  // Checked to exist on 2026-12-16 (YouTube's oEmbed answered for each).
  v(
    'tJfgKh2BcOs',
    'en',
    'rescue',
    '3 ways to rescue a guest from a zipline at Camp Adventure Denmark',
    'Camp Adventure',
    ['guide-rescue'],
  ),
  v(
    '3eryjwJ39KE',
    'en',
    'rescue',
    'High Ropes Rescue Training',
    'Activities Staff',
    ['guide-rescue'],
  ),
  v(
    'mwzMZJ31JoY',
    'fr',
    'rescue',
    'CATC - SAUVETAGE SUR VICTIME SUR DESCENDEUR - Greta Ardèche Drôme',
    'CATC-S - GRETA ARDECHE DRÔME',
    ['guide-rescue'],
  ),
  // ------------------------------------------------------- knots --
  // Rope work in general (no single knot).
  k(
    '9UFKSLDfWGU',
    'ar',
    [],
    'الحبال والعقد Ropes & Knots',
    'أكاديمية رجال الإطفاء',
  ),
  k('j2OBszcIZWw', 'ar', [], 'انواع العقد في الدفاع المدني', 'Saud Alqahtani'),
  k(
    'FjFgIe5Ikj4',
    'ar',
    [],
    'العقد و فن الحبال ♧ الحلقة 1♧ مع القائد يوسف الشلاخي',
    'فوج حومة السوق الكشافة التونسية',
  ),
  k(
    'GFlwrvggas0',
    'en',
    ['knot-eight-follow'],
    'How to Tie a Figure 8 Knot for Climbing - Everything You Need to Know || REI',
    'REI',
  ),
  k(
    'vQDsadrB-M8',
    'en',
    ['knot-eight-follow'],
    'Learn how to Tie a Figure 8 Knot with a Follow-Through | CMC',
    'CMC',
  ),
  k(
    'fCmYOOhhCwQ',
    'fr',
    ['knot-eight-follow'],
    "S'encorder pour grimper - le noeud de 8",
    'EPS Nancy-Metz',
  ),
  k(
    '3iQ1jROUWso',
    'fr',
    ['knot-eight-follow'],
    '[TUTO] Comment s’encorder avec un nœud de 8 – Escalade débutant',
    'Glisshop',
  ),
  k(
    'LlnlBpww9N8',
    'fr',
    ['knot-eight-follow'],
    'Escalade 101: comment faire un nœud en huit doublé et assurer en escalade',
    'Allez Up Climbing',
  ),
  k(
    'el6s6Ve3upo',
    'fr',
    ['knot-eight-follow', 'knot-stopper'],
    "Escalade : Comment réaliser un noeud de huit + noeud d'arrêt (tutoriel)",
    'Climb Up',
  ),
  k(
    '_ZeSSzuMwUc',
    'ar',
    EIGHTS,
    'تعرف علي طريقة عمل العقدة الثمانية واستخداماتها  #كشافة',
    'الكشافة الجوية المصرية بسلطنة عمان',
  ),
  k('QvPk--V7nok', 'ar', EIGHTS, 'كيفية عمل عقدة الثمانية', 'St Mark Scout'),
  k(
    'D8jRok7Kofw',
    'en',
    ['knot-eight-loop'],
    'Learn how to Tie a Figure 8 on a Bight | CMC',
    'CMC',
  ),
  k(
    'YkW0-bubjv0',
    'en',
    ['knot-butterfly'],
    'Rock Climbing: How to Tie a Butterfly Knot',
    'REI',
  ),
  k(
    'Nw9fNxSGqAo',
    'en',
    ['knot-butterfly'],
    'How to Tie Alpine Butterfly Loop | Most Versatile Knot',
    'InnerBark Outdoors',
  ),
  k(
    's3H0_mYqkSk',
    'fr',
    ['knot-butterfly'],
    'Noeud de Papillon | Escalade',
    'CREPS PACA - Escalade & Canyon',
  ),
  k(
    'ivkJPv4boxY',
    'fr',
    ['knot-butterfly'],
    'Nœud papillon - Butterfly Knot',
    'Nouvelle Hauteur Inc.',
  ),
  k(
    'YHUv-oOMwRA',
    'en',
    ['knot-double-fisherman'],
    'Rock Climbing: How to Tie a Double Fisherman’s Knot',
    'REI',
  ),
  k(
    'GXG9Xv5eEuA',
    'en',
    ['knot-double-fisherman'],
    "Climbing Tools: Learn How To Tie A Double Fisherman's Knot",
    'WhyKnot',
  ),
  k(
    'I-QiAdYrBmU',
    'fr',
    ['knot-double-fisherman', 'knot-prusik'],
    'Nœud de pécheur double - Nœud autobloquant Machard et Prussik',
    'BenExpe / Valloire Canyoning',
  ),
  k(
    'Qj7qCTejius',
    'fr',
    ['knot-double-fisherman'],
    'Noeud de Pêcheur (Simple ou double)',
    'snsm bandol',
  ),
  k(
    'fIt0x7tCT2I',
    'ar',
    ['knot-double-fisherman'],
    'تعرف علي طريقة عمل عقدة الصياد المزدوجة و استخداماتها #كشافة',
    'الكشافة الجوية المصرية بسلطنة عمان',
  ),
  k(
    'EFHxQ5fiUvI',
    'en',
    ['knot-prusik'],
    'Rock Climbing: How to Tie a Prusik Knot',
    'REI',
  ),
  k(
    'C9y8q_o8-6I',
    'en',
    ['knot-prusik'],
    'Abseiling with a prusik',
    'LeadingEdge Mountain',
  ),
  k(
    '0fdOn2futNc',
    'en',
    ['knot-prusik', 'knot-klemheist'],
    'Prusik, Auto Blocks, and Klemheist Break Tests',
    'HowNOT2',
  ),
  k(
    'Z9WRRf5HQVM',
    'fr',
    ['knot-prusik'],
    'Noeud autobloquant: Le prussik',
    'Fredy Cîme',
  ),
  k(
    'whFUyeo5jH4',
    'en',
    ['knot-klemheist'],
    'Rock Climbing: How to Tie a Klemheist Knot',
    'REI',
  ),
  k(
    '6HNCXTWojnI',
    'en',
    ['knot-munter'],
    'Rock Climbing: How to Tie a Munter Hitch',
    'REI',
  ),
  k(
    'FMtt0K4P5D8',
    'en',
    ['knot-munter'],
    'How to Belay with a Munter Hitch',
    'Outdoor Research',
  ),
  k(
    'jNrlCUzkxkA',
    'fr',
    ['knot-munter'],
    "[Tuto'Escalade] Le DEMI CABESTAN - Assurage - Rappel",
    "ArnO'Voyages - Montagne & Vanlife",
  ),
  k(
    '4-si9QS8CYI',
    'en',
    ['knot-mmo'],
    'Tying a Munter Mule Overhand (MMO)',
    'SIET, School for International Expedition Training',
  ),
  k(
    'IlVGIRxD8KE',
    'en',
    ['knot-mmo'],
    'How to tie the Munter Mule Overhand',
    'Over The Edge Rescue',
  ),
  k(
    'gBUIRQQBQwE',
    'fr',
    ['knot-mmo'],
    'Noeud de mule demi cabestan',
    'CORE Escalade',
  ),
  k(
    'arhj2wlWZw4',
    'en',
    ['knot-stopper'],
    'Learn How To Tie A Double Overhand Knot',
    'WhyKnot',
  ),
  k(
    'RLoc2GbLzIE',
    'ar',
    ['knot-stopper'],
    'تعرف علي طريقة عمل العقدة البسيطة المزدوجة و استخداماتها  #كشافة',
    'الكشافة الجوية المصرية بسلطنة عمان',
  ),
  k(
    'a58xEj9EG4c',
    'en',
    ['knot-clove'],
    'Rock Climbing: How to Tie a Clove Hitch',
    'REI',
  ),
  k(
    '0L6tnwtaWUQ',
    'fr',
    ['knot-clove'],
    'Escalade - Fiches Techniques FFME - Nœud de cabestan',
    'FFME',
  ),
  k(
    'Plmvx7ccMT8',
    'fr',
    ['knot-clove'],
    'Le noeud de cabestan sur un mousqueton',
    'Spéléo Mandeure',
  ),
  k(
    'ag2GFSaZ1Lc',
    'ar',
    ['knot-clove'],
    'ربطة الوتد - Clover hitch',
    'Watad Group (مجموعة وتد)',
  ),
  k('FthYZOP9pXo', 'ar', ['knot-clove'], 'عقدة الوتد', 'voice of nature'),
  k(
    'FhFmIKxW4lw',
    'en',
    ['knot-girth'],
    'Rock Climbing: How to Tie a Girth Hitch',
    'REI',
  ),
  k(
    'mWKfGmA3M48',
    'en',
    ['knot-water'],
    'Rock Climbing: How to Tie a Water Knot',
    'REI',
  ),
  k(
    's6HUWt25LQU',
    'en',
    ['knot-water'],
    'How to Tie and Store a Rescue Webbing Loop',
    'DALE G. PEKEL',
  ),
  k(
    'Jj42B8eCOzc',
    'en',
    ['knot-bowline'],
    "Don't Kill Yourself Climbing: The Bowline With Yosemite Finish (Yosemite Bowline)",
    'WhyKnot',
  ),
  k('uzBeK6bRD1g', 'fr', ['knot-bowline'], 'Noeud de Chaise', '66Dauphin'),
  k(
    'oNGiVAv9goM',
    'ar',
    ['knot-bowline'],
    'عقدة "الكرسي" بطريقة سهلة و بسيطة /الحلقة 03',
    'ZIK DZ',
  ),
  k(
    '2Ssa22v4fxE',
    'en',
    ['knot-round-turn', 'knot-half-hitches'],
    'How to tie a Round Turn and Two Half Hitches',
    'Adlard Coles',
  ),
  k('MTVRZUA9iy8', 'en', ['knot-timber'], 'Timber Hitch', 'howtowilderness'),
  k('ulaCv7lz1bI', 'en', ['knot-timber'], 'Timber Hitch', 'arborpod'),
  k(
    'T8dUP_xGa3g',
    'en',
    ['knot-truckers'],
    "How To Tie A Trucker's Hitch",
    'Brandon Nelson',
  ),
  // ----------------------------------------------- more knots --
  k(
    'ZQFG4gt_7fI',
    'en',
    ['knot-bunny-ears'],
    'How to Tie the Double Figure 8 Loop (Bunny Ears Knot)',
    'Knotspedia',
  ),
  k(
    'S07o60ZOo00',
    'en',
    ['knot-bunny-ears'],
    'Double Figure of 8 (Bunny Ears Knot), Level 1',
    'Independent Ropes',
  ),
  k(
    'HlVweLEVaOo',
    'fr',
    ['knot-bunny-ears'],
    'Le noeud de Mickey ou Bunny',
    'Spéléo Mandeure',
  ),
  k(
    '_fOKk1HPjbI',
    'en',
    ['knot-overhand-loop'],
    'Rock Climbing: How to Tie an Overhand Knot On a Bight',
    'REI',
  ),
  k(
    'sW4Yz3JPS9w',
    'en',
    ['knot-overhand-loop'],
    'Learn How To Tie The Overhand Loop Knot',
    'WhyKnot',
  ),
  k(
    'KHMSF6Py8Yc',
    'en',
    ['knot-autoblock'],
    'Rock Climbing: How to Tie an Autoblock Knot',
    'REI',
  ),
  k(
    'xGNypGdP9QM',
    'en',
    ['knot-autoblock'],
    'Climbing tips: French prusik knot (auto block, rappel backup)',
    'Obsession Climbing',
  ),
  k(
    'wjRy_iBRUyk',
    'en',
    ['knot-autoblock', 'knot-prusik', 'knot-klemheist'],
    'How To Tie The Auto-Block, Prusik And Klemheist Friction Hitches',
    'Outdoor Research',
  ),
  k(
    '04iWKJtQEWU',
    'en',
    ['knot-bachmann'],
    'The Bachmann Hitch knot | friction hitch',
    'Wooden Shoes Knots and Climbing',
  ),
  k(
    'rT2GAKGV0d0',
    'en',
    ['knot-bachmann'],
    'How to Tie the Bachmann Hitch (Slide and Grip Knot)',
    'TheKnotsManual',
  ),
  k(
    'pOnH2GRprIc',
    'en',
    ['knot-garda'],
    'How to Tie a Garda Hitch | Climbing Pulley Knot',
    'The Knot Guide',
  ),
  k(
    'hFbvwHUpBng',
    'en',
    ['knot-garda'],
    'Garda Hitch / Alpine Clutch',
    'Icicle',
  ),
  k(
    'x3reZ3NuGaQ',
    'en',
    ['knot-sheet-bend'],
    'How to Tie the Sheet Bend Knot',
    'Howcast',
  ),
  k(
    'Qfwc50zKmW0',
    'en',
    ['knot-sheet-bend'],
    'Easily Connect Two Ropes Together: The Sheet Bend',
    'The Bear Essentials',
  ),
  k(
    '596bhto9RxU',
    'en',
    ['knot-half-hitches'],
    'How to Tie the Two Half Hitches Knot Under 60 SECONDS',
    'Knotspedia',
  ),
  k(
    'HjNr7i-uA0M',
    'en',
    ['knot-half-hitches'],
    'How To Tie Two Half Hitches (Step-By-Step Tutorial)',
    'Helpful DIY',
  ),
  k(
    'OX_kU_jYecU',
    'en',
    ['knot-rolling'],
    'Learn How To Tie A Rolling Hitch Knot - WhyKnot',
    'WhyKnot',
  ),
  k(
    'Tds5Wp71xp0',
    'en',
    ['knot-rolling'],
    'Incredible Camping Knot! - How to tie a Rolling Hitch and WHY.',
    'The Bear Essentials',
  ),
  k(
    'gU7uwiyL8z0',
    'en',
    ['knot-reef'],
    'Tying a Reef Knot',
    'Singapore Resuscitation and First Aid Council (SRFAC)',
  ),
  k('aprfVTaxkk0', 'en', ['knot-reef'], 'How to Tie a Reef Knot', 'Howcast'),
  k(
    'ryraaOw8ND8',
    'ar',
    ['knot-prusik'],
    'Climbing Equipment - Prusik أداة التسلق - البروسك',
    'Beyond Action',
  ),
  // --------------------------------------- pulleys and hauling --
  k(
    'oSMww75Ej6w',
    'en',
    ['haul-pulleys'],
    'Trailhead gear Guide Episode 4 - Petzl Micro Traxion',
    'Trailhead Climbing & Fitness',
  ),
  k(
    'bm2mBb-zsSQ',
    'en',
    ['haul-pulleys'],
    'Technical Rescue with REEVE and TWIN RELEASE pulleys',
    'Petzl Professional',
  ),
  k(
    'Iy0Yeg6pUSE',
    'en',
    ['haul-2to1'],
    'Quick 2:1 Mechanical Advantage',
    'Bartlett Arborist Supply',
  ),
  k('YbARk11WLXc', 'fr', ['haul-2to1'], 'Mouflage simple', 'Secours Vertical'),
  k(
    'CQ3qFmHGNS0',
    'en',
    ['haul-3to1'],
    '3:1 Mechanical Advantage',
    'Ascend Rescue (Ryan Stallings)',
  ),
  k(
    'td-mu4LzO4k',
    'en',
    ['haul-3to1'],
    'Basic Z Rig 3:1 Haul Lift and Lower',
    'Access Techniques',
  ),
  k(
    '4yGzIc4rY2g',
    'fr',
    ['haul-3to1'],
    "Formation mouflage | Sortir une personne d'une crevasse | FFCAM",
    'Association Montagne Labarthe-sur-Lèze',
  ),
  k(
    'kyVLR5lkUhU',
    'ar',
    [
      'haul-pulleys',
      'gear-carabiner',
      'gear-descender',
      'gear-ascender',
      'mix-carabiner-shape',
      'mix-carabiner-gate',
      'mix-quicklink',
      'mix-strength',
      'mix-devices',
      'mix-grabs',
    ],
    'أدوات تسلق الجبال والإنقاذ',
    'Abo Bassam',
  ),
  // -------------------------------------------- how to wear it --
  k(
    'v5WpeMStpf0',
    'en',
    ['gear-harness', 'mix-harness'],
    'How to Put on a Climbing Harness || REI',
    'REI',
  ),
  k(
    'H22IihlTZzg',
    'en',
    ['gear-harness', 'mix-harness'],
    'Putting on a Harness',
    'Mountaineering Ireland',
  ),
  k(
    'zYpHYEd_EsI',
    'fr',
    ['gear-harness', 'mix-harness'],
    'Escalade : comment enfiler un baudrier',
    'Climb Up',
  ),
  k(
    'mc0Ik6VQngw',
    'fr',
    ['gear-harness', 'mix-harness'],
    'METTRE SON BAUDRIER',
    'ETIENNE MONTAGNON',
  ),
  k(
    '2-7nGdswEDk',
    'ar',
    ['gear-harness', 'gear-full-body', 'mix-harness'],
    'طريقة ارتداء حزام الامان',
    'Khalil Zaza',
  ),
  k(
    'xDp8kM2yShc',
    'en',
    ['gear-full-body', 'mix-harness'],
    'How To Properly Don A Full Body Harness - Guardian Fall Protection',
    'Guardian',
  ),
  k(
    'mlmzoBj0IJc',
    'en',
    ['gear-helmet', 'mix-helmets'],
    'How To Fit a Climbing Helmet | Petzl',
    'GO Outdoors TV',
  ),
  k(
    'RDOD9EQp8W0',
    'en',
    ['gear-helmet', 'mix-helmets'],
    'HOW TO adjust your helmet - Vivian Bruchez',
    'Petzl Sport',
  ),
  k(
    'QJPE8sMSfE0',
    'fr',
    ['gear-helmet', 'mix-helmets'],
    "Comment porter un casque d'escalade ?",
    'Minute Forme',
  ),
  k(
    'ikaa2-iWZHE',
    'fr',
    ['gear-lanyard', 'mix-lanyard'],
    'Briefing pour les parcs accrobranche // CLiC-iT ADVENTURE (FR)',
    'CLiC-iT',
  ),
  k(
    'l57ZLBsuV6g',
    'en',
    ['gear-lanyard', 'mix-lanyard'],
    'SMART BELAY (EN) | EDELRID',
    'EDELRID',
  ),
  k(
    '_e0fzh6nCNg',
    'en',
    ['gear-lanyard', 'mix-lanyard'],
    'Saferoller® Belay by Kanopeo - Passive safety for aerial adventure park - Permanent/Carabiner',
    'Claude Rey',
  ),
  k(
    'LDvRtFD_hjU',
    'en',
    ['gear-gloves'],
    'GLOROS T1: Gloves for technical rescue operations',
    'Rosenbauer Group',
  ),
  // ------------------------------------------ gear and devices --
  k(
    'VKZ5AUPGmbk',
    'en',
    [
      'gear-carabiner',
      'mix-carabiner-shape',
      'mix-carabiner-gate',
      'mix-quicklink',
      'mix-strength',
    ],
    'What Are the Different Types of Carabiners? || REI',
    'REI',
  ),
  k(
    'iMoispjW46k',
    'en',
    [
      'gear-carabiner',
      'mix-carabiner-shape',
      'mix-carabiner-gate',
      'mix-quicklink',
      'mix-strength',
    ],
    'HOW TO choose the right carabiner',
    'Petzl Professional',
  ),
  k(
    'YM06IQPObgI',
    'fr',
    [
      'gear-carabiner',
      'mix-carabiner-shape',
      'mix-carabiner-gate',
      'mix-quicklink',
      'mix-strength',
    ],
    'Le choix -pas si simple- des mousquetons | Matos Vertical #31',
    'EpicTV Relais Vertical',
  ),
  k(
    'iaiPy0sJBVE',
    'en',
    ['gear-descender', 'mix-devices'],
    "I'D - Self-braking descender for rescue with anti-panic function - Petzl",
    'Petzl Professional',
  ),
  k(
    'fljfvqEJKSE',
    'en',
    ['gear-descender', 'mix-devices'],
    "How-To: Rig Petzl ID's Descender",
    'GME Supply',
  ),
  k(
    'dqrskjKwTfE',
    'en',
    ['gear-descender', 'mix-devices'],
    'HOW TO belay with GRIGRI',
    'Petzl Sport',
  ),
  k(
    '5v5aDbVdx_I',
    'en',
    ['gear-ascender', 'mix-grabs'],
    'The Rope Access Ascender - The Rope Access Gear Explained Series',
    'The Rope Access Channel',
  ),
  k(
    'S4DCwrmhh60',
    'en',
    ['gear-ascender', 'mix-grabs'],
    'How to Ascend a Rope with a GriGri and an Ascender',
    'Western Mountain Rescue Team',
  ),
  k(
    'GlhrBC-woa4',
    'en',
    ['gear-autobelay'],
    'Indoor climbing skills: how to use an auto belay',
    'BMC TV',
  ),
  k(
    'PJdE8Ui2eno',
    'en',
    ['gear-autobelay'],
    'How to Use an Auto-Belay Device | Rock Climbing',
    'Howcast',
  ),
  k(
    '6FGVIonXq2o',
    'en',
    ['gear-autobelay'],
    'TRUBLUE Climber Orientation',
    'TruBlue Technologies',
  ),
  k(
    'dFd-la46Adg',
    'en',
    ['gear-mats'],
    'Bouldering: 3. Boulder Pad Placement and Spotting | Climbing Tech Tips',
    'Climbing Tech Tips',
  ),
  k(
    'tQUSfdGhY4c',
    'en',
    ['gear-mats'],
    'Spotting and Crash Pads for Bouldering and Rock Climbing',
    'VIDEORACLES',
  ),
  k(
    'cdaiZnV-7iw',
    'en',
    ['gear-slings', 'mix-slings'],
    'Ultra Slings - Fast and Easy Rigging Slings - TreeStuff.com',
    'TreeStuffdotcom',
  ),
  k(
    '1AxF_0S7BTY',
    'en',
    ['mix-rope'],
    'The Essential Guide for Every Climber (Dynamic vs Static Ropes)',
    'Outside TV',
  ),
  k(
    'xLi_YH_Bqds',
    'en',
    ['mix-rope'],
    'What is Static Rope - Knot & Rope Supply',
    'Knot & Rope Supply',
  ),
  // ------------------------------------------- climbing wall --
  v(
    'nREPcYSZeYQ',
    'en',
    'wall',
    'Holds 101 - Climbing for beginners',
    'Bouldering Bobat',
  ),
  v(
    'KYmkiMTC0Io',
    'en',
    'wall',
    'How to Install T-Nuts for a Rock Climbing Wall, for Bolt On Climbing Holds',
    'Atomik Climbing Holds',
  ),
  v(
    'ySyWuDsyzt8',
    'en',
    'wall',
    'How to attach climbing hold to a plywood wall',
    'Uncarved Block Climbing Holds',
  ),
  v(
    'YHxPZR-y1-M',
    'en',
    'wall',
    'DIY Bouldering Gym: Step-by-Step Guide on Building Your Own Climbing Wall',
    'Escape Climbing',
  ),
  v(
    'uUhy1KoZwXw',
    'en',
    'wall',
    'How to Build a Climbing Gym',
    'Touchstone Climbing',
  ),
  v(
    'KN-PhMkRON4',
    'en',
    'wall',
    'Building a Rock Climbing Wall',
    'YellowDogs World',
  ),
  v(
    'bbFe4lyRd2w',
    'en',
    'wall',
    'Route Setting 101: How to Set Boulder Problems on a Home Wall',
    'Climb Fit',
  ),
  v(
    'HivNKaV4T4A',
    'en',
    'wall',
    'Route Setting Masterclass | Lattice Training',
    'Lattice Training',
  ),
  v(
    'e8QWUO43v_Y',
    'en',
    'wall',
    'How to use an auto belay',
    'Deutscher Alpenverein (DAV)',
  ),
  v(
    'S484tvmLvjM',
    'fr',
    'wall',
    "LES PRISES D'ESCALADE POUR LES NULS !",
    'Côté Bloc',
  ),
  v(
    'QIWgkH2STEI',
    'fr',
    'wall',
    'Découvrir les différentes prises en escalade',
    'Minute Forme',
  ),
  v(
    'l7tmlJ0q8yM',
    'fr',
    'wall',
    "Fabriquer un mur d'escalade pour enfant soi-même | Une brique dans le ventre",
    'RTBF',
  ),
];

/** Videos that show a knot. */
export function tutorialsForKnot(knotId: string): Tutorial[] {
  return TUTORIALS.filter((t) => t.knotIds.includes(knotId));
}

/** Videos that go with a safety guide. */
export function tutorialsForGuide(guideId: string): Tutorial[] {
  return TUTORIALS.filter((t) => t.guideIds.includes(guideId));
}

/** Videos that show a library item. */
export function tutorialsForItem(itemId: string): Tutorial[] {
  return TUTORIALS.filter((t) => t.itemIds.includes(itemId));
}

/**
 * The videos to show: one topic (or all), the reader's language first, then
 * the others, keeping the list's order within each.
 */
export function tutorialsFor(
  topic: TutorialTopic | null,
  lang: Lang,
  only: Lang | null = null,
): Tutorial[] {
  const list = TUTORIALS.filter(
    (t) =>
      (topic === null || t.topic === topic) &&
      (only === null || t.lang === only),
  );
  return [
    ...list.filter((t) => t.lang === lang),
    ...list.filter((t) => t.lang !== lang),
  ];
}

/** A watch link, and the privacy-enhanced player's address. */
export function youtubeWatchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
}

export function youtubeEmbedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`;
}
