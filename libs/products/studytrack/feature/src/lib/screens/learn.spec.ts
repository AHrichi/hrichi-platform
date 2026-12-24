import { TestBed } from '@angular/core/testing';
import { StudyActions } from '../state/study-actions';
import { openScreen, settle, text } from '../testing/open-screen';

const title = (root: HTMLElement) => text(root.querySelector('.guide-title'));
const skillCard = (root: HTMLElement) =>
  root.querySelector('st-learn #skill') as HTMLElement;

beforeEach(() => localStorage.clear());

describe('Learn, skill by skill', () => {
  it('shows all of the skill to study now in one card', async () => {
    const { root } = await openScreen('/learn');
    const card = skillCard(root);
    expect(title(root)).toBe('#36 Angular and TypeScript by hand');
    expect(
      Array.from(
        card.querySelectorAll('st-skill-guide > div .st-h, .materials > .st-h'),
      ).map(text),
    ).toEqual([
      'What to learn',
      'Where to practise',
      'Builds on',
      'Opens',
      'Finish line',
      'You should be able to',
      'And have built or done',
      'Materials, in the order to use them',
    ]);
    expect(card.querySelectorAll('ol li').length).toBeGreaterThan(3);
    expect(
      card.querySelectorAll('.materials st-material').length,
    ).toBeGreaterThan(2);
  });

  it('confirms a skill: tick what you can do, finish it, and hear the title', async () => {
    const { harness, root, store, press } = await openScreen('/learn');
    const line = () => root.querySelector('st-learn st-finish-line');
    const boxes = () =>
      Array.from(line()?.querySelectorAll('input') ?? []) as HTMLInputElement[];
    const total = boxes().length;
    expect(text(line())).toContain(`0 of ${total} ticked`);
    // Not ready: finishing is possible, and says what is missing.
    expect(text(line())).toContain('Finish it anyway');
    expect(text(line())).toContain(`${total} to go`);

    for (let i = 0; i < total; i++) {
      boxes()[i].click();
      await settle(harness, 1);
    }
    expect(text(line())).toContain(`${total} of ${total} ticked`);
    expect(text(line())).toContain('Everything is ticked.');
    await press(/^Mark it finished/, line());
    expect(store.state().done[36]).toBe('2026-12-29');
    expect(text(root.querySelector('.toast'))).toContain(
      '#36 marked done · you can apply as Angular Developer (+ ready for live coding)',
    );
    // On to the next skill of the plan.
    expect(title(root)).toBe('#14 Java and Spring Boot');
  });

  it('opens the skill a link asks for, even when its card was folded', async () => {
    localStorage.setItem(
      'studytrack.fold',
      JSON.stringify({ 'learn:skill': true }),
    );
    const { root } = await openScreen('/learn?skill=38');
    expect(title(root)).toMatch(/^#38 /);
    expect(
      skillCard(root).querySelector('.fold')?.getAttribute('aria-expanded'),
    ).toBe('true');
  });

  it('keeps the skill chosen while the plan moves', async () => {
    const { harness, root } = await openScreen('/learn');
    const select = root.querySelector('#guide-skill') as HTMLSelectElement;
    select.value = '21';
    select.dispatchEvent(new Event('change'));
    await settle(harness);
    expect(title(root)).toMatch(/^#21 /);
    TestBed.inject(StudyActions).logPlanned(36, 1);
    await settle(harness);
    expect(title(root)).toMatch(/^#21 /);
  });

  it('goes on to a connected skill, with the focus on its name', async () => {
    const { root, press } = await openScreen('/learn');
    await press(/^#14 Java/, skillCard(root).querySelector('st-skill-ties'));
    expect(title(root)).toBe('#14 Java and Spring Boot');
    expect(text(document.activeElement)).toBe('#14 Java and Spring Boot');
  });

  it("shows a month's materials, three a skill, with the way to the rest", async () => {
    const { root, press } = await openScreen('/learn');
    await press(/^Jan/, root.querySelector('.months'));
    const month = root.querySelector('st-learn .month');
    const blocks = Array.from(
      month?.querySelectorAll('st-skill-materials') ?? [],
    );
    expect(blocks.length).toBeGreaterThan(1);
    for (const block of blocks) {
      expect(block.querySelectorAll('st-material').length).toBeLessThanOrEqual(
        3,
      );
    }
    await press(/^\d+ more for #14/, month);
    expect(title(root)).toBe('#14 Java and Spring Boot');
  });
});

describe('Learn, the long lists', () => {
  const card = (root: HTMLElement, name: string) =>
    Array.from(root.querySelectorAll('st-learn st-fold-card')).find((c) =>
      text(c.querySelector('h3')).startsWith(name),
    ) as HTMLElement;
  const materials = (el: HTMLElement) =>
    el.querySelectorAll('st-material').length;

  it('builds every material by phase when its card opens, and keeps it', async () => {
    const { root, press } = await openScreen('/learn');
    const all = card(root, 'Every material, by phase');
    expect(materials(all)).toBe(0);
    await press(/^Every material/, all);
    const count = materials(all);
    expect(count).toBeGreaterThan(100);
    // Folded again, it isn't built a second time.
    await press(/^Every material/, all);
    expect(materials(all)).toBe(count);
  });

  it('opens the chapter plan for a link that asks for it', async () => {
    const { root } = await openScreen('/learn');
    const plan = card(root, 'Fluent Python');
    expect(plan.classList).toContain('st-folded');
    expect(plan.querySelector('st-chapters')).toBeNull();

    TestBed.resetTestingModule();
    const linked = await openScreen('/learn#fluent-python');
    const open = card(linked.root, 'Fluent Python');
    expect(open.classList).not.toContain('st-folded');
    expect(open.querySelector('st-chapters')).not.toBeNull();
  });
});
