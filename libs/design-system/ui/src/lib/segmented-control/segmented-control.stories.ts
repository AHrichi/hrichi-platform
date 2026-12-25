import {
  componentWrapperDecorator,
  type Meta,
  type StoryObj,
} from '@storybook/angular-vite';
import { SegmentedControl } from './segmented-control';

/** A radio group with one tab stop; the arrow keys move and select. */
const meta: Meta<SegmentedControl<string>> = {
  title: 'Navigation/SegmentedControl',
  component: SegmentedControl,
  args: {
    label: 'View this site as',
    value: 'recruiter',
    options: [
      { value: 'recruiter', label: 'Recruiter' },
      { value: 'engineer', label: 'Engineer' },
      { value: 'client', label: 'Client' },
    ],
  },
};
export default meta;

export const Audience: StoryObj<SegmentedControl<string>> = {};
/** With `wrap`, every option stays in view: a second row, no scrolling. */
export const Wrapping: StoryObj<SegmentedControl<string>> = {
  args: {
    label: 'Applications to show',
    value: 'all',
    wrap: true,
    options: [
      { value: 'all', label: 'All 8' },
      { value: 'ready', label: 'To send 1' },
      { value: 'sent', label: 'Sent 3' },
      { value: 'replied', label: 'Replies 2' },
      { value: 'closed', label: 'Closed 2' },
    ],
  },
  decorators: [
    componentWrapperDecorator(
      (story) => `<div style="inline-size: 20rem">${story}</div>`,
    ),
  ],
};
export const SimulationSpeed: StoryObj<SegmentedControl<string>> = {
  args: {
    label: 'Simulation speed',
    value: '1',
    options: [
      { value: '1', label: 'Live' },
      { value: '60', label: '×60' },
      { value: '600', label: '×600' },
    ],
  },
};
