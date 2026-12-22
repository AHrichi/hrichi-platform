import { Component, input } from '@angular/core';
import type { Meta, StoryObj } from '@storybook/angular-vite';
import { FoldSection } from '../fold-section/fold-section';
import { FixAt } from './fix-at';
import { FixList } from './fix-list';
import { type AhFixItem, FixLocator } from './fix-locator';

/**
 * "Show me the fix" (ADR-0047): a page provides FixLocator, tags its fields
 * with [ahFixAt] and lists its problems with ah-fix-list. A tap on a line
 * opens the fold, scrolls to the field, focuses it, makes it glow and says
 * what to add. Typing in the field ends the glow.
 */
@Component({
  selector: 'ah-fix-demo',
  imports: [FixAt, FixList, FoldSection],
  providers: [FixLocator],
  template: `
    <div style="display: grid; gap: 1rem; max-inline-size: 36rem">
      <ah-fix-list heading="To fix before publishing" [items]="items()" />
      <ah-fold-section heading="Open day" [open]="false">
        <div style="display: grid; gap: .75rem">
          <label ahFixAt="openDay.day" style="display: grid">
            Date <input type="date" />
          </label>
          <div ahFixAt="openDay.to" style="display: flex; gap: .5rem">
            <label>From <input type="time" value="18:00" /></label>
            <label
              >To <input type="time" value="17:00" aria-invalid="true"
            /></label>
          </div>
        </div>
      </ah-fold-section>
      <ah-fold-section heading="Texts" [open]="false">
        <label ahFixAt="texts.title.ar" style="display: grid">
          Title (Arabic) <input dir="rtl" />
        </label>
      </ah-fold-section>
    </div>
  `,
})
class FixDemo {
  readonly items = input<readonly AhFixItem[]>([]);
}

const meta: Meta<FixDemo> = {
  title: 'Feedback/Show me the fix',
  component: FixDemo,
  args: {
    items: [
      {
        path: 'openDay.to',
        where: 'Open day · Times',
        what: 'The end must come after the start.',
      },
      {
        path: 'openDay.day',
        where: 'Open day · Date',
        what: 'Pick the day of the open day.',
      },
      {
        path: 'texts.title.ar',
        where: 'Texts · Title · Arabic',
        what: 'Write it in Arabic.',
      },
    ],
  },
};
export default meta;

export const ThreeToFix: StoryObj<FixDemo> = {};
export const ManyToFix: StoryObj<FixDemo> = {
  args: {
    items: Array.from({ length: 9 }, (_, i) => ({
      path: 'texts.title.ar',
      where: `Texts · Line ${i + 1} · Arabic`,
      what: 'Write it in Arabic.',
    })),
  },
};
