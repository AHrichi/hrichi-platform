import type { Meta, StoryObj } from '@storybook/angular-vite';
import { FoldSection } from './fold-section';

const meta: Meta<FoldSection> = {
  title: 'Layout/FoldSection',
  component: FoldSection,
  argTypes: { level: { control: 'inline-radio', options: [2, 3] } },
  args: { heading: 'Checks before trusting it', level: 2, open: true },
  render: (args) => ({
    props: args,
    template: `
      <ah-fold-section [heading]="heading" [level]="level" [open]="open">
        <span fold-meta>3 to check</span>
        <ul>
          <li>The label says which standard and which type it is.</li>
          <li>It is in the equipment register, inspected and in date.</li>
        </ul>
      </ah-fold-section>
    `,
  }),
};
export default meta;

export const Open: StoryObj<FoldSection> = {};
export const Folded: StoryObj<FoldSection> = { args: { open: false } };
export const Subsection: StoryObj<FoldSection> = {
  args: { level: 3, heading: 'Materials' },
};
