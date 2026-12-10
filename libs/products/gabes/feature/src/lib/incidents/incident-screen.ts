import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import {
  type IncidentLog,
  remoteErrorKind,
} from '@ah/products/gabes/data-access';
import type { IncidentNote } from '@ah/products/gabes/domain';
import { AhBadge, AhButton } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { ParkSession } from '../park/park-session';
import { PARK_REMOTE } from '../park/park-remote.token';
import { IncidentView, KIND_VARIANT } from './incident-view';

interface Shown {
  readonly path: string;
  /** Null while the link loads, or if it couldn't be had. */
  readonly url: string | null;
}

/**
 * One report as it was written, its photos, and its follow-ups. People
 * with `incidents.manage` add follow-ups; one of them closes the incident.
 * The report itself is never edited.
 */
@Component({
  selector: 'ga-incident-screen',
  imports: [AhBadge, AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './incident-screen.html',
  styleUrls: [
    '../inputs/inputs.scss',
    '../register/register.scss',
    './incidents.scss',
  ],
})
export class IncidentScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly session = inject(ParkSession);
  protected readonly view = inject(IncidentView);
  private readonly board = inject(ParkBoard);
  private readonly remote = inject(PARK_REMOTE);

  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id') ?? '')),
    { initialValue: '' },
  );
  private readonly log = signal<IncidentLog | null>(null);
  protected readonly photos = signal<readonly Shown[]>([]);
  protected readonly note = signal('');
  protected readonly closes = signal(false);
  protected readonly noteProblem = signal('');
  protected readonly message = signal('');
  protected readonly failure = signal('');
  protected readonly busy = signal(false);

  protected readonly loaded = computed(() => this.log() !== null);
  protected readonly incident = computed(
    () => this.log()?.incidents.find((i) => i.id === this.id()) ?? null,
  );
  protected readonly notes = computed<readonly IncidentNote[]>(() =>
    (this.log()?.notes ?? [])
      .filter((n) => n.incidentId === this.id())
      .sort((a, b) => a.at.localeCompare(b.at)),
  );
  protected readonly closed = computed(() =>
    this.notes().some((n) => n.closes),
  );
  protected readonly variant = computed(() => {
    const i = this.incident();
    return i ? KIND_VARIANT[i.kind] : 'neutral';
  });

  constructor() {
    void this.load();
    if (!this.board.loaded()) void this.board.load();
  }

  protected value(event: Event): string {
    return (event.target as HTMLTextAreaElement).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected staffName(id: string): string {
    return this.board.staff().find((s) => s.id === id)?.fullName ?? '';
  }

  protected async addNote(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    const t = this.i18n.t().incident;
    const text = this.note().trim();
    if (!text) return this.noteProblem.set(t.missingNote);
    this.noteProblem.set('');
    this.busy.set(true);
    this.failure.set('');
    this.message.set('');
    try {
      await this.remote.addIncidentNote({
        id: crypto.randomUUID(),
        incidentId: this.id(),
        note: text,
        closes: this.closes(),
        at: new Date().toISOString(),
        by: this.board.currentStaffId(),
      });
      this.note.set('');
      this.closes.set(false);
      this.message.set(t.noteSaved);
      await this.load(false);
    } catch (error) {
      this.failure.set(
        remoteErrorKind(error) === 'offline' ? t.offline : t.failed,
      );
    } finally {
      this.busy.set(false);
    }
  }

  private async load(withPhotos = true): Promise<void> {
    try {
      this.log.set(await this.remote.incidents());
    } catch {
      this.log.update((l) => l ?? { incidents: [], notes: [] });
      this.failure.set(this.i18n.t().incident.offline);
      return;
    }
    const incident = this.incident();
    if (!withPhotos || !incident) return;
    this.photos.set(incident.photos.map((path) => ({ path, url: null })));
    await Promise.all(
      incident.photos.map(async (path) => {
        try {
          const url = await this.remote.incidentPhotoUrl(path);
          this.photos.update((ps) =>
            ps.map((p) => (p.path === path ? { path, url } : p)),
          );
        } catch {
          // The photo may still be on its way: the report shows without it.
        }
      }),
    );
  }
}
