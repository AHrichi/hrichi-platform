import {
  componentWrapperDecorator,
  type Meta,
  type StoryObj,
} from '@storybook/angular-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { RouteMap, type RouteLine } from './route-map';

const SAILING: readonly RouteLine[] = [
  {
    id: 'shore',
    label: 'On the shore',
    mark: '1',
    note: 'April · 12 h',
    color: 'var(--color-data-1)',
    stops: [
      { id: 'knots', label: 'Knots', mark: '1', note: '3 h', state: 'done' },
      {
        id: 'wind',
        label: 'Reading the wind',
        mark: '2',
        note: '2 of 4 h',
        state: 'current',
        progress: 0.5,
      },
      {
        id: 'rules',
        label: 'Right of way',
        mark: '3',
        note: '5 h',
        state: 'waiting',
      },
      {
        id: 'theory',
        label: 'Theory test',
        mark: 'A',
        note: '30 April',
        state: 'waiting',
        kind: 'gate',
      },
    ],
  },
  {
    id: 'harbour',
    label: 'In the harbour',
    mark: '2',
    note: 'May · 20 h',
    color: 'var(--color-data-3)',
    stops: [
      {
        id: 'steer',
        label: 'Steering',
        mark: '4',
        note: '1 of 8 h',
        state: 'started',
        progress: 0.12,
        needs: ['wind'],
      },
      {
        id: 'moor',
        label: 'Mooring',
        mark: '5',
        note: '6 h',
        state: 'waiting',
        needs: ['knots', 'steer'],
      },
      {
        id: 'berth',
        label: 'In and out alone',
        mark: 'B',
        note: '31 May',
        state: 'waiting',
        kind: 'gate',
      },
    ],
  },
  {
    id: 'sea',
    label: 'At sea',
    mark: '3',
    note: 'June · 30 h',
    color: 'var(--color-data-5)',
    stops: [
      {
        id: 'tack',
        label: 'Tacking and gybing',
        mark: '6',
        note: '10 h',
        state: 'waiting',
        needs: ['wind', 'steer'],
      },
      {
        id: 'reef',
        label: 'Reefing',
        mark: '7',
        note: '6 h',
        state: 'waiting',
        needs: ['knots', 'tack'],
      },
      {
        id: 'cross',
        label: 'First crossing',
        mark: '8',
        note: '14 h',
        state: 'waiting',
        needs: ['rules', 'moor', 'reef'],
      },
      {
        id: 'licence',
        label: 'Licence',
        mark: 'C',
        note: '30 June',
        state: 'waiting',
        kind: 'gate',
      },
    ],
  },
];

/**
 * A plan as a metro map: a line for each stage, a station for each step, a
 * gate at each line's end. The thin lines show what a step builds on and
 * what it opens; choose a station to light up its own.
 */
const meta: Meta<RouteMap> = {
  title: 'Display/Route map',
  component: RouteMap,
  args: { label: 'Learning to sail', lines: SAILING, start: 'wind' },
  render: (args) => ({
    props: args,
    template: `<ah-route-map [label]="label" [lines]="lines" [start]="start" [(selected)]="selected">
      <ng-template let-id>
        <p style="margin: 0; padding: var(--space-4); border-radius: var(--radius-lg); background: var(--color-bg-surface)">
          Everything about <strong>{{ id }}</strong> goes here.
        </p>
      </ng-template>
    </ah-route-map>`,
  }),
};
export default meta;

type Story = StoryObj<RouteMap>;

/** Wide: the lines side by side, and the details beside them. */
export const Wide: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const station = canvas.getByRole('button', { name: /First crossing/ });
    await expect(station).toHaveAccessibleDescription(
      'Builds on: Right of way, Mooring, Reefing.',
    );
    await userEvent.click(station);
    await expect(station).toHaveAttribute('aria-expanded', 'true');
    // Its three lines stand out from the others.
    await waitFor(() =>
      expect(canvasElement.querySelectorAll('.loud.is-need')).toHaveLength(3),
    );
  },
};

/** Narrow: one line from top to bottom; the details open in place. */
export const Narrow: Story = {
  decorators: [
    componentWrapperDecorator(
      (story) => `<div style="max-inline-size: 21rem">${story}</div>`,
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText(/Everything about/)).toBeNull();
    const station = canvas.getByRole('button', { name: /Steering/ });
    await userEvent.click(station);
    await expect(canvas.getByText(/Everything about/)).toBeVisible();
    await userEvent.click(station);
    await expect(canvas.queryByText(/Everything about/)).toBeNull();
  },
};

/** Right to left, the route runs the other way. */
export const RightToLeft: Story = {
  decorators: [
    componentWrapperDecorator((story) => `<div dir="rtl">${story}</div>`),
  ],
};
