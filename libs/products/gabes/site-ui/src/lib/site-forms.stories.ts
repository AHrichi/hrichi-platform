import {
  type Meta,
  moduleMetadata,
  type StoryObj,
} from '@storybook/angular-vite';
import { GsChoiceGroup } from './choice-group/choice-group';
import { GsNumberStepper } from './number-stepper/number-stepper';
import { GsStepCard } from './step-card/step-card';
import { GsToggleChips } from './toggle-chips/toggle-chips';

/**
 * The public website is light only (paper and night ink), whatever the
 * Storybook's theme, so every story sits on the site's paper.
 */
const wrap = (inner: string, width = '36rem', dir = 'ltr') =>
  `<div data-look="gabes" dir="${dir}" style="padding: 1.25rem; background: var(--color-paper-100); color: var(--color-dusk-800); display: grid; gap: 1.25rem; max-inline-size: ${width}; font-family: var(--font-family-sans, system-ui);">${inner}</div>`;

const SLOTS = [
  { value: 'morning', label: 'Matin' },
  { value: 'afternoon', label: 'Après-midi' },
  { value: 'evening', label: 'Soirée' },
  { value: 'any', label: 'Peu importe' },
];

const ACTIVITIES = [
  { value: 'tree', label: 'Accrobranche' },
  { value: 'zip', label: 'Tyrolienne' },
  { value: 'climb', label: 'Escalade' },
  { value: 'paintball', label: 'Paintball' },
  { value: 'archery', label: 'Tir à l’arc' },
  { value: 'golf', label: 'Mini-golf' },
];

const meta: Meta = {
  title: 'Gabes Adventure/Site forms',
  decorators: [
    moduleMetadata({
      imports: [GsStepCard, GsNumberStepper, GsChoiceGroup, GsToggleChips],
    }),
  ],
};
export default meta;

type Story = StoryObj;

export const NumberStepper: Story = {
  render: () => ({
    props: { people: 2, places: 1, wrong: 0 },
    template: wrap(`
      <gs-number-stepper label="Nombre de personnes" decreaseLabel="Une personne de moins" increaseLabel="Une personne de plus" [max]="500" [(value)]="people" />
      <gs-number-stepper label="Combien de personnes, vous compris ?" decreaseLabel="Une personne de moins" increaseLabel="Une personne de plus" [max]="6" hint="Jusqu’à 6 par inscription." [(value)]="places" />
      <gs-number-stepper label="Nombre de personnes" decreaseLabel="Une personne de moins" increaseLabel="Une personne de plus" error="Indiquez combien vous serez (1 à 500)." [(value)]="wrong" />`),
  }),
};

export const ChoiceGroup: Story = {
  render: () => ({
    props: {
      slots: SLOTS,
      slot: 'any',
      three: SLOTS.slice(0, 3),
      when: 'morning',
    },
    template: wrap(`
      <gs-choice-group label="Moment de la journée" [options]="slots" [(value)]="slot" />
      <gs-choice-group label="Trois choix" [options]="three" [(value)]="when" />`),
  }),
};

/** On a phone, four choices make two even rows instead of three and one. */
export const ChoiceGroupOnAPhone: Story = {
  render: () => ({
    props: { slots: SLOTS, slot: 'any' },
    template: wrap(
      `<gs-choice-group label="Moment de la journée" [options]="slots" [(value)]="slot" />`,
      '20rem',
    ),
  }),
};

export const ToggleChips: Story = {
  render: () => ({
    props: { activities: ACTIVITIES, chosen: ['zip', 'golf'] },
    template: wrap(`
      <gs-toggle-chips label="Pour quelles activités ?" hint="Facultatif : choisissez-en autant que vous voulez." [options]="activities" [(selected)]="chosen" />`),
  }),
};

export const StepCards: Story = {
  render: () => ({
    props: {
      activities: ACTIVITIES,
      chosen: [],
      slots: SLOTS,
      slot: 'any',
      people: 2,
    },
    template: wrap(`
      <gs-step-card [n]="2" title="Pour quelles activités ?">
        <gs-toggle-chips label="Pour quelles activités ?" [hideLabel]="true" hint="Facultatif : choisissez-en autant que vous voulez." [options]="activities" [(selected)]="chosen" />
      </gs-step-card>
      <gs-step-card [n]="3" title="Quand ?" [problem]="true">
        <gs-number-stepper label="Nombre de personnes" decreaseLabel="Une personne de moins" increaseLabel="Une personne de plus" error="Indiquez combien vous serez (1 à 500)." [value]="0" />
        <gs-choice-group label="Moment de la journée" [options]="slots" [(value)]="slot" />
      </gs-step-card>`),
  }),
};

/** The same step in Arabic, right to left, at a phone's width. */
export const StepCardInArabic: Story = {
  render: () => ({
    props: {
      slots: [
        { value: 'morning', label: 'صباحًا' },
        { value: 'afternoon', label: 'بعد الظهر' },
        { value: 'evening', label: 'مساءً' },
        { value: 'any', label: 'لا يهم' },
      ],
      slot: 'evening',
      people: 4,
    },
    template: wrap(
      `<gs-step-card [n]="3" title="متى؟">
        <gs-number-stepper label="عدد الأشخاص" decreaseLabel="شخص أقل" increaseLabel="شخص إضافي" [(value)]="people" />
        <gs-choice-group label="وقت اليوم" [options]="slots" [(value)]="slot" />
      </gs-step-card>`,
      '22rem',
      'rtl',
    ),
  }),
};
