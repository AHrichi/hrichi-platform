import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import { Injector } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { SwUpdate, type VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { StudyUpdates } from './study-updates';

function setup(enabled = true) {
  const versionUpdates = new Subject<VersionEvent>();
  const unrecoverable = new Subject<{ type: 'UNRECOVERABLE_STATE' }>();
  const worker = {
    isEnabled: enabled,
    versionUpdates,
    unrecoverable,
    checkForUpdate: vi.fn(async () => false),
    activateUpdate: vi.fn(async () => true),
  };
  const events = new Subject<unknown>();
  const listeners: Record<string, () => void> = {};
  const window = {
    document: {
      visibilityState: 'visible',
      addEventListener: (name: string, fn: () => void) => {
        listeners[name] = fn;
      },
    },
    setInterval: vi.fn(),
    location: { reload: vi.fn(), assign: vi.fn() },
    navigator: {},
  };
  const injector = Injector.create({
    providers: [
      StudyUpdates,
      { provide: SwUpdate, useValue: worker },
      { provide: DOCUMENT, useValue: { defaultView: window } },
      { provide: Router, useValue: { events } },
    ],
  });
  const updates = injector.get(StudyUpdates);
  return { updates, worker, events, window, listeners };
}

const ready = { type: 'VERSION_READY' } as unknown as VersionEvent;

describe('StudyUpdates', () => {
  it('offers a reload once a new version is downloaded', async () => {
    const { updates, worker, window } = setup();
    updates.start();
    expect(updates.visible()).toBe(false);
    worker.versionUpdates.next(ready);
    expect(updates.state()).toBe('ready');
    expect(updates.visible()).toBe(true);

    await updates.reload();
    expect(worker.activateUpdate).toHaveBeenCalled();
    expect(window.location.reload).toHaveBeenCalled();
  });

  it('looks again when the tab comes back, and opens the next view in the new version', async () => {
    const { updates, worker, events, window, listeners } = setup();
    updates.start();
    expect(window.setInterval).toHaveBeenCalledTimes(1);
    listeners['visibilitychange']();
    expect(worker.checkForUpdate).toHaveBeenCalledTimes(1);

    worker.versionUpdates.next(ready);
    events.next(new NavigationStart(1, '/week'));
    await Promise.resolve();
    await Promise.resolve();
    expect(window.location.assign).toHaveBeenCalledWith('/week');
  });

  it('waits while a website is open in the app, and still offers the reload', async () => {
    const { updates, worker, events, window } = setup();
    let open = true;
    updates.start(() => open);
    worker.versionUpdates.next(ready);
    events.next(new NavigationStart(1, '/today'));
    await Promise.resolve();
    await Promise.resolve();
    expect(window.location.assign).not.toHaveBeenCalled();
    expect(updates.visible()).toBe(true);

    open = false;
    events.next(new NavigationStart(2, '/week'));
    await Promise.resolve();
    await Promise.resolve();
    expect(window.location.assign).toHaveBeenCalledWith('/week');
  });

  it('can be put off, and says when the cached copy is broken', () => {
    const { updates, worker } = setup();
    updates.start();
    worker.unrecoverable.next({ type: 'UNRECOVERABLE_STATE' });
    expect(updates.state()).toBe('broken');
    updates.dismiss();
    expect(updates.visible()).toBe(false);
  });

  it('starts once, and does nothing without a service worker (development)', () => {
    const on = setup();
    on.updates.start();
    on.updates.start();
    expect(on.window.setInterval).toHaveBeenCalledTimes(1);

    const off = setup(false);
    off.updates.start();
    off.worker.versionUpdates.next(ready);
    expect(off.updates.state()).toBe('none');
  });
});
