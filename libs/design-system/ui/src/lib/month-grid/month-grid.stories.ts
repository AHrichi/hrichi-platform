import {
  componentWrapperDecorator,
  type Meta,
  type StoryObj,
} from '@storybook/angular-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { MonthGrid } from './month-grid';
import type { MonthItem } from './month-layout';

/**
 * A month of days with what happens on them: bars across the days they
 * last, and "+2" for what doesn't fit. On a phone the bars become thin
 * lines. The page lists the chosen day beside it, so nothing is only
 * reachable with a mouse.
 */
const meta: Meta<MonthGrid> = {
  title: 'Display/Month grid',
  component: MonthGrid,
  args: {
    month: '2026-12',
    label: 'December 2026',
    today: '2026-12-23',
    selected: '2026-12-26',
    locale: 'en-GB',
    lanes: 3,
    startsOn: 1,
    dayLabel: (day: string, items: readonly MonthItem[]) =>
      `${day}, ${items.map((i) => i.label).join(', ') || 'nothing planned'}`,
    itemChosen: fn(),
    moved: fn(),
    items: [
      {
        id: 'camp',
        start: '2026-12-26',
        end: '2026-12-28',
        label: 'A night under the palms',
        tone: 'success',
        movable: true,
      },
      {
        id: 'film',
        start: '2026-12-30',
        end: '2026-12-30',
        time: '20:30',
        label: 'Open-air cinema',
        tone: 'accent',
        movable: true,
      },
      {
        id: 'school',
        start: '2026-12-10',
        end: '2026-12-10',
        time: '09:30',
        label: 'Secondary school, 28 people',
        tone: 'info',
      },
      {
        id: 'family',
        start: '2026-12-26',
        end: '2026-12-26',
        label: 'A family asks to come',
        tone: 'info',
        tentative: true,
      },
      {
        id: 'works',
        start: '2026-12-14',
        end: '2026-12-17',
        label: 'Zipline inspection',
        tone: 'neutral',
      },
      {
        id: 'open',
        start: '2026-12-20',
        end: '2026-12-20',
        time: '10:00',
        label: 'Open day',
        tone: 'special',
      },
      {
        id: 'off',
        start: '2026-12-05',
        end: '2026-12-05',
        time: '18:00',
        label: 'Concert',
        tone: 'warning',
        cancelled: true,
      },
    ],
  },
};
export default meta;

type Story = StoryObj<MonthGrid>;

export const Month: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const day = canvas.getByRole('button', { name: /^2026-12-26/ });
    day.focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(
      canvas.getByRole('button', { name: /^2027-01-02/ }),
    ).toHaveFocus();
    await userEvent.keyboard('{PageUp}');
    await expect(day.ownerDocument.activeElement).toHaveAttribute(
      'data-day',
      '2026-12-02',
    );
  },
};

/** The same month where a phone would show it: lines, not names. */
export const OnAPhone: Story = {
  decorators: [
    componentWrapperDecorator(
      (story) => `<div style="max-inline-size: 20rem">${story}</div>`,
    ),
  ],
};

/** More than fits, long names, closed days, and things from month to month. */
export const Crowded: Story = {
  args: {
    shaded: new Set(['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']),
    items: [
      {
        id: 'season',
        start: '2026-11-20',
        end: '2027-01-15',
        label: 'Winter market with a name far too long for one week of days',
        tone: 'warning',
      },
      ...Array.from({ length: 7 }, (_, i) => ({
        id: `day-${i}`,
        start: '2026-12-16',
        end: '2026-12-16',
        time: `${String(9 + i * 2).padStart(2, '0')}:00`,
        label: `Group number ${i + 1} of the day`,
        tone: 'info' as const,
      })),
      {
        id: 'camp-1',
        start: '2026-12-18',
        end: '2026-12-20',
        label: 'First camp',
        tone: 'success',
      },
      {
        id: 'camp-2',
        start: '2026-12-19',
        end: '2026-12-22',
        label: 'Second camp, over two weeks',
        tone: 'success',
      },
      {
        id: 'tentative',
        start: '2026-12-31',
        end: '2027-01-02',
        label: 'New Year’s camp, not confirmed',
        tone: 'success',
        tentative: true,
      },
    ],
  },
};

/** Six weeks, and nothing planned. */
export const Empty: Story = {
  args: {
    month: '2027-05',
    label: 'May 2027',
    today: null,
    selected: null,
    items: [],
  },
};

/** Right to left: the week starts on the right, and so do the arrows. */
export const Arabic: Story = {
  args: { locale: 'ar-u-nu-latn', label: 'ديسمبر 2026' },
  decorators: [
    componentWrapperDecorator((story) => `<div dir="rtl">${story}</div>`),
  ],
};
