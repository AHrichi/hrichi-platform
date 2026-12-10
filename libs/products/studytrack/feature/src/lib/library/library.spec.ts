import { IDBFactory } from 'fake-indexeddb';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { allMaterials, type Material } from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';
import { studyLmBase } from './pdf';
import { looksLikePdf, MAX_PDF_BYTES, StudyFiles } from './study-files';
import {
  autoNote,
  clock,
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
  const m = allMaterials(TestBed.inject(StudyStore).state()).find(
    (x) => x.id === id,
  );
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
