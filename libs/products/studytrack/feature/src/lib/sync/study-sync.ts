import { inject, type Provider } from '@angular/core';
import { provideSync } from '@ah/platform/sync';
import { STUDY_SYNC } from '@ah/products/studytrack/domain';
import { StudyLocal } from '../state/study-local';
import { StudyStore } from '../state/study-store';

/**
 * Study Track's device sync (ADR-0034), for the shell's providers: the
 * tracker in localStorage is the outbox and where pulled records go, and
 * the store reads it again after a pull.
 */
export function provideStudySync(): Provider[] {
  return provideSync(() => {
    const local = inject(StudyLocal);
    const store = inject(StudyStore);
    return {
      app: STUDY_SYNC.app,
      local: {
        outbox: () => local.outbox(),
        acknowledge: (records) => local.acknowledge(records),
        apply: (records) => local.apply(records),
        queueAll: (deviceId) => local.queueAll(deviceId),
        clearOutbox: () => local.clearOutbox(),
      },
      onPulled: () => store.reload(),
    };
  });
}
