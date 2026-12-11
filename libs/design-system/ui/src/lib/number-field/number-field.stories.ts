import {
  componentWrapperDecorator,
  type Meta,
  type StoryObj,
} from '@storybook/angular-vite';
import { expect, userEvent, within } from 'storybook/test';
import { AhNumberField } from './number-field';

/**
 * A number for a field form: type it exactly, or drag the slider on a phone.
 * Empty stays empty (`null`), and a required field shows it is still needed.
 */
const meta: Meta<AhNumberField> = {
  title: 'Forms/Number field',
  component: AhNumberField,
  decorators: [
    componentWrapperDecorator(
      (story) => `<div style="max-inline-size: 18rem">${story}</div>`,
    ),
  ],
  args: {
    label: 'Span between anchors',
    unit: 'm',
    slider: true,
    min: 5,
    max: 120,
    step: 0.5,
    value: 32,
  },
};
export default meta;

type Story = StoryObj<AhNumberField>;

export const WithSlider: Story = {};

/** A datasheet value nobody has entered yet. */
export const Needed: Story = {
  args: {
    label: 'Minimum breaking load',
    unit: 'kN',
    badge: 'Datasheet',
    hint: 'From the cable’s datasheet or certificate.',
    required: true,
    slider: false,
    value: null,
  },
};

export const NotANumber: Story = {
  args: { slider: false },
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole('textbox', {
      name: 'Span between anchors',
    });
    await userEvent.clear(field);
    await userEvent.type(field, '3o');
    await expect(field).toHaveAttribute('aria-invalid', 'true');
  },
};

/** The form's own rules found the value can't be right with the others. */
export const WithProblem: Story = {
  args: {
    label: 'Sag at mid-span',
    value: 16,
    problem: 'At most 15 m: half the span.',
    problemTone: 'error',
  },
};

/** Unusual, not impossible: worth a second look. */
export const WithWarning: Story = {
  args: {
    label: 'Cable weight',
    unit: 'kg/m',
    slider: false,
    value: 4.04,
    problem: 'A 10 mm 6×36 IWRC weighs about 0.4 kg/m: is this kg per 100 m?',
    problemTone: 'warn',
  },
};
