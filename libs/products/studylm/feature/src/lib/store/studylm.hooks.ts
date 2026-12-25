import { effect, inject, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { patchState, signalStoreFeature, type, withHooks } from '@ngrx/signals';
import { concatMap, filter, fromEvent } from 'rxjs';
import type {
  N8nConnectionConfig,
  N8nConnectionMode,
  StudySubject,
} from '@ah/products/studylm/domain';
import type { StudyLmState } from './studylm.state';
import { ACTIVE_SUBJECT_SETTING, N8N_SETTING } from './studylm.methods';
import {
  AI_UNAVAILABLE_MESSAGE,
  isLocalPage,
  StudyLmApiService,
} from '../services/studylm-api.service';
import { StudyLmStorageService } from '../services/studylm-storage.service';
import { StudyLmSyncService } from '../services/studylm-sync.service';

/** The connection the learner picked in Settings, kept across reloads. */
interface SavedN8nChoice {
  mode: N8nConnectionMode;
  localUrl: string;
  customUrl: string;
}

async function hydrateSubjectsFromStorage(
  storageService: StudyLmStorageService,
  apply: (subjects: StudySubject[], activeSubjectId: string) => void,
  fallbackActiveId?: () => string | null,
): Promise<void> {
  try {
    const [saved, lastId] = await Promise.all([
      storageService.getAllSubjects(),
      storageService.getSetting<string>(ACTIVE_SUBJECT_SETTING),
    ]);
    if (!saved || saved.length === 0) return;
    const current = fallbackActiveId?.() ?? null;
    const activeSubjectId = saved.some((s) => s.id === lastId)
      ? (lastId as string)
      : current && saved.some((s) => s.id === current)
        ? current
        : saved[0].id;
    apply(saved, activeSubjectId);
  } catch {
    // Keep current subjects if storage read fails
  }
}

/** The subjects, once another copy has saved this one, or deleted it. */
function withSubject(
  { subjects, activeSubjectId }: StudyLmState,
  id: string,
  saved: StudySubject | null,
): Partial<StudyLmState> {
  if (saved) {
    return {
      subjects: subjects.some((s) => s.id === id)
        ? subjects.map((s) => (s.id === id ? saved : s))
        : [...subjects, saved],
    };
  }
  const left = subjects.filter((s) => s.id !== id);
  // One subject is always open, so the last one stays.
  if (left.length === 0) return {};
  return {
    subjects: left,
    activeSubjectId: activeSubjectId === id ? left[0].id : activeSubjectId,
  };
}

export function withStudyLmHooks() {
  return signalStoreFeature(
    { state: type<StudyLmState>() },
    withHooks({
      onInit(
        store,
        apiService = inject(StudyLmApiService),
        storageService = inject(StudyLmStorageService),
        syncService = inject(StudyLmSyncService, { optional: true }),
      ) {
        // 1. Hydrate subjects from IndexedDB, reopening the last one.
        void hydrateSubjectsFromStorage(
          storageService,
          (subjects, activeSubjectId) =>
            patchState(store, { subjects, activeSubjectId }),
        ).finally(() => patchState(store, { subjectsHydrated: true }));

        // 1b. Start cross-device sync in standalone mode and refresh on remote pulls.
        if (syncService) {
          void syncService.init();
          let appliedPullRev = 0;
          effect(() => {
            const rev = syncService.subjectsPulledRevision();
            if (rev === 0 || rev === appliedPullRev) return;
            appliedPullRev = rev;
            const currentActive = untracked(() => store.activeSubjectId());
            void hydrateSubjectsFromStorage(
              storageService,
              (subjects, activeSubjectId) =>
                patchState(store, { subjects, activeSubjectId }),
              () => currentActive,
            );
          });
        }

        // 1c. Another copy on this device saved a subject. Take it over, or
        // this copy's next change would put its own older one back.
        storageService.savedElsewhere
          .pipe(
            filter(({ kind }) => kind === 'subject'),
            concatMap(async ({ id }) => ({
              id,
              saved: await storageService.getSubject(id),
            })),
            takeUntilDestroyed(),
          )
          .subscribe(({ id, saved }) =>
            patchState(store, (state) => withSubject(state, id, saved)),
          );

        // 1d. Cards fall due while the app sits in the background overnight.
        if (typeof document !== 'undefined') {
          fromEvent(document, 'visibilitychange')
            .pipe(
              filter(() => document.visibilityState === 'visible'),
              takeUntilDestroyed(),
            )
            .subscribe(() => patchState(store, { now: Date.now() }));
        }

        // 2. Pick the endpoint (the learner's choice, else site config), then check it.
        const report = (change: Partial<N8nConnectionConfig>) =>
          patchState(store, (s) => ({
            n8nConfig: { ...s.n8nConfig, isChecking: false, ...change },
          }));

        Promise.all([
          apiService.getDefaultConfig(),
          storageService
            .getSetting<SavedN8nChoice>(N8N_SETTING)
            .catch(() => null),
        ]).then(async ([defaultCfg, choice]) => {
          const local = isLocalPage();
          // A saved "localhost" choice only applies on the machine itself.
          const usable =
            choice && (local || choice.mode !== 'local') ? choice : null;
          const localUrl = usable?.localUrl || defaultCfg.localUrl;
          const customUrl = usable?.customUrl ?? '';
          const mode = usable?.mode ?? defaultCfg.mode;
          const activeEndpoint =
            mode === 'custom' && customUrl
              ? customUrl
              : mode === 'local'
                ? localUrl
                : defaultCfg.activeEndpoint;
          patchState(store, (s) => ({
            n8nConfig: {
              ...s.n8nConfig,
              mode,
              localUrl,
              customUrl,
              tunnelUrl: defaultCfg.tunnelUrl,
              activeEndpoint,
              isChecking: mode !== 'unavailable',
            },
          }));
          if (mode === 'unavailable' || !activeEndpoint) {
            report({ isConnected: false, lastError: AI_UNAVAILABLE_MESSAGE });
            return;
          }
          const res = await apiService.testConnection(activeEndpoint);
          if (res.ok) {
            report({
              isConnected: true,
              lastPingMs: res.latencyMs,
              features: res.features ?? [],
              lastError: undefined,
            });
            return;
          }
          // The tunnel is down: on the developer's machine, try the local n8n
          // before giving up. A public page never does (Local Network Access).
          const localRes =
            !local || usable || activeEndpoint === localUrl
              ? res
              : await apiService.testConnection(localUrl);
          if (localRes !== res && localRes.ok) {
            report({
              mode: 'local',
              activeEndpoint: localUrl,
              isConnected: true,
              lastPingMs: localRes.latencyMs,
              features: localRes.features ?? [],
              lastError: undefined,
            });
          } else {
            report({
              isConnected: false,
              lastError: res.error || localRes.error || 'Connection failed',
            });
          }
        });
      },
    }),
  );
}
