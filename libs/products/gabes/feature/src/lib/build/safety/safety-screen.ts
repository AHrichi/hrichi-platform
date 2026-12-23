import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  GUIDE_TOPICS,
  GUIDES,
  type GuideTopic,
  isApproved,
  parkDay,
  type Permit,
  PERMIT_CHECKS,
  type PermitKind,
  permitReady,
} from '@ah/products/gabes/domain';
import { tutorialsForGuide } from '@ah/products/gabes/domain/howto';
import { AhBadge, AhButton, AhFoldSection } from '@ah/ui';
import { map } from 'rxjs';
import { ParkSession } from '../../park/park-session';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { PageLead } from '../help/page-lead';

type SafetyTab = 'guides' | 'emergency' | 'permits' | 'talks';
const TABS: readonly SafetyTab[] = ['guides', 'emergency', 'permits', 'talks'];

/** Tunisia's emergency numbers (to check against the local authorities). */
const NUMBERS = [
  { tel: '190', key: 'samu' },
  { tel: '198', key: 'civil' },
  { tel: '197', key: 'police' },
] as const;

/** The site's details for the ambulance: kept on this phone. */
interface SiteInfo {
  readonly address: string;
  readonly hospital: string;
  readonly firstAider: string;
}
const SITE_KEY = 'gabes.build.emergency-site';
const TICKS_KEY = 'gabes.build.before-up';

function readSite(): SiteInfo {
  const empty: SiteInfo = { address: '', hospital: '', firstAider: '' };
  try {
    const raw = JSON.parse(
      globalThis.localStorage?.getItem(SITE_KEY) ?? 'null',
    );
    if (!raw || typeof raw !== 'object') return empty;
    const text = (k: keyof SiteInfo) =>
      typeof raw[k] === 'string' ? (raw[k] as string).slice(0, 500) : '';
    return {
      address: text('address'),
      hospital: text('hospital'),
      firstAider: text('firstAider'),
    };
  } catch {
    return empty;
  }
}

/** Today's ticks: they start fresh each day. */
function readTicks(day: string): number[] {
  try {
    const raw = JSON.parse(
      globalThis.localStorage?.getItem(TICKS_KEY) ?? 'null',
    );
    if (raw?.day !== day || !Array.isArray(raw.ticks)) return [];
    return raw.ticks.filter((n: unknown) => Number.isInteger(n));
  } catch {
    return [];
  }
}

interface PermitDraft {
  readonly kind: PermitKind;
  readonly elementId: string;
  readonly place: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly checks: readonly string[];
}

interface TalkDraft {
  readonly on: string;
  readonly topic: string;
  readonly points: string;
  readonly attendees: string;
}

/** A datetime-local value for now, in the phone's time. */
function localNow(plusHours = 0): string {
  const d = new Date(Date.now() + plusHours * 3_600_000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/**
 * Safety (ADR-0037): the tool guides, each a draft until the owner approves
 * it in a language; permits for hot work and work at height; the talks.
 */
@Component({
  selector: 'ga-safety-screen',
  imports: [PageLead, AhFoldSection, AhBadge, AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './safety-screen.html',
  styleUrls: ['../build.scss', './safety-screen.scss'],
})
export class SafetyScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  private readonly session = inject(ParkSession);

  protected readonly topics = GUIDE_TOPICS;
  protected readonly tabs = TABS;
  protected readonly numbers = NUMBERS;
  protected readonly guideCount = GUIDES.length;
  protected readonly tab = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(
      map((q) => {
        const t = q.get('tab') as SafetyTab | null;
        return t && TABS.includes(t) ? t : 'guides';
      }),
    ),
    { initialValue: 'guides' as SafetyTab },
  );
  protected readonly topic = signal<GuideTopic | null>(null);
  protected readonly shownTopics = computed(() => {
    const k = this.topic();
    return k ? [k] : GUIDE_TOPICS;
  });
  protected readonly approvedCount = computed(
    () => GUIDES.filter((g) => this.approved(g.id)).length,
  );

  protected readonly site = signal<SiteInfo>(readSite());
  protected readonly siteSaved = signal(false);
  private readonly today = new Date().toISOString().slice(0, 10);
  protected readonly ticked = signal<readonly number[]>(readTicks(this.today));
  protected readonly kinds: readonly PermitKind[] = ['hot-work', 'height'];
  protected readonly permit = signal<PermitDraft | null>(null);
  protected readonly permitBad = signal(false);
  protected readonly closing = signal<string | null>(null);
  protected readonly closeNote = signal('');
  protected readonly talk = signal<TalkDraft | null>(null);
  protected readonly talkBad = signal(false);

  protected readonly permits = computed(() =>
    [...this.store.state().permits.values()].sort((a, b) =>
      b.startsAt.localeCompare(a.startsAt),
    ),
  );
  protected readonly talks = computed(() =>
    [...this.store.state().talks.values()].sort((a, b) =>
      b.at.localeCompare(a.at),
    ),
  );

  protected guidesOf(topic: GuideTopic) {
    return GUIDES.filter((g) => g.topic === topic);
  }

  protected videoCount(id: string): number {
    return tutorialsForGuide(id).length;
  }

  protected saveSite(change: Partial<SiteInfo>): void {
    const next = { ...this.site(), ...change };
    this.site.set(next);
    globalThis.localStorage?.setItem(SITE_KEY, JSON.stringify(next));
    this.siteSaved.set(true);
  }

  protected tick(i: number, on: boolean): void {
    const next = on
      ? [...new Set([...this.ticked(), i])]
      : this.ticked().filter((x) => x !== i);
    this.ticked.set(next);
    globalThis.localStorage?.setItem(
      TICKS_KEY,
      JSON.stringify({ day: this.today, ticks: next }),
    );
  }

  /** Asking before approving every draft at once. */
  protected readonly confirmAll = signal(false);

  /**
   * Approves every guide still a draft in this language, after the owner
   * confirms they have read them: one approval per guide, as if each was
   * approved on its own page.
   */
  protected async approveAll(): Promise<void> {
    const lang = this.i18n.lang();
    const at = new Date().toISOString();
    for (const g of GUIDES) {
      if (this.approved(g.id)) continue;
      await this.store.record('guide.approved', { guideId: g.id, lang, at });
    }
    this.confirmAll.set(false);
  }

  protected approved(id: string): boolean {
    return isApproved(this.store.state().approvals, id, this.i18n.lang());
  }

  protected checksOf(kind: PermitKind) {
    return PERMIT_CHECKS[kind];
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected time(iso: string): string {
    return `${this.i18n.day(parkDay(new Date(iso)))} ${this.i18n.app.time(iso)}`;
  }

  // ---- permits ----

  protected startPermit(): void {
    this.permit.set({
      kind: 'hot-work',
      elementId: '',
      place: '',
      startsAt: localNow(),
      endsAt: localNow(4),
      checks: [],
    });
    this.permitBad.set(false);
  }

  protected patchPermit(change: Partial<PermitDraft>): void {
    this.permit.update((p) => (p ? { ...p, ...change } : p));
  }

  protected toggleCheck(id: string, on: boolean): void {
    this.permit.update((p) =>
      p
        ? {
            ...p,
            checks: on ? [...p.checks, id] : p.checks.filter((c) => c !== id),
          }
        : p,
    );
  }

  protected ready(): boolean {
    const p = this.permit();
    if (!p) return false;
    const start = new Date(p.startsAt).getTime();
    const end = new Date(p.endsAt).getTime();
    return (
      permitReady(p.kind, p.checks) &&
      !!p.place.trim() &&
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      end > start
    );
  }

  protected async issue(event: Event): Promise<void> {
    event.preventDefault();
    const p = this.permit();
    if (!p || !this.ready()) {
      this.permitBad.set(true);
      return;
    }
    const permit: Permit = {
      id: crypto.randomUUID(),
      kind: p.kind,
      elementId: p.elementId || null,
      place: p.place.trim(),
      startsAt: new Date(p.startsAt).toISOString(),
      endsAt: new Date(p.endsAt).toISOString(),
      checks: p.checks.filter((c) =>
        PERMIT_CHECKS[p.kind].some((x) => x.id === c),
      ),
      issuedBy: this.session.me()?.fullName ?? '',
      closedAt: null,
      closeNote: '',
    };
    await this.store.record('permit.saved', permit);
    this.permit.set(null);
  }

  protected async close(p: Permit): Promise<void> {
    await this.store.record('permit.saved', {
      ...p,
      closedAt: new Date().toISOString(),
      closeNote: this.closeNote().trim(),
    });
    this.closing.set(null);
    this.closeNote.set('');
  }

  // ---- talks ----

  protected startTalk(): void {
    this.talk.set({
      on: parkDay(new Date()),
      topic: '',
      points: '',
      attendees: '',
    });
    this.talkBad.set(false);
  }

  protected patchTalk(change: Partial<TalkDraft>): void {
    this.talk.update((t) => (t ? { ...t, ...change } : t));
  }

  protected async saveTalk(event: Event): Promise<void> {
    event.preventDefault();
    const t = this.talk();
    if (!t) return;
    const points = t.points
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);
    const attendees = t.attendees
      .split(/[,،]/)
      .map((x) => x.trim())
      .filter(Boolean);
    if (!t.topic.trim() || points.length === 0) {
      this.talkBad.set(true);
      return;
    }
    await this.store.record('talk.saved', {
      id: crypto.randomUUID(),
      on: t.on,
      topic: t.topic.trim(),
      points,
      attendees,
      at: new Date().toISOString(),
    });
    this.talk.set(null);
  }
}
