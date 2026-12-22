import type { Meta, StoryObj } from '@storybook/angular-vite';

/**
 * Two link styles for navigation that is not a button. Both are classes from
 * the global styles, so they need no import.
 *
 * - `ah-back-link`: back to the page above. The arrow comes from the style,
 *   so the link's text is only where it goes, and it points the other way in
 *   right-to-left pages. 44 px tall everywhere: it is often the first thing
 *   tapped on a page.
 * - `ah-text-link`: a link that stands on its own line, out of a sentence
 *   (a "see in 3D", "open on YouTube"). 32 px tall, 44 px on touch screens.
 *   A link inside a sentence keeps the plain `a` style.
 */
const meta: Meta = {
  title: 'Actions/Links',
};
export default meta;

type Story = StoryObj;

export const Back: Story = {
  render: () => ({
    template: `<a href="#" class="ah-back-link">Signs</a>`,
  }),
};

export const BackRightToLeft: Story = {
  render: () => ({
    template: `
      <div dir="rtl" lang="ar">
        <a href="#" class="ah-back-link">اللافتات</a>
      </div>
    `,
  }),
};

export const Text: Story = {
  render: () => ({
    template: `
      <div class="ah-stack">
        <a href="#" class="ah-text-link">See it in the park (3D)</a>
        <p>A link <a href="#">inside a sentence</a> keeps the plain style.</p>
      </div>
    `,
  }),
};
