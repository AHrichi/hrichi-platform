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
  type ErrorGroup,
  groupErrors,
  FREE_LIMITS,
  type HealthLevel,
  parkDay,
  percentOf,
  phoneLevel,
  type ServerHealth,
  usageLevel,
  worstLevel,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton, type BadgeVariant, AhFoldSection } from '@ah/ui';
import { GabesI18n } from '../i18n/gabes-i18n';
import { isolate } from '../i18n/isolate';
import { BUILD } from '../park/build-stamp';
import { CheckSync } from '../park/check-sync';
import { ParkSession } from '../park/park-session';
import { PARK_REMOTE } from '../park/park-remote.token';

interface Meter {
  readonly key: 'database' | 'storage' | 'backups';
  readonly used: number;
  readonly limit: number;
  readonly level: HealthLevel;
}

const VARIANT: Record<HealthLevel, BadgeVariant> = {
  ok: 'success',
  warning: 'warning',
  danger: 'danger',
};

/**
 * Feature 22: the system health page (review §3.7). The owner
 * (`staff.manage`) sees the last backup and the server's space against
 * the free plans' limits; everyone sees what waits on their own phone.
 */
@Component({
  selector: 'ga-health-screen',
  imports: [AhFoldSection, AhBadge, AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './health-screen.html',
  styleUrls: ['../inputs/inputs.scss', './health-screen.scss'],
})
export class HealthScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly session = inject(ParkSession);
  protected readonly sync = inject(CheckSync);
  /** The build this phone runs, to compare with the reports. */
  protected readonly build = BUILD;
  private readonly remote = inject(PARK_REMOTE);

  protected readonly server = signal<ServerHealth | null>(null);
  /** Errors on phones in the last 7 days, grouped. */
  protected readonly errors = signal<readonly ErrorGroup[] | null>(null);
  protected readonly failure = signal('');
  protected readonly loading = signal(false);
  private readonly now = signal(new Date());

  protected readonly backup = computed<HealthLevel | null>(() => {
    const s = this.server();
    return s ? backupLevel(s.lastBackup?.finishedAt ?? null, this.now()) : null;
  });

  protected readonly meters = computed<readonly Meter[]>(() => {
    const s = this.server();
    if (!s) return [];
    const meter = (key: Meter['key'], used: number, limit: number): Meter => ({
      key,
      used,
      limit,
      level: usageLevel(used, limit),
    });
    return [
      meter('database', s.databaseBytes, FREE_LIMITS.databaseBytes),
      meter('storage', s.storageBytes, FREE_LIMITS.storageBytes),
      ...(s.lastBackup
        ? [
            meter(
              'backups',
              backupsKeptEstimate(s.lastBackup.sizeBytes),
              FREE_LIMITS.backupBytes,
            ),
          ]
        : []),
    ];
  });

  protected readonly phone = computed(() =>
    phoneLevel(this.sync.queue(), this.now()),
  );

  protected readonly overall = computed(() =>
    worstLevel([
      this.phone(),
      ...(this.backup() ? [this.backup() as HealthLevel] : []),
      ...this.meters().map((m) => m.level),
      ...((this.errors()?.length ?? 0) > 0 ? (['warning'] as const) : []),
    ]),
  );

  protected readonly refused = computed(() =>
    this.sync.everything().filter((i) => i.status === 'rejected'),
  );

  constructor() {
    void this.load();
  }

  /** Build stamps as a list, each kept left to right in any language. */
  protected isolated(builds: readonly string[]): string {
    return this.i18n.list(builds.map(isolate));
  }

  protected variant(level: HealthLevel): BadgeVariant {
    return VARIANT[level];
  }

  protected size(bytes: number): string {
    const t = this.i18n.t().health;
    return bytes >= 1_000_000_000
      ? t.gigabytes(this.i18n.decimal(bytes / 1_000_000_000, 1))
      : t.megabytes(
          // Small sizes keep their decimals: a few photos aren't "0 MB".
          this.i18n.decimal(
            Math.max(bytes / 1_000_000, bytes > 0 ? 0.01 : 0),
            bytes < 1e6 ? 2 : bytes < 10e6 ? 1 : 0,
          ),
        );
  }

  protected usedText(m: Meter): string {
    return this.i18n
      .t()
      .health.used(
        this.size(m.used),
        this.size(m.limit),
        this.i18n.num(percentOf(m.used, m.limit)),
      );
  }

  protected percent(m: Meter): number {
    return Math.min(100, percentOf(m.used, m.limit));
  }

  /** "14:05" today, "29 Nov 2026, 14:05" before. */
  protected moment(iso: string): string {
    const day = parkDay(new Date(iso));
    return day === parkDay(this.now())
      ? this.i18n.time(iso)
      : `${this.i18n.day(day)}, ${this.i18n.time(iso)}`;
  }

  protected async load(): Promise<void> {
    this.now.set(new Date());
    if (!this.session.can('staff.manage')) return;
    const t = this.i18n.t().health;
    this.loading.set(true);
    this.failure.set('');
    try {
      const since = new Date(
        this.now().getTime() - 7 * 86_400_000,
      ).toISOString();
      const [server, errors] = await Promise.all([
        this.remote.systemHealth(),
        this.remote.errorReports(since),
      ]);
      this.server.set(server);
      this.errors.set(groupErrors(errors));
    } catch (error) {
      this.failure.set(
        remoteErrorKind(error) === 'offline' ? t.offline : t.failed,
      );
    } finally {
      this.loading.set(false);
    }
  }

  protected async again(): Promise<void> {
    await this.sync.flush();
    await this.load();
  }
}
