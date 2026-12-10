import {
  componentWrapperDecorator,
  type Meta,
  type StoryObj,
} from '@storybook/angular-vite';
import { expect, within } from 'storybook/test';
import { BubbleLevel } from './bubble-level';

/**
 * A round spirit level for a reading from the phone's motion sensor. The
 * bubble drifts toward the raised side and turns green once level.
 */
const meta: Meta<BubbleLevel> = {
  title: 'Display/Bubble level',
  component: BubbleLevel,
  decorators: [
    componentWrapperDecorator(
      (story) => `<div style="max-inline-size: 12rem">${story}</div>`,
    ),
  ],
  args: {
    label: 'Level',
    along: 2.4,
    across: -1.2,
    range: 10,
    tolerance: 0.5,
    valueText: 'along 2.4°, across −1.2°',
  },
};
export default meta;

type Story = StoryObj<BubbleLevel>;

export const Tilted: Story = {
  play: async ({ canvasElement }) => {
    const level = within(canvasElement).getByRole('img', {
      name: 'Level: along 2.4°, across −1.2°',
    });
    await expect(level).not.toHaveClass('is-level');
  },
};

/** Within the tolerance on both axes. */
export const Level: Story = {
  args: { along: 0.2, across: -0.1, valueText: 'along 0.2°, across −0.1°' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('img')).toHaveClass(
      'is-level',
    );
  },
};

/** Past the range, the bubble rests on the rim. */
export const OffTheScale: Story = {
  args: { along: -25, across: 0, valueText: 'along −25°' },
};
