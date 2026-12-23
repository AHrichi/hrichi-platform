import {
  computed,
  inject,
  Injectable,
  InjectionToken,
  signal,
} from '@angular/core';
import {
  BuildDatabase,
  BuildSync,
  type BuildSyncResult,
  DemoBuildRemote,
  preparePhoto,
  SupabaseBuildRemote,
} from '@ah/products/gabes/data-access';
import {
  type BuildEvent,
  type BuildEventData,
  type BuildEventKind,
  buildEvent,
  canRecord,
  conflicts,
  elementInspectionStatus,
  latestSaves,
  recordKey,
  upkeepClosed,
  upkeepOf,
  type UpkeepView,
  type CourseElement,
  type Palm,
  palmUsers,
  withoutPalm,
  currentLoads,
  currentSignOff,
  foldBuild,
  palmFlags,
  type PalmFlag,
  palmPull,
  type PalmPull,
  type PalmStatus,
  palmStatus,
  parkDay,
  shoppingList,
  stockLevels,
  taskViews,
  testsOf,
} from '@ah/products/gabes/domain';
import { ParkClient } from '../park/park-client';
import { ParkSession } from '../park/park-session';

/** The phone's build log, with its server or none (the demo). */
export const BUILD_SYNC = new InjectionToken<BuildSync>('BUILD_SYNC', {
  providedIn: 'root',
  factory: () => {
    const client = inject(ParkClient);
    return new BuildSync(
      new BuildDatabase(),
      client.enabled
        ? new SupabaseBuildRemote(() => client.get())
        : new DemoBuildRemote(),
    );
  },
});

/** Everything the build screens show about one palm. */
export interface PalmView {
  readonly pull: PalmPull;
  readonly status: PalmStatus;
  readonly flags: readonly PalmFlag[];
  readonly elements: number;
}

/**
 * The construction module's state (ADR-0037): every event on this phone,
 * folded. A change is an event saved here first, so the screens work with
 * no signal; it is sent when there is one, and others' events come back.
 */
@Injectable({ providedIn: 'root' })
export class BuildStore {
  private readonly sync = inject(BUILD_SYNC);
  private readonly session = inject(ParkSession);
  private readonly client = inject(ParkClient);

  readonly demo = !this.client.enabled;
  private readonly events = signal<readonly BuildEvent[]>([]);
  readonly loaded = signal(false);
  readonly pending = signal(0);
  readonly rejected = signal(0);
  readonly syncing = signal(false);
  readonly lastSync = signal<BuildSyncResult | null>(null);
  /** The last change refused on this phone: only the owner may make it. */
  readonly refused = signal<BuildEventKind | null>(null);
  private started = false;

  readonly state = computed(() => foldBuild(this.events()));
  readonly levels = computed(() => stockLevels(this.state().movements));
  readonly items = computed(() =>
    [...this.state().items.values()].sort((a, b) =>
      a.name.en.localeCompare(b.name.en),
    ),
  );
  readonly stores = computed(() =>
    [...this.state().stores.values()].filter((s) => !s.archived),
  );
  readonly elements = computed(() =>
    [...this.state().elements.values()].sort((a, b) =>
      a.code.localeCompare(b.code, undefined, { numeric: true }),
    ),
  );
  /** Pours, newest first. */
  readonly pours = computed(() =>
    [...this.state().pours.values()].sort((a, b) =>
      b.pouredOn.localeCompare(a.pouredOn),
    ),
  );
  readonly inspections = computed(() => [...this.state().inspections.values()]);
  /** All events, for the diary. */
  readonly log = this.events.asReadonly();
  /**
   * The owner decides (`build.manage`); the crew (`build.record`) records
   * what they see. The demo, with nobody signed in, is the owner's.
   */
  readonly canManage = computed(
    () => this.demo || this.session.can('build.manage'),
  );
  /** Who uses this phone now, for what is kept on it (undo history). */
  readonly who = computed<string | null>(
    () => this.session.me()?.staffId ?? (this.demo ? 'demo' : null),
  );
  /** Every task and where it stands today, in the park's time (ADR-0054). */
  readonly taskViews = computed(() => {
    const s = this.state();
    return taskViews(s.tasks, s.taskProgress, parkDay(new Date()));
  });
  /** Records two phones edited from the same version. */
  readonly conflicts = computed(() => conflicts(this.events()));
  private readonly latest = computed(() => latestSaves(this.events()));
  /** Each element's upkeep, by element id. */
  readonly upkeepViews = computed(() => {
    const s = this.state();
    const now = new Date();
    const views = new Map<string, UpkeepView[]>();
    for (const e of s.elements.values()) {
      views.set(
        e.id,
        upkeepOf(e, s.upkeep.values(), s.upkeepDone.values(), now),
      );
    }
    return views;
  });
  /**
   * Elements closed until someone acts: a fault found at the last
   * inspection, or an upkeep check overdue.
   */
  readonly closed = computed(() => {
    const now = new Date();
    const inspections = this.inspections();
    const out = new Map<string, readonly ('fault' | 'upkeep')[]>();
    for (const e of this.elements()) {
      const why: ('fault' | 'upkeep')[] = [];
      if (elementInspectionStatus(e, inspections, now).closed)
        why.push('fault');
      if (upkeepClosed(this.upkeepViews().get(e.id) ?? [])) why.push('upkeep');
      if (why.length) out.set(e.id, why);
    }
    return out;
  });
  readonly palms = computed(() =>
    [...this.state().palms.values()].sort((a, b) =>
      a.code.localeCompare(b.code, undefined, { numeric: true }),
    ),
  );
  readonly shopping = computed(() =>
    shoppingList(this.state().items.values(), this.levels()),
  );

  readonly palmViews = computed(() => {
    const s = this.state();
    const today = parkDay(new Date());
    const elements = [...s.elements.values()];
    const views = new Map<string, PalmView>();
    for (const palm of s.palms.values()) {
      const pull = palmPull(currentLoads(s.loads.values(), palm.id));
      const on = elements.filter((e) => e.palmIds.includes(palm.id)).length;
      views.set(palm.id, {
        pull,
        status: palmStatus(
          currentSignOff(s.signOffs.values(), palm.id),
          pull,
          today,
        ),
        flags: palmFlags({
          palm,
          pull,
          elements: on,
          pullTests: testsOf(s.pullTests.values(), palm.id).length,
        }),
        elements: on,
      });
    }
    return views;
  });

  readonly palmStates = computed(
    () =>
      new Map(
        [...this.palmViews()].map(([id, v]) => [id, v.status.state] as const),
      ),
  );

  /** Loads the phone's log once, then sends and pulls when there's a signal. */
  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    await this.reload();
    this.loaded.set(true);
    globalThis.addEventListener?.('online', () => void this.syncNow());
    void this.syncNow();
  }

  /** Saves one change on this phone; it goes to the server when it can. */
  async record<K extends BuildEventKind>(
    kind: K,
    data: BuildEventData[K],
  ): Promise<void> {
    // The server refuses it too; this keeps it off the phone's outbox and
    // tells the crew member why nothing changed.
    if (!canRecord(kind, this.canManage())) {
      this.refused.set(kind);
      return;
    }
    const draft = buildEvent('', kind, '', null, data);
    const key = recordKey(draft);
    const base = key ? this.latest().get(key)?.id : undefined;
    const event = buildEvent(
      crypto.randomUUID(),
      kind,
      new Date().toISOString(),
      this.session.me()?.staffId ?? null,
      data,
      base,
    );
    await this.sync.record(event);
    this.events.update((all) => [...all, event]);
    this.pending.set(await this.sync.pendingCount());
    void this.syncNow();
  }

  /**
   * Deletes a palm and takes it off the elements hanging on it. Returns
   * what it changed, for an undo; null when an element on it is handed
   * over (that record stays as it was handed over).
   */
  async deletePalm(palm: Palm): Promise<PalmDeletion | null> {
    const users = palmUsers(palm, this.state().elements.values());
    if (users.some((e) => e.stage === 'handed-over')) return null;
    for (const e of users) {
      await this.record('element.saved', withoutPalm(e, palm.id));
    }
    await this.record('palm.saved', {
      ...palm,
      deletedAt: new Date().toISOString(),
    });
    return { palm, elements: users };
  }

  /** Puts back what `deletePalm` took away. */
  async restorePalm(d: PalmDeletion): Promise<void> {
    await this.record('palm.saved', { ...d.palm, deletedAt: null });
    for (const e of d.elements) await this.record('element.saved', e);
  }

  /** Shrinks a photo, keeps it on the phone, and returns its id. */
  async addPhoto(file: Blob): Promise<string> {
    const photo = await preparePhoto(file);
    const id = crypto.randomUUID();
    await this.sync.keepPhoto(id, photo.bytes);
    this.pending.set(await this.sync.pendingCount());
    return id;
  }

  async photoUrl(id: string): Promise<string | null> {
    const bytes = await this.sync.photo(id);
    // A data: URL, not a blob: one: the CSP's img-src allows data: only.
    return bytes ? toDataUrl(bytes) : null;
  }

  async syncNow(): Promise<BuildSyncResult | null> {
    if (this.syncing()) return null;
    this.syncing.set(true);
    try {
      const result = await this.sync.sync();
      this.lastSync.set(result);
      if (result.received > 0) await this.reload();
      this.pending.set(result.pending);
      this.rejected.set((await this.sync.rejected()).length);
      return result;
    } finally {
      this.syncing.set(false);
    }
  }

  private async reload(): Promise<void> {
    this.events.set(await this.sync.events());
    this.pending.set(await this.sync.pendingCount());
  }
}

function toDataUrl(bytes: ArrayBuffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([bytes], { type: 'image/jpeg' }));
  });
}

/** What deleting a palm changed. */
export interface PalmDeletion {
  readonly palm: Palm;
  /** The elements it hung on, as they were. */
  readonly elements: readonly CourseElement[];
}
