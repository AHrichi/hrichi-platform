import {
  componentWrapperDecorator,
  type Meta,
  type StoryObj,
} from '@storybook/angular-vite';
import { expect, userEvent, within } from 'storybook/test';
import { FilterChips } from './filter-chips';

/**
 * What a page shows, one chip per kind: on by default, a tap leaves it out.
 * The colours are the page's own, so the row is the key too.
 */
const meta: Meta<FilterChips> = {
  title: 'Forms/Filter chips',
  component: FilterChips,
  args: {
    label: 'Show',
    chips: [
      { value: 'film', label: 'Movie nights', tone: 'accent' },
      { value: 'camp', label: 'Camps', tone: 'success' },
      { value: 'visit', label: 'Bookings', tone: 'info' },
      { value: 'event', label: 'Events', tone: 'neutral' },
      { value: 'openday', label: 'Open day', tone: 'special' },
    ],
    value: ['film', 'camp', 'visit', 'openday'],
  },
};
export default meta;

type Story = StoryObj<FilterChips>;

export const Kinds: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const events = canvas.getByRole('button', { name: 'Events' });
    await expect(events).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(events);
    await expect(events).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(events);
    events.blur();
  },
};

/** Narrow: the row scrolls, and shows there is more. */
export const OnAPhone: Story = {
  decorators: [
    componentWrapperDecorator(
      (story) => `<div style="max-inline-size: 20rem">${story}</div>`,
    ),
  ],
};
