import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  AUDIT_PAGE,
  AUDIT_TABLES,
  type AuditChange,
  type AuditEntry,
  auditChanges,
  isAuditTable,
  isDate,
  type Localized,
  type Role,
  parkDay,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { PARK_REMOTE } from '../park/park-remote.token';

const MAX_TEXT = 120;

/**
 * Each value keeps its own direction (U+2068 … U+2069): a Latin name in an
 * Arabic line, or digits, can't reorder the words around them.
 */
const isolate = (text: string) => `\u2068${text}\u2069`;
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

function isLocalized(v: unknown): v is Localized {
  return (
    typeof v === 'object' && v !== null && 'ar' in v && 'fr' in v && 'en' in v
  );
}

/**
 * Feature 23: the audit log, newest first, for the owner (`staff.manage`).
 * The database writes it from triggers; this screen only reads it, a page
 * at a time, all of it or one kind of change.
 */
@Component({
  selector: 'ga-audit-screen',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './audit-screen.html',
  styleUrls: ['../inputs/inputs.scss', './audit-screen.scss'],
})
export class AuditScreen {
  protected readonly i18n = inject(GabesI18n);
  private readonly board = inject(ParkBoard);
  private readonly remote = inject(PARK_REMOTE);
  protected readonly tables = AUDIT_TABLES;

  protected readonly entries = signal<readonly AuditEntry[]>([]);
  protected readonly table = signal<string | null>(null);
  protected readonly loaded = signal(false);
  protected readonly ended = signal(false);
  protected readonly busy = signal(false);
  protected readonly failure = signal('');
  /** The team's roles, to name a role id. */
  private readonly roles = signal<readonly Role[]>([]);

  /** The tables in the language's alphabetical order. */
  protected readonly tableChoices = computed(() => {
    const names = this.i18n.t().audit.tables;
    return [...AUDIT_TABLES].sort((a, b) =>
      names[a].localeCompare(names[b], this.i18n.locale()),
    );
  });

  constructor() {
    if (!this.board.loaded()) void this.board.load();
    void this.more();
    this.remote.roles().then(
      (roles) => this.roles.set(roles),
      () => undefined, // ids stay as they are
    );
  }

  protected tableName(table: string): string {
    return isAuditTable(table) ? this.i18n.t().audit.tables[table] : table;
  }

  protected headline(e: AuditEntry): string {
    const t = this.i18n.t().audit;
    return t.headline(t.actions[e.action], this.tableName(e.table));
  }

  protected subject(e: AuditEntry): string {
    return e.subject === null || e.subject === undefined
      ? ''
      : this.show('subject', e.subject, e.table);
  }

  protected byline(e: AuditEntry): string {
    const t = this.i18n.t().audit;
    const day = parkDay(new Date(e.at));
    return t.by(
      isolate(e.actorName ?? t.system),
      isolate(`${this.i18n.day(day)}, ${this.i18n.time(e.at)}`),
    );
  }

  protected changes(e: AuditEntry): AuditChange[] {
    return auditChanges(e);
  }

  protected changeText(e: AuditEntry, c: AuditChange): string {
    const t = this.i18n.t().audit;
    const field = t.fields[c.field] ?? c.field;
    if (e.action === 'update') {
      return t.change(
        field,
        isolate(this.show(c.field, c.before, e.table)),
        isolate(this.show(c.field, c.after, e.table)),
      );
    }
    return t.value(
      field,
      isolate(
        this.show(c.field, e.action === 'insert' ? c.after : c.before, e.table),
      ),
    );
  }

  /** A stored value in words: names for ids, dates as dates, and so on. */
  protected show(field: string, v: unknown, table = ''): string {
    const t = this.i18n.t();
    if (v === null || v === undefined || v === '') return t.audit.empty;
    if (typeof v === 'boolean') return v ? t.audit.yes : t.audit.no;
    if (field === 'amount_millimes' && typeof v === 'number') {
      return this.i18n.money(v);
    }
    if (field === 'weekday' && typeof v === 'number') {
      return this.i18n.weekday(v);
    }
    if ((field === 'opens' || field === 'closes') && typeof v === 'string') {
      return v.slice(0, 5); // "18:00:00" as "18:00"
    }
    if (field === 'key' && table === 'park_text' && typeof v === 'string') {
      const names: Record<string, string> = t.parkEditor.textNames;
      if (v in names) return names[v] as string;
    }
    if (typeof v === 'number') return this.i18n.num(v);
    if (isLocalized(v)) return this.cut(v[this.i18n.lang()]);
    if (Array.isArray(v)) {
      return this.i18n.list(v.map((x) => this.show(field, x, table)));
    }
    if (typeof v !== 'string') return this.cut(JSON.stringify(v));
    const named = this.named(field, v, table);
    if (named) return named;
    const person = this.board.staff().find((s) => s.id === v);
    if (person) return person.fullName;
    const activity = this.board.activity(v);
    if (activity) return activity.name[this.i18n.lang()];
    if (v in t.roles) return t.roles[v as keyof typeof t.roles];
    if (v in t.qualifications.kinds) {
      return t.qualifications.kinds[v as keyof typeof t.qualifications.kinds];
    }
    if (isDate(v)) return this.i18n.day(v);
    if (ISO_TIME.test(v) && !Number.isNaN(Date.parse(v))) {
      return `${this.i18n.day(parkDay(new Date(v)))}, ${this.i18n.time(v)}`;
    }
    return this.cut(v);
  }

  protected choose(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.table.set(value || null);
    this.entries.set([]);
    this.ended.set(false);
    this.loaded.set(false);
    void this.more();
  }

  protected async more(): Promise<void> {
    if (this.busy()) return;
    const t = this.i18n.t().audit;
    this.busy.set(true);
    this.failure.set('');
    try {
      const last = this.entries().at(-1);
      const page = await this.remote.auditLog(
        last?.id ?? null,
        AUDIT_PAGE,
        this.table(),
      );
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

  /** A code with a name of its own: a role, or a kind of something. */
  private named(field: string, v: string, table: string): string | null {
    const t = this.i18n.t();
    if (field === 'role_id' || table === 'role') {
      const role = this.roles().find((r) => r.id === v);
      if (role) return role.name[this.i18n.lang()];
    }
    if (field !== 'kind') return null;
    const kinds: Record<string, Record<string, string>> = {
      activity: t.activityAdmin.kinds,
      equipment: t.equipment.kinds,
      inspection_plan: t.inspections.kinds,
      qualification: t.qualifications.kinds,
    };
    return kinds[table]?.[v] ?? null;
  }

  private cut(text: string): string {
    return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text;
  }
}
