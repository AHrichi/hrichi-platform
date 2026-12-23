import {
  type Meta,
  moduleMetadata,
  type StoryObj,
} from '@storybook/angular-vite';
import { expect } from 'storybook/test';
import { AhNumberField } from './number-field';

/**
 * Fields side by side: put `ah-field-row` on the grid that holds them. The
 * labels end on one line, the boxes start on the next and the notes come
 * under those, so a label on two lines or a note under one field never
 * pushes its neighbour's box. It is a class from the global styles.
 *
 * The grid keeps its own columns. Inside it, each `.field` (a label, its box,
 * then up to four notes) and each `ah-number-field` takes part; a component
 * with a `.field` inside joins with `ah-field-host` on its host.
 * `--field-row-gap` is the space between two rows of fields.
 */
const meta: Meta = {
  title: 'Forms/Fields side by side',
  decorators: [moduleMetadata({ imports: [AhNumberField] })],
};
export default meta;

type Story = StoryObj;

const style = (el: string) =>
  `style="box-sizing: border-box; inline-size: 100%; min-block-size: var(--control-height-md); padding-inline: var(--space-3); border: 1px solid var(--color-border-control); border-radius: var(--radius-sm); background: var(--color-bg-canvas); color: var(--color-text-default); font: inherit" ${el}`;

export const LabelsAndNotes: Story = {
  render: () => ({
    template: `
      <div
        class="ah-field-row"
        style="display: grid; grid-template-columns: repeat(3, minmax(0, 11rem)); gap: var(--space-3)"
      >
        <div class="field">
          <label for="fr-sleep">How many people the site can sleep</label>
          <input ${style('id="fr-sleep" value="32"')} />
        </div>
        <div class="field">
          <label for="fr-phone">Phone</label>
          <input ${style('id="fr-phone"')} />
          <small>We write on WhatsApp.</small>
        </div>
        <ah-number-field label="Hours" unit="h" [value]="8" />
        <div class="field">
          <label for="fr-name">Name</label>
          <input ${style('id="fr-name"')} />
        </div>
      </div>
    `,
  }),
  play: async ({ canvasElement }) => {
    const top = (q: string) =>
      Math.round(
        canvasElement.querySelector(q)?.getBoundingClientRect().top ?? -1,
      );
    // Side by side, whatever the label's length or the note under it.
    await expect(top('#fr-phone')).toBe(top('#fr-sleep'));
    await expect(top('ah-number-field .box')).toBe(top('#fr-sleep'));
    await expect(top('#fr-name')).toBeGreaterThan(top('#fr-sleep') + 60);
  },
};
