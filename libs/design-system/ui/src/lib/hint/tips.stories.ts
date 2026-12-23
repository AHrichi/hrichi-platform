import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Tips } from './tips';

/**
 * One on the page: every button that shows only an icon then shows its name
 * on hover and on keyboard focus. The name is its `aria-label`.
 */
const meta: Meta<Tips> = {
  title: 'Feedback/Tips',
  component: Tips,
  render: () => ({
    template: `<div style="padding: 4rem">
      <button type="button" aria-label="Previous month" style="inline-size:2.75rem;block-size:2.75rem">‹</button>
      <button type="button" aria-label="Next month" style="inline-size:2.75rem;block-size:2.75rem">›</button>
      <ah-tips /></div>`,
  }),
};
export default meta;

export const OnFocus: StoryObj<Tips> = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await userEvent.tab();
    await expect(
      canvas.getByRole('button', { name: 'Next month' }),
    ).toHaveFocus();
    await expect(canvas.getByText('Next month')).toBeInTheDocument();
  },
};
