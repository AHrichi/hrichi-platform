import { type Meta, type StoryObj } from '@storybook/angular-vite';
import { expect, userEvent, within } from 'storybook/test';
import { ReorderList } from './reorder-list';

/**
 * A list to put in order: drag a row by its handle, press the arrow keys
 * on the handle, or use each row's up and down buttons. Each move is
 * announced to screen readers.
 */
const meta: Meta<ReorderList<string>> = {
  title: 'Forms/Reorder list',
  component: ReorderList,
  args: {
    label: 'Languages on the sign',
    items: ['العربية', 'Français', 'English'],
  },
  render: (args) => ({
    props: args,
    template: `<div style="max-inline-size: 24rem">
      <ah-reorder-list [label]="label" [(items)]="items">
        <ng-template let-item let-i="index">
          <strong>{{ i + 1 }}</strong> {{ item }}
        </ng-template>
      </ah-reorder-list></div>`,
  }),
};
export default meta;

type Story = StoryObj<ReorderList<string>>;

export const Languages: Story = {};

export const MovedWithButtons: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Move down: العربية' }),
    );
    const rows = canvas.getAllByRole('listitem');
    await expect(rows[1]).toHaveTextContent('العربية');
  },
};
