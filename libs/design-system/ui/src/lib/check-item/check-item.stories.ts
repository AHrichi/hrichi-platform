import type { Meta, StoryObj } from '@storybook/angular-vite';
import { CheckItem } from './check-item';

const meta: Meta<CheckItem> = {
  title: 'Forms/Check item',
  component: CheckItem,
  args: {
    label: 'Harness on, buckles doubled back',
    hint: 'Check each other’s before going up',
    checked: false,
    disabled: false,
  },
  render: (args) => ({
    props: args,
    template: `
      <div style="max-inline-size: 26rem">
        <ah-check-item [label]="label" [hint]="hint" [checked]="checked" (changed)="checked = $event" [disabled]="disabled" />
      </div>
    `,
  }),
};
export default meta;

export const Open: StoryObj<CheckItem> = {};
export const Ticked: StoryObj<CheckItem> = { args: { checked: true } };
export const Disabled: StoryObj<CheckItem> = {
  args: { disabled: true, hint: undefined },
};
