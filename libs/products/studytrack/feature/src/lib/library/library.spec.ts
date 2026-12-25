import { IDBFactory } from 'fake-indexeddb';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findMaterial, type Material } from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';
import { studyLmBase } from './pdf';
import { looksLikePdf, MAX_PDF_BYTES, StudyFiles } from './study-files';
import { breakMs } from './focus';
import { FocusLock, minutes } from './focus-lock';
import {
  autoNote,
  clock,
  FOCUS_KEY,
  hoursFor,
  SESSION_KEY,
  StudySession,
  type StudySessionState,
} from './study-session';
import { StudyPanel } from './study-panel';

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

const pdf = (name = 'book.pdf') =>
  new File(['%PDF-1.7\n%fake book'], name, { type: 'application/pdf' });

describe('StudyFiles', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    // A fresh, empty IndexedDB for each test.
    Object.defineProperty(window, 'indexedDB', {
      value: new IDBFactory(),
      configurable: true,
    });
  });

  it('keeps a PDF on the device, says how much it takes, and frees it', async () => {
    const files = TestBed.inject(StudyFiles);
    await files.refresh();
    expect(files.ids().size).toBe(0);

    expect(await files.put('fluent', pdf())).toBe('saved');
    expect(files.ids().has('fluent')).toBe(true);
    expect(files.used()).toBe(pdf().size);
    const stored = await files.get('fluent');
    expect(stored?.name).toBe('book.pdf');

    await files.remove('fluent');
    expect(files.ids().has('fluent')).toBe(false);
    expect(await files.get('fluent')).toBeNull();
  });

  it('refuses what is not a PDF, whatever its name, and what is too big', async () => {
    const files = TestBed.inject(StudyFiles);
    expect(
      await files.put(
        'fluent',
        new File(['<html>'], 'book.pdf', { type: 'application/pdf' }),
      ),
    ).toBe('not-pdf');
    const big = pdf();
    Object.defineProperty(big, 'size', { value: MAX_PDF_BYTES + 1 });
    expect(await files.put('fluent', big)).toBe('too-big');
    expect(files.ids().size).toBe(0);
  });

  it('reads the first bytes to tell a PDF', async () => {
    expect(await looksLikePdf(pdf())).toBe(true);
    expect(await looksLikePdf(new Blob(['%PD']))).toBe(false);
  });
});

const material = (id: string): Material => {
  const m = findMaterial(TestBed.inject(StudyStore).state(), id);
  if (!m) throw new Error(`no material ${id}`);
  return m;
};

describe('the study session', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('rounds to three minutes and shows a clock', () => {
    expect(hoursFor(60_000)).toBe(0.05);
    expect(hoursFor(45 * 60_000)).toBe(0.75);
    expect(hoursFor(100 * 60_000)).toBe(1.65);
    expect(hoursFor(20 * 3_600_000)).toBe(12);
    expect(clock(61_000)).toBe('1:01');
    expect(clock(3_725_000)).toBe('1:02:05');
  });

  it('writes the note from what was studied', () => {
    const base: StudySessionState = {
      id: 'ddia',
      skill: 3,
      title: 'DDIA',
      kind: 'read',
      banked: 0,
      since: null,
      seen: 0,
      fromPage: 12,
      toPage: 40,
      note: '',
      blockAt: 0,
      blocks: 0,
      breakEnd: null,
      rang: false,
      outside: false,
      awayAt: null,
      away: null,
      locked: false,
    };
    expect(autoNote(base)).toBe('Read DDIA, pp. 12–40');
    expect(autoNote({ ...base, toPage: 12 })).toBe('Read DDIA, p. 12');
    expect(autoNote({ ...base, fromPage: null })).toBe('Read DDIA');
    expect(autoNote({ ...base, kind: 'watch' })).toBe('Watched DDIA');
    expect(autoNote({ ...base, kind: 'open' })).toBe('Studied DDIA');
  });

  it('times one material, puts it in progress, and logs the pages read through the store', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2027-01-10T09:00:00'));
    const session = TestBed.inject(StudySession);
    const store = TestBed.inject(StudyStore);
    const ddia = material('ddia');
    expect(session.start(ddia, 'read', 12)).toBe(true);
    expect(store.state().res['ddia']).toBe('doing');
    // Another material waits: the learner chooses.
    expect(session.start(material('fluent'), 'read')).toBe(false);
    expect(session.isOn('ddia')).toBe(true);
    expect(session.log()).toBe(false);

    vi.setSystemTime(new Date('2027-01-10T09:45:00'));
    vi.advanceTimersByTime(1000);
    session.setPage('ddia', 40);
    expect(session.shown()).toBe('45:01');
    expect(session.hours()).toBe(0.75);
    // Survives a reload.
    expect(JSON.parse(localStorage.getItem(SESSION_KEY) ?? '')).toMatchObject({
      id: 'ddia',
      fromPage: 12,
      toPage: 40,
    });

    expect(session.log()).toBe(true);
    expect(store.state().logs.at(-1)).toMatchObject({
      s: ddia.skills[0],
      h: 0.75,
      n: `Read ${ddia.title}, pp. 12–40`,
    });
    expect(session.current()).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('pauses, keeps the typed note, and discards without logging', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2027-01-10T09:00:00'));
    const session = TestBed.inject(StudySession);
    const store = TestBed.inject(StudyStore);
    const logs = store.state().logs.length;
    session.start(material('fluent'), 'open');
    vi.setSystemTime(new Date('2027-01-10T09:10:00'));
    session.pause();
    vi.setSystemTime(new Date('2027-01-10T10:10:00'));
    vi.advanceTimersByTime(1000);
    expect(session.running()).toBe(false);
    expect(session.shown()).toBe('10:00');
    session.setNote('Chapter 3 exercises');
    expect(session.current()?.note).toBe('Chapter 3 exercises');
    session.discard();
    expect(session.current()).toBeNull();
    expect(store.state().logs.length).toBe(logs);
  });

  it('stops a session left running where the app last saw it', () => {
    const now = Date.parse('2027-01-10T12:00:00');
    const seen = now - 2 * 3_600_000;
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        id: 'fluent',
        skill: 2,
        title: 'Fluent Python',
        kind: 'read',
        banked: 60_000,
        since: seen - 20 * 60_000,
        seen,
        fromPage: 1,
        toPage: 9,
        note: '',
      }),
    );
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(now);
    const session = TestBed.inject(StudySession);
    expect(session.running()).toBe(false);
    // 1 minute banked and 20 running, not the two hours away.
    expect(session.elapsed()).toBe(21 * 60_000);
  });

  it('offers the timer beside a material, and the choice when another is timed', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(StudyPanel);
    fixture.componentRef.setInput('material', material('ddia'));
    fixture.componentRef.setInput('kind', 'open');
    fixture.detectChanges();
    const button = (text: string) =>
      Array.from(
        fixture.nativeElement.querySelectorAll(
          'button',
        ) as NodeListOf<HTMLButtonElement>,
      ).find((b) => b.textContent?.includes(text));
    button('Start timing')?.click();
    fixture.detectChanges();
    expect(button('Pause')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[role="timer"]')).toBeTruthy();

    fixture.componentRef.setInput('material', material('fluent'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Timing');
    button('Drop it and time this')?.click();
    expect(TestBed.inject(StudySession).isOn('fluent')).toBe(true);
  });

  it('runs Pomodoro blocks: a break after 25 minutes, counted from when it ended', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2027-01-10T09:00:00'));
    const session = TestBed.inject(StudySession);
    session.setMode('pomodoro');
    expect(JSON.parse(localStorage.getItem(FOCUS_KEY) ?? '')).toEqual({
      mode: 'pomodoro',
      sound: true,
    });
    session.start(material('ddia'), 'read');
    vi.setSystemTime(new Date('2027-01-10T09:10:00'));
    vi.advanceTimersByTime(1000);
    expect(session.focusLine()).toBe('Block 1 · 14:59 left');

    // A background tab ticks late: the block still ends at 25 minutes.
    vi.setSystemTime(new Date('2027-01-10T09:25:40'));
    vi.advanceTimersByTime(1000);
    expect(session.running()).toBe(false);
    expect(session.onBreak()).toBe(true);
    expect(session.elapsed()).toBe(25 * 60_000);
    expect(session.focusLine()).toBe('Break · 4:19 left');

    vi.setSystemTime(new Date('2027-01-10T09:30:05'));
    vi.advanceTimersByTime(1000);
    expect(session.breakOver()).toBe(true);
    expect(session.current()?.rang).toBe(true);
    // Time on a break isn't study time.
    expect(session.elapsed()).toBe(25 * 60_000);

    session.resume();
    expect(session.onBreak()).toBe(false);
    expect(session.current()).toMatchObject({
      blocks: 1,
      blockAt: 25 * 60_000,
    });
    expect(session.focusLine()).toBe('Block 2 · 25:00 left');
    expect(breakMs('pomodoro', 4, 0)).toBe(15 * 60_000);
    expect(breakMs('deep', 1, 0)).toBe(10 * 60_000);
  });

  it('takes a Flowtime break a fifth as long as the work, 1 to 15 minutes', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2027-01-10T09:00:00'));
    const session = TestBed.inject(StudySession);
    session.setMode('flow');
    session.start(material('ddia'), 'read');
    vi.setSystemTime(new Date('2027-01-10T09:40:00'));
    vi.advanceTimersByTime(1000);
    expect(session.focusLine()).toBe('Block 1 · 40:01');
    session.takeBreak();
    expect(session.breakLeft()).toBe(8 * 60_000);
    expect(breakMs('flow', 1, 2 * 60_000)).toBe(60_000);
    expect(breakMs('free', 1, 3 * 3_600_000)).toBe(15 * 60_000);
  });

  it('asks what was recalled before logging, and keeps it with the cards written', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2027-01-10T09:00:00'));
    const session = TestBed.inject(StudySession);
    const store = TestBed.inject(StudyStore);
    const ddia = material('ddia');
    session.start(ddia, 'read');
    session.wrapUp();
    expect(session.wrapping()).toBe(false);
    vi.setSystemTime(new Date('2027-01-10T09:30:00'));
    vi.advanceTimersByTime(1000);
    session.wrapUp();
    expect(session.wrapping()).toBe(true);
    expect(
      session.log({
        recall: '  Replication: leader, followers, lag  ',
        cards: [
          { q: 'What is replication lag?', a: 'Followers behind the leader' },
          { q: '   ', a: 'dropped' },
        ],
      }),
    ).toBe(true);
    expect(session.wrapping()).toBe(false);
    expect(store.state().logs.at(-1)?.r).toBe(
      'Replication: leader, followers, lag',
    );
    expect(store.state().cards).toEqual([
      expect.objectContaining({
        s: ddia.skills[0],
        q: 'What is replication lag?',
        m: 'ddia',
        due: '2027-01-11',
        n: 0,
      }),
    ]);
    expect(store.toast()?.text).toContain('1 card to review from tomorrow');
  });

  it('stops the timer where the learner left the app, and asks on return', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    const at = (hm: string) => Date.parse(`2027-01-10T${hm}:00`);
    vi.setSystemTime(at('09:00'));
    const session = TestBed.inject(StudySession);
    session.start(material('ddia'), 'read');
    expect(session.outside()).toBe(false);

    // A glance at a message: it counts.
    session.left(at('09:10'));
    session.back(at('09:10') + 40_000);
    expect(session.running()).toBe(true);
    expect(session.away()).toBeNull();

    // Twelve minutes away: stopped at 09:20, and asked.
    session.left(at('09:20'));
    session.back(at('09:32'));
    expect(session.running()).toBe(false);
    expect(session.elapsed()).toBe(20 * 60_000);
    expect(session.away()).toEqual({ at: at('09:20'), ms: 12 * 60_000 });
    expect(minutes(12 * 60_000)).toBe('12 min');
    expect(minutes(65 * 60_000)).toBe('1 h 5 min');

    // "Yes, count it": the twelve minutes join, and the timer runs on.
    vi.setSystemTime(at('09:32'));
    session.answerAway('count');
    expect(session.running()).toBe(true);
    expect(session.elapsed()).toBe(32 * 60_000);

    // "No, leave it out", and stop asking: studying outside the app.
    session.left(at('09:40'));
    session.back(at('09:50'));
    vi.setSystemTime(at('09:50'));
    session.answerAway('drop', true);
    expect(session.elapsed()).toBe(40 * 60_000);
    expect(session.outside()).toBe(true);
    session.left(at('10:00'));
    session.back(at('10:30'));
    expect(session.running()).toBe(true);
    expect(session.away()).toBeNull();
  });

  it.each([
    ['pomodoro', 25],
    ['deep', 50],
  ] as const)(
    'asks about time away when a %s block of %i minutes would have ended meanwhile',
    (mode, length) => {
      vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
      vi.setSystemTime(new Date('2027-01-10T09:00:00'));
      const min = 60_000;
      const session = TestBed.inject(StudySession);
      session.setMode(mode);
      session.start(material('ddia'), 'read');
      vi.advanceTimersByTime(2 * min);
      session.left();
      // The background tab keeps ticking, past the end of the block.
      vi.advanceTimersByTime(58 * min);
      expect(session.onBreak()).toBe(false);
      session.back();
      expect(session.running()).toBe(false);
      expect(session.elapsed()).toBe(2 * min);
      expect(session.away()?.ms).toBe(58 * min);

      // Left out: the block goes on from its two minutes, to its length.
      session.answerAway('drop');
      vi.advanceTimersByTime(min);
      expect(session.elapsed()).toBe(3 * min);
      expect(session.onBreak()).toBe(false);
      vi.advanceTimersByTime((length - 3) * min);
      expect(session.onBreak()).toBe(true);
      expect(session.elapsed()).toBe(length * min);
    },
  );

  it('counts all the time away when told to, past the end of the block', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2027-01-10T09:00:00'));
    const min = 60_000;
    const session = TestBed.inject(StudySession);
    session.setMode('pomodoro');
    session.start(material('ddia'), 'read');
    vi.advanceTimersByTime(2 * min);
    session.left();
    vi.advanceTimersByTime(58 * min);
    session.back();
    session.answerAway('count');
    vi.advanceTimersByTime(min);
    // The hour stays, and a new block is a minute in.
    expect(session.elapsed()).toBe(61 * min);
    expect(session.running()).toBe(true);
    expect(session.inBlock()).toBe(min);
    expect(session.current()?.blocks).toBe(1);
  });

  it('ends a block on return from a glance away, at its length', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2027-01-10T09:00:00'));
    const session = TestBed.inject(StudySession);
    session.setMode('pomodoro');
    session.start(material('ddia'), 'read');
    vi.advanceTimersByTime(25 * 60_000 - 10_000);
    session.left();
    vi.advanceTimersByTime(30_000);
    session.back();
    vi.advanceTimersByTime(1000);
    expect(session.away()).toBeNull();
    expect(session.onBreak()).toBe(true);
    expect(session.elapsed()).toBe(25 * 60_000);
  });

  it('times a link in another tab on, and asks after a reload when left', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    const now = Date.parse('2027-01-10T12:00:00');
    vi.setSystemTime(now);
    const session = TestBed.inject(StudySession);
    session.start(material('fluent'), 'open');
    expect(session.outside()).toBe(true);
    session.discard();

    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        id: 'fluent',
        skill: 2,
        title: 'Fluent Python',
        kind: 'read',
        banked: 0,
        since: now - 30 * 60_000,
        seen: now - 60_000,
        awayAt: now - 20 * 60_000,
        fromPage: null,
        toPage: null,
        note: '',
      }),
    );
    TestBed.resetTestingModule();
    const again = TestBed.inject(StudySession);
    expect(again.running()).toBe(false);
    expect(again.elapsed()).toBe(10 * 60_000);
    expect(again.away()).toEqual({ at: now - 20 * 60_000, ms: 20 * 60_000 });
    again.answerAway('stop');
    expect(again.running()).toBe(false);
    expect(again.away()).toBeNull();
  });

  it('times a site shown in the app like a book, and calls it in progress after a minute', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2027-01-10T09:00:00'));
    const session = TestBed.inject(StudySession);
    const store = TestBed.inject(StudyStore);
    expect(session.start(material('react-learn'), 'site')).toBe(true);
    // The site is in the app, so leaving the app stops the timer.
    expect(session.outside()).toBe(false);
    expect(session.note()).toBe('Studied Learn React');
    vi.advanceTimersByTime(59_000);
    expect(store.state().res['react-learn']).toBeUndefined();
    vi.advanceTimersByTime(2_000);
    expect(store.state().res['react-learn']).toBe('doing');

    // Set back to "To start" by hand, it stays there.
    delete store.state().res['react-learn'];
    vi.advanceTimersByTime(5_000);
    expect(store.state().res['react-learn']).toBeUndefined();

    // It comes back after a reload, in the view it was in.
    TestBed.resetTestingModule();
    expect(TestBed.inject(StudySession).current()).toMatchObject({
      id: 'react-learn',
      kind: 'site',
    });
  });

  it('lets a look at a site give way to the next material, but not a minute of study', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2027-01-10T09:00:00'));
    const session = TestBed.inject(StudySession);
    const store = TestBed.inject(StudyStore);
    session.start(material('react-learn'), 'site');
    vi.advanceTimersByTime(20_000);
    expect(session.start(material('java-mooc'), 'site')).toBe(true);
    expect(session.isOn('java-mooc')).toBe(true);
    expect(session.elapsed()).toBe(0);
    // Only looked at, so not started.
    expect(store.state().res['react-learn']).toBeUndefined();

    vi.advanceTimersByTime(61_000);
    expect(session.start(material('react-learn'), 'site')).toBe(false);
    expect(session.isOn('java-mooc')).toBe(true);
    session.discard();

    // With a note typed, or locked, it is meant.
    session.start(material('react-learn'), 'site');
    session.setNote('The first page');
    expect(session.start(material('java-mooc'), 'site')).toBe(false);
    session.setNote('');
    session.lock();
    expect(session.start(material('java-mooc'), 'site')).toBe(false);
  });

  it('follows the material to the view it is studied in', () => {
    const session = TestBed.inject(StudySession);
    const react = material('react-learn');
    session.start(react, 'site');
    // Opened in its own tab instead: it times on there.
    session.start(react, 'open');
    expect(session.current()).toMatchObject({ kind: 'open', outside: true });
    // And back in the app: what the learner chose about leaving stays.
    session.start(react, 'site');
    expect(session.current()).toMatchObject({ kind: 'site', outside: true });
  });

  it('leaves a break alone when its material is opened again', () => {
    const session = TestBed.inject(StudySession);
    const react = material('react-learn');
    session.start(react, 'site');
    session.takeBreak();
    expect(session.start(react, 'site')).toBe(true);
    expect(session.onBreak()).toBe(true);
    expect(session.running()).toBe(false);
    // Paused without a break, opening it resumes, as for a book.
    session.resume();
    session.pause();
    session.start(react, 'site');
    expect(session.running()).toBe(true);
  });

  it('locks focus: always asks about time away, and asks before leaving', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2027-01-10T09:00:00'));
    const session = TestBed.inject(StudySession);
    const lock = TestBed.inject(FocusLock);
    expect(lock.leave()).toBe(true);
    session.start(material('fluent'), 'open');
    session.lock();
    expect(session.locked()).toBe(true);
    expect(session.outside()).toBe(false);
    session.setOutside(true);
    expect(session.outside()).toBe(false);

    const stay = lock.leave();
    expect(lock.asking()).toBe(true);
    lock.answer(false);
    await expect(stay).resolves.toBe(false);
    expect(session.locked()).toBe(true);

    const go = lock.leave();
    lock.answer(true);
    await expect(go).resolves.toBe(true);
    expect(session.locked()).toBe(false);
    expect(lock.asking()).toBe(false);
  });

  it('ignores a stored session that is not one', () => {
    localStorage.setItem(SESSION_KEY, '{"id":"<script>","skill":"x"}');
    expect(TestBed.inject(StudySession).current()).toBeNull();
  });
});

describe('studyLmBase', () => {
  it('uses the local StudyLM when Study Track runs locally', () => {
    expect(studyLmBase({ hostname: 'localhost' } as Location)).toBe(
      'http://localhost:4307',
    );
    expect(
      studyLmBase({ hostname: 'product-studytrack.example.dev' } as Location),
    ).toBe('https://product-studylm.ahmed-hrichi.workers.dev');
  });
});
