import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  AUDIT_PAGE,
  type AuditChange,
  type AuditEntry,
  auditChanges,
  isLogTable,
  LOG_AREA_KEYS,
  LOG_AREAS,
  LOG_PERIODS,
  type LogArea,
  type LogPeriod,
  logAreaOf,
  logDays,
  logVerb,
  periodStart,
  type Role,
  type StaffMember,
  SYSTEM_ACTOR,
} from '@ah/products/gabes/domain';
import {
  AhButton,
  AhSegmentedControl,
  type FilterChip,
  type FilterChipTone,
  FilterChips,
} from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { PageLead } from '../help/page-lead';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { AdminI18n } from './admin-i18n';

const MAX_TEXT = 120;
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Each value keeps its own direction inside a line of another language. */
const isolate = (text: string) => `\u2068${text}\u2069`;

const TONES: Record<LogArea, FilterChipTone> = {
  team: 'special',
  visitors: 'info',
  plans: 'accent',
  park: 'neutral',
};

function isLocalized(v: unknown): v is Record<'ar' | 'fr' | 'en', string> {
  return typeof v === 'object' && v !== null && 'ar' in v && 'en' in v;
}

/**
 * The action log (ADR-0055): who did what and when, as the database
 * writes it from its triggers (feature 23), for whoever holds
 * `staff.manage`. Filtered on the server, a page at a time;
 * `?who=<staff id>` opens on one person.
 */
@Component({
  selector: 'ga-log-screen',
  imports: [AhButton, AhSegmentedControl, FilterChips, PageLead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './log-screen.html',
  styleUrls: ['../build.scss', './log-screen.scss'],
})
export class LogScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly admin = inject(AdminI18n);
  private readonly remote = inject(PARK_REMOTE);

  protected readonly systemActor = SYSTEM_ACTOR;
  protected readonly entries = signal<readonly AuditEntry[]>([]);
  protected readonly staff = signal<readonly StaffMember[]>([]);
  private readonly roles = signal<readonly Role[]>([]);
  protected readonly loaded = signal(false);
  protected readonly ended = signal(false);
  protected readonly busy = signal(false);
  protected readonly failure = signal('');

  protected readonly who = signal(
    inject(ActivatedRoute).snapshot.queryParamMap.get('who') ?? '',
  );
  protected readonly areas = signal<readonly LogArea[]>([...LOG_AREA_KEYS]);
  protected readonly period = signal<LogPeriod>('week');

  protected readonly filtered = computed(
    () =>
      this.who() !== '' ||
      this.areas().length !== LOG_AREA_KEYS.length ||
      this.period() !== 'week',
  );

  protected readonly areaChips = computed<FilterChip<LogArea>[]>(() => {
    const words = this.admin.t().log.areas;
    return LOG_AREA_KEYS.map((value) => ({
      value,
      label: words[value],
      tone: TONES[value],
    }));
  });

  protected readonly periods = computed(() => {
    const words = this.admin.t().log.periods;
    return LOG_PERIODS.map((value) => ({ value, label: words[value] }));
  });

  protected readonly days = computed(() => logDays(this.entries()));

  constructor() {
    void this.more();
    this.remote.staffList().then(
      (staff) =>
        this.staff.set(
          [...staff].sort((a, b) => a.fullName.localeCompare(b.fullName)),
        ),
      () => undefined,
    );
    this.remote.roles().then(
      (roles) => this.roles.set(roles),
      () => undefined,
    );
  }

  protected pickWho(event: Event): void {
    this.who.set((event.target as HTMLSelectElement).value);
    this.again();
  }

  protected pickAreas(areas: readonly LogArea[]): void {
    this.areas.set(areas);
    this.again();
  }

  protected pickPeriod(period: LogPeriod): void {
    this.period.set(period);
    this.again();
  }

  protected showAll(): void {
    this.who.set('');
    this.areas.set([...LOG_AREA_KEYS]);
    this.period.set('all');
    this.again();
  }

  protected area(e: AuditEntry): LogArea | null {
    return logAreaOf(e.table);
  }

  protected areaName(e: AuditEntry): string {
    const a = this.area(e);
    return a ? this.admin.t().log.areas[a] : '';
  }

  /** "Fares marked paid: Ticket · Gharbi". */
  protected line(e: AuditEntry): string {
    const t = this.admin.t().log;
    const who = isolate(e.actorName ?? t.system);
    const verb = logVerb(e);
    const subject = this.subject(e);
    if (verb === 'password-chosen' && e.actorId === e.rowKey) {
      return t.ownPassword(who);
    }
    const table = isLogTable(e.table) ? t.tables[e.table] : e.table;
    const thing = subject ? `${table} · ${isolate(subject)}` : table;
    return t.line(who, t.verbs[verb], thing);
  }

  protected time(e: AuditEntry): string {
    return this.i18n.app.time(e.at);
  }

  protected dayName(day: string): string {
    return this.i18n.day(day);
  }

  protected changes(e: AuditEntry): AuditChange[] {
    if (e.table === 'staff_password' || e.table === 'staff_session') {
      return auditChanges(e).filter((c) => c.field !== 'password');
    }
    return auditChanges(e);
  }

  protected changeText(e: AuditEntry, c: AuditChange): string {
    const t = this.admin.t().log;
    const field = t.fields[c.field] ?? c.field;
    if (e.action === 'update' && e.table !== 'staff_session') {
      return t.change(
        field,
        isolate(this.show(c.field, c.before)),
        isolate(this.show(c.field, c.after)),
      );
    }
    return t.value(
      field,
      isolate(
        this.show(
          c.field,
          e.action === 'insert' ? c.after : (c.before ?? c.after),
        ),
      ),
    );
  }

  protected async more(): Promise<void> {
    if (this.busy()) return;
    const t = this.admin.t().log;
    this.busy.set(true);
    this.failure.set('');
    try {
      const last = this.entries().at(-1);
      const areas = this.areas();
      const page = await this.remote.auditLog(last?.id ?? null, AUDIT_PAGE, {
        tables:
          areas.length === LOG_AREA_KEYS.length
            ? null
            : areas.flatMap((a) => [...LOG_AREAS[a]]),
        actor: this.who() || null,
        since: periodStart(this.period(), new Date()),
      });
      this.entries.update((all) => [...all, ...page]);
      this.ended.set(page.length < AUDIT_PAGE);
    } catch (error) {
      this.failure.set(
        remoteErrorKind(error) === 'offline' ? t.offline : t.failed,
      );
    } finally {
      this.busy.set(false);
      this.loaded.set(true);
    }
  }

  private again(): void {
    this.entries.set([]);
    this.ended.set(false);
    this.loaded.set(false);
    if (this.areas().length === 0) {
      this.loaded.set(true);
      this.ended.set(true);
      return;
    }
    void this.more();
  }

  private subject(e: AuditEntry): string {
    const s = e.subject;
    if (s === null || s === undefined || s === '') return '';
    if (typeof s === 'string') {
      return this.staff().find((m) => m.id === s)?.fullName ?? this.cut(s);
    }
    if (isLocalized(s)) return this.cut(s[this.i18n.lang()] || s.en);
    return this.cut(JSON.stringify(s));
  }

  /** A stored value in words: names for ids, dates as dates. */
  private show(field: string, v: unknown): string {
    const t = this.admin.t().log;
    if (v === null || v === undefined || v === '') return t.empty;
    if (typeof v === 'boolean') return v ? t.yes : t.no;
    if (typeof v === 'number') return this.i18n.n(v, 2);
    if (isLocalized(v)) return this.cut(v[this.i18n.lang()] || v.en);
    if (Array.isArray(v)) {
      return v.map((x) => this.show(field, x)).join(', ');
    }
    if (typeof v !== 'string') return this.cut(JSON.stringify(v));
    if (field === 'role_id') {
      const role = this.roles().find((r) => r.id === v);
      if (role) return this.i18n.local(role.name);
    }
    if (v in t.words) return t.words[v] ?? v;
    const person = this.staff().find((m) => m.id === v);
    if (person) return person.fullName;
    if (DAY.test(v)) return this.i18n.day(v);
    if (ISO_TIME.test(v) && !Number.isNaN(Date.parse(v))) {
      return `${this.i18n.day(v.slice(0, 10))}, ${this.i18n.app.time(v)}`;
    }
    return this.cut(v);
  }

  private cut(text: string): string {
    return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text;
  }
}
