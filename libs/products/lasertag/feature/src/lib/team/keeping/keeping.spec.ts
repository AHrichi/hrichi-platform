import { RouterTestingHarness } from '@angular/router/testing';
import { FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import { FIRST_VENUE_SEED } from '@ah/products/lasertag/server';
import {
  field,
  managerElsewhere,
  page,
  pressable,
  seen,
  type,
} from '../../testing/evenings';
import { asManager, setupTeam, signUpHere } from '../../testing/fake-backend';

/** Waits for a page's answer: pages load the first time they are opened. */
async function shows(h: RouterTestingHarness, words: string) {
  await vi.waitFor(
    () => {
      h.detectChanges();
      expect(page(h)).toContain(words);
    },
    { timeout: 10_000 },
  );
}
function press(h: RouterTestingHarness, name: string) {
  const found = pressable(h, name);
  if (!found) throw new Error(`Nothing says ${name}`);
  found.click();
  h.detectChanges();
}

beforeEach(() => localStorage.clear());

describe('how the app runs', () => {
  it('says what it costs, how full it is and what to do when it breaks', async () => {
    await asManager();
    const h = await RouterTestingHarness.create('/venue/app');
    await shows(h, '0 TND a month');
    await shows(h, 'Phones that get news');
    const numbers = h.routeNativeElement?.querySelector('.numbers');
    expect(seen(numbers)).toMatch(/Accounts ?1/);
    // The tests' store has no size, like the demo's.
    expect(page(h)).toContain('no real database to measure');
    expect(page(h)).toContain('Where each part lives');
    expect(page(h)).toContain('If something doesn’t work');
  }, 20_000);
});

describe('our project', () => {
  it('explains the approach and says what is settled', async () => {
    const v = await asManager();
    await v.service.setCheck(v.token, FIRST_VENUE_SLUG, {
      check: 'insurance',
      done: true,
    });
    const h = await RouterTestingHarness.create('/venue/project');
    await shows(h, 'Stage');
    const risks = [
      ...(h.routeNativeElement?.querySelectorAll('.risk .stands') ?? []),
    ].map(seen);
    expect(risks).toEqual(['Waiting', 'Waiting', 'Settled']);
    expect(page(h)).toContain('Borrow a place before building one');
  }, 20_000);

  it('keeps notes for managers, and what is half-written', async () => {
    const v = await asManager();
    const h = await RouterTestingHarness.create('/venue/project');
    await shows(h, 'Nothing written yet.');
    press(h, 'Write');
    type(h, '#notes-text', '# Money\n- The place keeps a part');
    // Away and back: it is still there.
    await h.navigateByUrl('/venue/app');
    await h.navigateByUrl('/venue/project');
    await shows(h, 'Your notes');
    expect(field(h, '#notes-text').value).toContain('keeps a part');
    press(h, 'Save');
    await shows(h, 'by @boss_1');
    const note = h.routeNativeElement?.querySelector('.note');
    expect(seen(note?.querySelector('h3'))).toBe('Money');
    expect(seen(note?.querySelector('li'))).toBe('The place keeps a part');

    // Someone else saves while this one is typing: nothing is overwritten.
    press(h, 'Change');
    type(h, '#notes-text', 'Mine');
    await v.service.saveNotes(v.token, FIRST_VENUE_SLUG, {
      rev: 1,
      text: 'Theirs',
    });
    press(h, 'Save');
    await shows(h, 'Someone saved these notes while you were writing.');
    expect(field(h, '#notes-text').value).toBe('Mine');
    press(h, 'Leave without saving');
    await shows(h, 'Theirs');
  }, 20_000);

  it('shows no notes to a game master', async () => {
    const v = setupTeam();
    const boss = await managerElsewhere(v);
    await signUpHere('helper_1');
    await v.service.addStaff(boss, FIRST_VENUE_SLUG, {
      handle: 'helper_1',
      role: 'game-master',
    });
    const h = await RouterTestingHarness.create('/venue/project');
    await shows(h, 'What can stop us');
    expect(page(h)).not.toContain('Private notes');
  }, 20_000);
});

describe('finding a page', () => {
  it('lists every area, finds by other words, and opens the best', async () => {
    await asManager();
    const h = await RouterTestingHarness.create('/');
    await shows(h, 'What do you want to do?');
    press(h, 'What do you want to do?');
    await vi.waitFor(() => {
      h.detectChanges();
      expect(document.querySelector('#find-box')).not.toBeNull();
    });
    const dialog = document.querySelector('dialog[open]');
    const areas = [...(dialog?.querySelectorAll('h3') ?? [])].map(seen);
    expect(areas).toEqual([
      'Today',
      'Counter',
      'Arena',
      'Workshop',
      'Guides',
      'Venue',
    ]);
    const box = document.querySelector<HTMLInputElement>('#find-box');
    if (!box) throw new Error('No box');
    box.value = 'how much is hosting';
    box.dispatchEvent(new Event('input'));
    h.detectChanges();
    expect(seen(dialog?.querySelector('.results strong'))).toBe(
      'How the app runs',
    );
    box.value = 'zebra';
    box.dispatchEvent(new Event('input'));
    h.detectChanges();
    expect(seen(dialog)).toContain('Nothing for “zebra”');
    // Leaving the page by another way closes the list too.
    await h.navigateByUrl('/arena');
    h.detectChanges();
    expect(document.querySelector('dialog[open]')).toBeNull();
    await h.navigateByUrl('/');
    await shows(h, 'What do you want to do?');
    press(h, 'What do you want to do?');
    await vi.waitFor(() => {
      h.detectChanges();
      expect(document.querySelector('#find-box')).not.toBeNull();
    });
    const again = document.querySelector<HTMLInputElement>('#find-box');
    if (!again) throw new Error('No box');
    again.value = 'glossary';
    again.dispatchEvent(new Event('input'));
    h.detectChanges();
    again.form?.dispatchEvent(new Event('submit', { cancelable: true }));
    await shows(h, 'What a player holds.');
    expect(document.querySelector('dialog[open]')).toBeNull();
  }, 20_000);
});

describe('Today, before there is a kit', () => {
  it('puts the project’s next step first, and last once kits work', async () => {
    const titles = (h: RouterTestingHarness) =>
      [...(h.routeNativeElement?.querySelectorAll('.card h2') ?? [])].map(seen);
    await asManager(undefined, { venue: FIRST_VENUE_SEED });
    const h = await RouterTestingHarness.create('/');
    await shows(h, 'Next step');
    expect(titles(h)[0]).toBe('From start to finish');
    expect(titles(h).filter((t) => t === 'From start to finish')).toHaveLength(
      1,
    );
  }, 20_000);

  it('starts with the session where kits work', async () => {
    await asManager();
    const h = await RouterTestingHarness.create('/');
    await shows(h, 'Next step');
    const first = h.routeNativeElement?.querySelector('.card h2');
    expect(seen(first)).toBe('Now');
  }, 20_000);
});
