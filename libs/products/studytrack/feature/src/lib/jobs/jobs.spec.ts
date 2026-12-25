import { IDBFactory } from 'fake-indexeddb';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import {
  isoDay,
  JOB_TEXT_MAX,
  jobTextKey,
  PLAN_START,
} from '@ah/products/studytrack/domain';
import { StudyActions } from '../state/study-actions';
import { STATE_KEY, TEXTS_KEY } from '../state/study-local';
import { StudyStore } from '../state/study-store';
import { openScreen, settle, text } from '../testing/open-screen';
import { JobFiles, MAX_CV_BYTES } from './job-files';

// jsdom's Blob has no arrayBuffer(); browsers all do.
if (!Blob.prototype.arrayBuffer) {
  Blob.prototype.arrayBuffer = function (this: Blob) {
    return new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(this);
    });
  };
}

/** The day `openScreen` opens the app on, and days before it. */
const TODAY = PLAN_START + 1;
const ago = (days: number) => isoDay(TODAY - days);

type Status = Parameters<StudyActions['addApplication']>[0]['status'];

const add = (company: string, status: Status, days: number): string => {
  const id = TestBed.inject(StudyActions).addApplication({
    day: ago(days),
    company,
    role: 'Developer',
    channel: 'site',
    status,
  });
  if (!id) throw new Error('not added');
  return id;
};

const card = (root: HTMLElement, heading: string) =>
  Array.from(root.querySelectorAll('st-fold-card')).find((c) =>
    text(c.querySelector('.fold')).startsWith(heading),
  );

const names = (root: Element | null | undefined) =>
  Array.from(root?.querySelectorAll('.name') ?? []).map(text);

const type = (field: Element | null | undefined, words: string) => {
  const input = field as HTMLInputElement;
  input.value = words;
  input.dispatchEvent(new Event('input'));
};

const choose = (field: Element | null | undefined, value: string) => {
  const input = field as HTMLSelectElement;
  input.value = value;
  input.dispatchEvent(new Event('change'));
};

beforeEach(() => {
  localStorage.clear();
  Object.defineProperty(window, 'indexedDB', {
    value: new IDBFactory(),
    configurable: true,
  });
});

describe('Jobs', () => {
  it('says what to do about each application, and notes it as done', async () => {
    const { harness, root, store, press } = await openScreen('/jobs');
    const todo = () => card(root, 'What to do next');
    expect(text(todo())).toContain('Nothing to follow up');
    const ready = add('Globex', 'ready', 2);
    const quiet = add('Acme', 'applied', 9);
    add('Initech', 'applied', 1);
    await settle(harness);
    expect(names(todo()?.querySelector('.tasks'))).toEqual([
      'Developer at Globex',
      'Developer at Acme',
    ]);
    expect(text(todo()?.querySelector('.later'))).toContain('Initech');
    expect(text(root.querySelector('.tabs'))).toContain('Jobs 2 due');

    await press(/^I sent it/, todo());
    const status = (id: string) => store.state().apps.find((a) => a.id === id);
    expect(status(ready)).toMatchObject({ st: 'applied', d: ago(0) });
    await press(/^I wrote to them/, todo());
    expect(store.state().jobs[quiet].ev).toEqual([{ d: ago(0), k: 'wrote' }]);
    expect(names(todo()?.querySelector('.tasks'))).toEqual([]);
    expect(text(todo())).toContain('Nothing to do about them today');

    store.undo();
    await settle(harness);
    expect(names(todo()?.querySelector('.tasks'))).toEqual([
      'Developer at Acme',
    ]);
  });

  it('shows one group at a time, with what is kept for each', async () => {
    const { harness, root, press } = await openScreen('/jobs');
    const id = add('Globex', 'ready', 2);
    add('Acme', 'applied', 9);
    add('Umbrella', 'interview', 5);
    TestBed.inject(StudyActions).setJobText(id, 'letter', 'Dear team');
    await settle(harness);
    const list = () => root.querySelector('ul.list');
    expect(names(list())).toEqual(['Globex', 'Umbrella', 'Acme']);
    // An application that wasn't sent isn't counted as one.
    expect(text(root.querySelector('.st-kpi'))).toMatch(/^2/);

    const pick = async (name: RegExp) => {
      const option = Array.from(
        root.querySelectorAll<HTMLElement>('.stages [role=radio]'),
      ).find((el) => name.test(text(el)));
      option?.click();
      await settle(harness);
    };
    await pick(/^To send 1$/);
    expect(names(list())).toEqual(['Globex']);
    expect(text(list()?.querySelector('.st-tag'))).toBe(
      'View letter for Globex',
    );
    await pick(/^Replies 1$/);
    expect(names(list())).toEqual(['Umbrella']);
    await pick(/^Closed 0$/);
    expect(text(list())).toBe('None was rejected or given up.');
    await pick(/^All 3$/);
    await press(/^Globex$/, list());
    expect(TestBed.inject(Router).url).toBe(`/jobs/${id}`);
  });

  it('adds one with its link, and refuses a link it could not open', async () => {
    const { harness, root, store, press } = await openScreen('/jobs');
    const form = () => card(root, 'Add an application')?.querySelector('form');
    const [, company, , link] = form()?.querySelectorAll('input') ?? [];
    const [, status] = form()?.querySelectorAll('select') ?? [];
    type(company, 'Hooli');
    type(link, 'javascript:alert(1)');
    choose(status, 'ready');
    await settle(harness);
    await press(/^Add$/, form());
    expect(store.state().apps).toEqual([]);

    type(link, 'jobs.example.com/7');
    await settle(harness);
    await press(/^Add and save/, form());
    const [app] = store.state().apps;
    expect(app).toMatchObject({ co: 'Hooli', st: 'ready' });
    expect(store.state().jobs[app.id].u).toBe('https://jobs.example.com/7');
    expect(TestBed.inject(Router).url).toBe(`/jobs/${app.id}`);
  });
});

describe('an application’s page', () => {
  const open = async (status: Status = 'applied', days = 9) => {
    // The store is a singleton: add first, then open its page.
    const opened = await openScreen('/jobs');
    const id = add('Acme', status, days);
    await settle(opened.harness);
    await opened.press(/^Acme$/);
    return { ...opened, id };
  };

  it('saves a letter as it is typed, apart from the tracker', async () => {
    const { harness, root, store, id } = await open();
    const field = () => card(root, 'Cover letter')?.querySelector('textarea');
    type(field(), 'Dear team,\n\nI build things.\n');
    await settle(harness);
    expect(text(card(root, 'Cover letter'))).toContain('5 words, saving…');
    field()?.dispatchEvent(new Event('blur'));
    await settle(harness);
    expect(text(card(root, 'Cover letter'))).toContain('5 words, saved');
    // Kept as typed, the empty line at the end too: the cursor is there.
    expect(store.state().jt[jobTextKey(id, 'letter')]).toBe(
      'Dear team,\n\nI build things.\n',
    );
    expect(localStorage.getItem(TEXTS_KEY)).toContain('I build things');
    expect(localStorage.getItem(STATE_KEY)).not.toContain('I build things');

    type(field(), '  ');
    field()?.dispatchEvent(new Event('blur'));
    expect(store.state().jt).toEqual({});
  });

  it('saves what was typed when the page is left, or goes away', async () => {
    const { harness, root, store, press, id } = await open();
    const fields = () => root.querySelectorAll('textarea');
    type(fields()[0], 'Letter');
    window.dispatchEvent(new Event('pagehide'));
    expect(store.state().jt[jobTextKey(id, 'letter')]).toBe('Letter');
    type(fields()[3], 'Notes');
    await press(/^All applications$/);
    await settle(harness);
    expect(store.state().jt[jobTextKey(id, 'notes')]).toBe('Notes');
  });

  it('keeps a letter saved since when an earlier change is undone', async () => {
    const { store, id } = await open();
    const actions = TestBed.inject(StudyActions);
    actions.setApplicationStatus(id, 'rejected');
    actions.setJobText(id, 'letter', 'Written since');
    store.undo();
    expect(store.state().apps[0].st).toBe('applied');
    expect(store.state().jobs).toEqual({});
    expect(store.state().jt[jobTextKey(id, 'letter')]).toBe('Written since');
  });

  it('says so when a text is cut', async () => {
    const { root, store } = await open();
    type(root.querySelectorAll('textarea')[2], 'x'.repeat(JOB_TEXT_MAX + 1));
    root.querySelectorAll('textarea')[2].dispatchEvent(new Event('blur'));
    expect(store.toast()?.text).toContain('only the first 12,000');
  });

  it('follows it from the reply to the interview and the thank-you', async () => {
    const { harness, root, store, press, id } = await open();
    const next = () => root.querySelector('.next');
    const at = (label: RegExp) =>
      Array.from(root.querySelectorAll('label')).find((l) =>
        label.test(text(l)),
      );
    expect(text(next())).toContain('Sent 9 days ago, no answer yet');
    expect(text(next())).toContain('Bonjour,');

    choose(at(/^Where it stands/)?.querySelector('select'), 'interview');
    await settle(harness);
    expect(text(next())).toContain('An interview without a date');
    const day = at(/^Day of the interview/)?.querySelector('input');
    expect(day?.value).toBe('');
    choose(day, isoDay(TODAY + 6));
    await settle(harness);
    expect(text(next())).toContain('Your interview is on Mon 4 Jan');

    store.today.set(TODAY + 7);
    await settle(harness);
    expect(text(next())).toContain('The interview was yesterday');
    expect(text(next())).toContain('Merci pour notre échange du 4 janvier');
    await press(/^I wrote to them$/, next());
    expect(text(next())).toContain('Write to them on Tue 12 Jan');
    expect(store.state().jobs[id].nx).toBeUndefined();
    expect(
      Array.from(root.querySelectorAll('.history .what')).map(text),
    ).toEqual(['Sent', 'Interview stage', 'You wrote to them']);
  });

  it('goes away with everything in it, and comes back with Undo', async () => {
    const { store, press, id } = await open();
    const actions = TestBed.inject(StudyActions);
    actions.setJobText(id, 'ad', 'We are looking for');
    actions.setJobContact(id, 'Sam');
    const before = store.state();
    await press(/^Delete this application$/);
    expect(TestBed.inject(Router).url).toBe('/jobs');
    expect(store.state()).toMatchObject({ apps: [], jobs: {}, jt: {} });
    store.undo();
    expect(store.state()).toMatchObject({
      apps: before.apps,
      jobs: before.jobs,
      jt: before.jt,
    });
  });

  it('says when an application is not on this device', async () => {
    const { root } = await openScreen('/jobs/nope');
    expect(text(root.querySelector('main'))).toContain(
      "This application isn't here",
    );
  });
});

describe('reading what was sent', () => {
  it('opens the letter and the CV from the list, one beside the other', async () => {
    const { harness, root, store, press } = await openScreen('/jobs');
    const id = add('Globex', 'applied', 2);
    add('Acme', 'applied', 3);
    const actions = TestBed.inject(StudyActions);
    actions.setJobText(id, 'letter', 'Dear team,\n\nI build things.');
    await settle(harness);
    const dialog = () => root.querySelector('st-job-papers dialog');
    const buttons = Array.from(root.querySelectorAll('ul.list .saved'));
    // Nothing is kept with Acme, so there is nothing to read.
    expect(buttons.map(text)).toEqual(['View letter for Globex']);

    await press(/^View letter for Globex$/);
    expect(text(dialog()?.querySelector('h2'))).toBe('Developer at Globex');
    expect(dialog()?.querySelector('.letter p')?.textContent).toBe(
      'Dear team,\n\nI build things.',
    );
    // One paper needs no choice.
    expect(dialog()?.querySelector('[role=radio]')).toBeNull();

    // Another device added the CV: its name came, the file didn't.
    actions.setJobCv(id, 'my-cv.pdf');
    await settle(harness);
    const cv = Array.from(
      dialog()?.querySelectorAll<HTMLElement>('[role=radio]') ?? [],
    ).find((el) => text(el) === 'CV');
    cv?.click();
    await settle(harness);
    expect(text(dialog())).toContain(
      'my-cv.pdf is on the device where you added it',
    );
    expect(text(dialog())).not.toContain('Download');

    // The CV goes away while it's open: the letter takes its place.
    actions.setJobCv(id, null);
    await settle(harness);
    expect(text(dialog())).toContain('I build things.');
    await press(/^Done$/, dialog());
    expect(text(dialog())).toBe('');

    // Deleted on another device while it's open: it closes.
    await press(/^View letter for Globex$/);
    store.commit((s) => {
      s.apps = [];
    });
    await settle(harness);
    expect(text(dialog())).toBe('');
  });

  it('shows the letter as it was just typed, on its page', async () => {
    const { harness, root, press } = await openScreen('/jobs');
    const id = add('Acme', 'ready', 0);
    await settle(harness);
    await press(/^Acme$/);
    type(root.querySelector('textarea'), 'Dear Acme');
    await settle(harness);
    root.querySelector('textarea')?.dispatchEvent(new Event('blur'));
    await press(/^View the letter$/);
    expect(text(root.querySelector('.letter'))).toBe('Dear Acme');
    expect(TestBed.inject(Router).url).toBe(`/jobs/${id}`);
  });
});

describe('Today', () => {
  it('names what to follow up, three at most, while the search is on', async () => {
    const { harness, root, store, press } = await openScreen('/today');
    expect(card(root, 'Follow up')).toBeUndefined();
    for (let i = 0; i < 5; i++) add(`Company ${i}`, 'ready', i);
    await settle(harness);
    expect(names(card(root, 'Follow up'))).toHaveLength(3);
    await press(/^2 more in Jobs$/);
    expect(TestBed.inject(Router).url).toBe('/jobs');

    TestBed.inject(StudyActions).gotJob();
    await settle(harness);
    expect(text(root.querySelector('.tabs'))).not.toContain('due');
    expect(store.state().apps).toHaveLength(5);
  });
});

describe('the CV', () => {
  const pdf = (name = 'cv.pdf') =>
    new File(['%PDF-1.7\n%made up'], name, { type: 'text/html' });

  it('is kept as what it is, and refused when it is something else', async () => {
    const files = TestBed.inject(JobFiles);
    expect(await files.put('a', pdf())).toBe('saved');
    // Its type is checked in a real browser: jsdom's files lose theirs here.
    expect((await files.get('a'))?.name).toBe('cv.pdf');
    expect(await files.put('b', new File(['PK\u0003\u0004'], 'cv.docx'))).toBe(
      'saved',
    );
    for (const [content, name] of [
      ['<html>', 'cv.pdf'],
      ['PK\u0003\u0004', 'cv.zip'],
      ['', 'cv.docx'],
    ]) {
      expect(await files.put('c', new File([content], name))).toBe(
        'wrong-kind',
      );
    }
    const big = pdf();
    Object.defineProperty(big, 'size', { value: MAX_CV_BYTES + 1 });
    expect(await files.put('c', big)).toBe('too-big');
    await files.remove('a');
    expect(await files.get('a')).toBeNull();
  });

  it('outlives its application by a month, and no more', async () => {
    const month = 31 * 86_400_000;
    const real = Date.now();
    const clock = vi.spyOn(Date, 'now');
    /** The app starting `ms` from now; the tidying is done when it's quiet. */
    const start = async (ms: number, ...ids: string[]) => {
      clock.mockReturnValue(real + ms);
      TestBed.resetTestingModule();
      TestBed.inject(StudyStore).commit((s) => {
        s.apps = ids.map((id) => ({
          id,
          d: ago(0),
          co: id,
          role: '',
          ch: 'site',
          st: 'applied',
          iv: false,
        }));
      });
      const files = TestBed.inject(JobFiles);
      for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r));
      return files;
    };
    const files = await start(0, 'gone', 'back');
    await files.put('gone', pdf());
    await files.put('back', pdf());
    // Both applications are gone; one comes back within the month.
    await start(1);
    await start(month - 86_400_000 * 2, 'back');
    const later = await start(month + 2);
    expect(await later.get('gone')).toBeNull();
    expect((await later.get('back'))?.name).toBe('cv.pdf');
    clock.mockRestore();
  });
});
