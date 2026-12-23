import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  backupLevel,
  backupsKeptEstimate,
  connectionLevel,
  type ErrorGroup,
  FREE_LIMITS,
  groupErrors,
  type HealthLevel,
  percentOf,
  type ServerCounts,
  type ServerHealth,
  usageLevel,
} from '@ah/products/gabes/domain';
import {
  AhBadge,
  AhButton,
  AhProgressBar,
  type BadgeVariant,
  type ProgressBarVariant,
} from '@ah/ui';
import { BUILD } from '../../park/build-stamp';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { PageLead } from '../help/page-lead';
import { AdminI18n } from './admin-i18n';

interface Meter {
  readonly key: 'database' | 'storage' | 'backups';
  readonly used: number;
  readonly limit: number;
  readonly level: HealthLevel;
}

const BADGE: Record<HealthLevel, BadgeVariant> = {
  ok: 'success',
  warning: 'warning',
  danger: 'danger',
};
const BAR: Record<HealthLevel, ProgressBarVariant> = {
  ok: 'success',
  warning: 'warning',
  danger: 'danger',
};

const COUNT_KEYS: readonly (keyof ServerCounts)[] = [
  'onNow',
  'devices',
  'staff',
  'pushDevices',
  'errorsWeek',
  'audit',
];

/**
 * Resources (ADR-0055, from feature 22's health page): the server against
 * the free plans' limits, its biggest tables and folders, connections,
 * the last backup, errors on phones in the last 7 days, and this phone.
 * Needs `staff.manage`; the database checks it.
 */
@Component({
  selector: 'ga-resources-screen',
  imports: [AhBadge, AhButton, AhProgressBar, PageLead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resources-screen.html',
  styleUrls: ['../build.scss', './resources-screen.scss'],
})
export class ResourcesScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly admin = inject(AdminI18n);
  protected readonly store = inject(BuildStore);
  private readonly remote = inject(PARK_REMOTE);

  protected readonly build = BUILD;
  protected readonly countKeys = COUNT_KEYS;
  protected readonly server = signal<ServerHealth | null>(null);
  protected readonly errors = signal<readonly ErrorGroup[]>([]);
  protected readonly failure = signal('');
  protected readonly loading = signal(false);
  protected readonly checkedAt = signal<string | null>(null);
  protected readonly space = signal<{ used: number; quota: number } | null>(
    null,
  );
  protected readonly online = signal(globalThis.navigator?.onLine ?? true);

  protected readonly meters = computed<readonly Meter[]>(() => {
    const s = this.server();
    if (!s) return [];
    const meter = (key: Meter['key'], used: number, limit: number): Meter => ({
      key,
      used,
      limit,
      level: usageLevel(used, limit),
    });
    const out = [
      meter('database', s.databaseBytes, FREE_LIMITS.databaseBytes),
      meter('storage', s.storageBytes, FREE_LIMITS.storageBytes),
    ];
    if (s.lastBackup) {
      out.push(
        meter(
          'backups',
          backupsKeptEstimate(s.lastBackup.sizeBytes),
          FREE_LIMITS.backupBytes,
        ),
      );
    }
    return out;
  });

  protected readonly backup = computed<HealthLevel | null>(() => {
    const s = this.server();
    return s ? backupLevel(s.lastBackup?.finishedAt ?? null, new Date()) : null;
  });

  protected readonly connections = computed<HealthLevel | null>(() => {
    const s = this.server();
    return s?.connections === undefined || s.maxConnections === undefined
      ? null
      : connectionLevel(s.connections, s.maxConnections);
  });

  /** Each table against the biggest, for the bars. */
  protected readonly biggest = computed(
    () => this.server()?.tables?.[0]?.bytes ?? 1,
  );

  constructor() {
    void this.check();
    void this.measure();
  }

  protected badge(level: HealthLevel): BadgeVariant {
    return BADGE[level];
  }

  protected bar(level: HealthLevel): ProgressBarVariant {
    return BAR[level];
  }

  protected usedText(m: Meter): string {
    return this.admin
      .t()
      .resources.of(
        this.admin.bytes(m.used),
        this.admin.bytes(m.limit),
        this.i18n.n(percentOf(m.used, m.limit), 0),
      );
  }

  protected percent(m: Meter): number {
    return Math.min(100, percentOf(m.used, m.limit));
  }

  protected when(iso: string): string {
    return this.admin
      .t()
      .resources.backupAt(
        this.i18n.day(iso.slice(0, 10)),
        this.i18n.app.time(iso),
      );
  }

  protected ago(iso: string): string {
    return this.admin.ago(iso, new Date());
  }

  protected async check(): Promise<void> {
    if (this.loading()) return;
    const t = this.admin.t().resources;
    this.loading.set(true);
    this.failure.set('');
    this.online.set(globalThis.navigator?.onLine ?? true);
    try {
      const since = new Date(Date.now() - 7 * 864e5).toISOString();
      const [server, reports] = await Promise.all([
        this.remote.systemHealth(),
        this.remote.errorReports(since),
      ]);
      this.server.set(server);
      this.errors.set(groupErrors(reports).slice(0, 8));
      this.checkedAt.set(new Date().toISOString());
    } catch (error) {
      this.failure.set(
        remoteErrorKind(error) === 'offline' ? t.offline : t.failed,
      );
    } finally {
      this.loading.set(false);
    }
  }

  /** What this browser keeps for the app: its offline copy and the queue. */
  private async measure(): Promise<void> {
    try {
      const e = await globalThis.navigator?.storage?.estimate?.();
      if (e?.usage !== undefined && e.quota) {
        this.space.set({ used: e.usage, quota: e.quota });
      }
    } catch {
      // Not known on this browser: the page says so.
    }
  }
}
