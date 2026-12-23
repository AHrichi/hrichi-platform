import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Hint } from './hint';

/**
 * An "i" next to a word that may need explaining. A tap opens it on a
 * phone, hover does too with a mouse. For help only: what someone must
 * know to go on belongs on the page.
 */
const meta: Meta<Hint> = {
  title: 'Feedback/Hint',
  component: Hint,
  args: {
    label: 'Screening licence: help',
    heading: 'Screening licence',
    text: 'The paper that lets you show this film to the public. Without it, the gate lets nobody in.',
  },
  render: (args) => ({
    props: args,
    template: `<p style="padding-block-start: 8rem">Screening licence
      <ah-hint [label]="label" [heading]="heading" [text]="text" /></p>`,
  }),
};
export default meta;

type Story = StoryObj<Hint>;

export const Closed: Story = {};

export const Open: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', {
      name: 'Screening licence: help',
    });
    await userEvent.click(button);
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByText(/lets you show this film/)).toBeVisible();
  },
};
