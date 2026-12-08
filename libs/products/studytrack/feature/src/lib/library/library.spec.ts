import { IDBFactory } from 'fake-indexeddb';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StudyStore } from '../state/study-store';
import { studyLmBase } from './pdf';
import { looksLikePdf, MAX_PDF_BYTES, StudyFiles } from './study-files';
import { clock, hoursFor, StudyTimer } from './study-timer';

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

describe('the study timer', () => {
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
    expect(clock(61_000)).toBe('1:01');
    expect(clock(3_725_000)).toBe('1:02:05');
  });

  it('logs the time on the skill with the note, through the store', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2027-01-10T09:00:00'));
    const fixture = TestBed.createComponent(StudyTimer);
    fixture.componentRef.setInput('skill', 3);
    fixture.componentRef.setInput('note', () => 'Read DDIA, pp. 1–20');
    fixture.detectChanges();
    const [, log] = fixture.nativeElement.querySelectorAll('button');
    expect(log.disabled).toBe(true);

    vi.setSystemTime(new Date('2027-01-10T09:45:00'));
    vi.advanceTimersByTime(1000);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(log.textContent).toContain('0.75 h');
    log.click();

    const store = TestBed.inject(StudyStore);
    const last = store.state().logs.at(-1);
    expect(last).toMatchObject({ s: 3, h: 0.75, n: 'Read DDIA, pp. 1–20' });
    fixture.detectChanges();
    expect(log.disabled).toBe(true);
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
