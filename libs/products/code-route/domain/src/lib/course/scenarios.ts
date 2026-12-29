import type { SignCode } from '../signs/signs';
import type { CrossingCar } from './priority';

export type CarColour = 'green' | 'blue' | 'red' | 'white' | 'orange';

export interface ScenarioCar extends CrossingCar {
  readonly colour: CarColour;
  /** What stands in front of this driver, drawn on their arm. */
  readonly sign?: SignCode;
  readonly light?: 'green' | 'flashing';
}

/** One of the course's worked crossroads. The order is never stored. */
export interface Scenario {
  readonly id: string;
  readonly title: string;
  readonly layout: 'crossroads' | 'roundabout' | 'track';
  readonly cars: readonly ScenarioCar[];
  readonly why: string;
}

export const SCENARIOS: readonly Scenario[] = [
  {
    id: 'ch5-ps1',
    title: 'تقاطع بدون إشارات',
    layout: 'crossroads',
    cars: [
      {
        id: '1',
        colour: 'green',
        from: 'north',
        movement: 'straight',
        control: 'none',
      },
      {
        id: '2',
        colour: 'blue',
        from: 'east',
        movement: 'straight',
        control: 'none',
      },
      {
        id: '3',
        colour: 'red',
        from: 'south',
        movement: 'straight',
        control: 'none',
      },
    ],
    why: 'القاعدة: أولوية اليمين. تمر الخضراء (1) أولاً، ثم الزرقاء (2)، ثم الحمراء (3).',
  },
  {
    id: 'ch5-ps2',
    title: 'دوران لليسار (تداخل 3 سيارات)',
    layout: 'crossroads',
    cars: [
      {
        id: '1',
        colour: 'blue',
        from: 'south',
        movement: 'left',
        control: 'none',
      },
      {
        id: '2',
        colour: 'white',
        from: 'north',
        movement: 'straight',
        control: 'none',
      },
      {
        id: '3',
        colour: 'red',
        from: 'west',
        movement: 'straight',
        control: 'none',
      },
    ],
    why: 'الزرقاء (1) متجهة لليسار: تتقدم لوسط المفترق وتتوقف لفسح المجال للبيضاء المقابلة، فيفرغ يمين الحمراء. البيضاء على يمينها الحمراء فتتركها تمر. الترتيب: الحمراء (3)، البيضاء (2)، الزرقاء (1) أخيراً.',
  },
  {
    id: 'ch5-ps3',
    title: 'علامة قف (STOP)',
    layout: 'crossroads',
    cars: [
      {
        id: '1',
        colour: 'blue',
        from: 'west',
        movement: 'straight',
        control: 'none',
      },
      {
        id: '2',
        colour: 'red',
        from: 'south',
        movement: 'straight',
        control: 'stop',
        sign: 'ab4',
      },
    ],
    why: 'الحمراء (2) تتوقف وجوباً عند الخط وتمرر الزرقاء (1).',
  },
  {
    id: 'ch5-ps4',
    title: 'الخروج من مسلك ترابي',
    layout: 'track',
    cars: [
      {
        id: '1',
        colour: 'blue',
        from: 'south',
        movement: 'straight',
        control: 'none',
      },
      {
        id: '2',
        colour: 'orange',
        from: 'east',
        movement: 'left',
        control: 'track',
      },
    ],
    why: 'البرتقالية (2) تخرج من مسلك غير معبد، فتفقد الأولوية لليمين وتمرر الزرقاء (1).',
  },
  {
    id: 'ch5-ps5',
    title: 'مفترق دوراني (أولوية لليسار)',
    layout: 'roundabout',
    cars: [
      {
        id: '1',
        colour: 'blue',
        from: 'west',
        movement: 'straight',
        control: 'in-roundabout',
      },
      {
        id: '2',
        colour: 'red',
        from: 'south',
        movement: 'straight',
        control: 'roundabout',
        sign: 'ab25',
      },
    ],
    why: 'الزرقاء (1) داخل المفترق تمر قبل الحمراء (2).',
  },
  {
    id: 'ch5-ps6',
    title: 'تضارب الإشارات (أخضر وقف)',
    layout: 'crossroads',
    cars: [
      {
        id: '1',
        colour: 'blue',
        from: 'south',
        movement: 'straight',
        control: 'green',
        sign: 'ab4',
        light: 'green',
      },
    ],
    why: 'الضوء الأخضر يلغي علامة قف. السيارة تمر دون توقف.',
  },
  {
    id: 'ch5-ps7',
    title: 'برتقالي رفّاف وعلامة',
    layout: 'crossroads',
    cars: [
      {
        id: '1',
        colour: 'blue',
        from: 'west',
        movement: 'straight',
        control: 'none',
      },
      {
        id: '2',
        colour: 'red',
        from: 'south',
        movement: 'straight',
        control: 'yield',
        sign: 'ab3a',
        light: 'flashing',
      },
    ],
    why: 'الضوء يومض، فنطبق العلامة. الحمراء (2) تفسح المجال للزرقاء (1).',
  },
  {
    id: 'ch5-ps8',
    title: 'عربة إسعاف متدخلة',
    layout: 'crossroads',
    cars: [
      {
        id: '1',
        colour: 'white',
        from: 'west',
        movement: 'straight',
        control: 'emergency',
      },
      {
        id: '2',
        colour: 'red',
        from: 'south',
        movement: 'straight',
        control: 'none',
      },
    ],
    why: 'الإسعاف (1) يمر أولاً في كل الحالات وعلى الحمراء (2) التوقف.',
  },
  {
    id: 'ch5-ps9',
    title: 'تقاطع مع علامة X',
    layout: 'crossroads',
    cars: [
      {
        id: '1',
        colour: 'blue',
        from: 'west',
        movement: 'straight',
        control: 'right-hand',
      },
      {
        id: '2',
        colour: 'red',
        from: 'south',
        movement: 'straight',
        control: 'right-hand',
        sign: 'ab1',
      },
    ],
    why: 'علامة X تعني تطبيق الأولوية لليمين. الحمراء (2) على يمين الزرقاء (1)، فتمر الحمراء أولاً ثم الزرقاء.',
  },
];
