import type { Meta, StoryObj } from '@storybook/angular-vite';
import { Switch } from './switch';

const meta: Meta<Switch> = {
  title: 'Forms/Switch',
  component: Switch,
  args: {
    label: 'Clear failed checks',
    hint: 'Reopens an activity once the fault is fixed',
    checked: false,
    disabled: false,
  },
  render: (args) => ({
    props: args,
    template: `
      <div style="max-inline-size: 26rem">
        <ah-switch [label]="label" [hint]="hint" [checked]="checked" (changed)="checked = $event" [disabled]="disabled" />
      </div>
    `,
  }),
};
export default meta;

export const Off: StoryObj<Switch> = {};
export const On: StoryObj<Switch> = { args: { checked: true } };
export const Locked: StoryObj<Switch> = {
  args: { checked: true, disabled: true, hint: 'The owner always keeps it' },
};
