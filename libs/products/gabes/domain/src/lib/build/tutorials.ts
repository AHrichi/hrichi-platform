import type { Lang } from '../models';

/**
 * Video how-tos (ADR-0037): other people's YouTube videos, chosen for the
 * build and checked to exist (2026-12-13, YouTube's oEmbed answered for
 * each). Titles and channels are as YouTube gives them. A video shows how
 * a thing is generally done; the maker's instructions for the exact
 * product, and a real training course for work at height, always win.
 */

export type TutorialTopic =
  'height' | 'rescue' | 'cable' | 'tools' | 'steel' | 'wood' | 'fixing';

export const TUTORIAL_TOPICS: readonly TutorialTopic[] = [
  'height',
  'rescue',
  'cable',
  'tools',
  'steel',
  'wood',
  'fixing',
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
}

function v(
  youtubeId: string,
  lang: Lang,
  topic: TutorialTopic,
  title: string,
  channel: string,
  guideIds: readonly string[] = [],
  itemIds: readonly string[] = [],
): Tutorial {
  return { youtubeId, lang, topic, title, channel, guideIds, itemIds };
}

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
];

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
