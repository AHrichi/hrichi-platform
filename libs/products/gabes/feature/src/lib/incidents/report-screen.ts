import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { preparePhoto } from '@ah/products/gabes/data-access';
import {
  INCIDENT_KINDS,
  type IncidentDraft,
  incidentPhotoPath,
  type IncidentProblem,
  incidentProblems,
  isoToParkTime,
  MAX_INCIDENT_PHOTOS,
  parkTimeToIso,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { CheckSync } from '../park/check-sync';
import { IncidentNotice } from './incident-view';

interface Photo {
  readonly id: string;
  readonly bytes: ArrayBuffer;
  /** A local preview, revoked when the photo is dropped. */
  readonly url: string;
}

const nowInPark = () => isoToParkTime(new Date().toISOString());

/**
 * Feature 9: report an accident, a near miss or a fault, with photos. It
 * saves on the phone first (there may be no signal at the far end of the
 * zip line) and is sent when it can be. Optionally closes the activity
 * with a failed check, so it stays shut until someone clears it.
 */
@Component({
  selector: 'ga-report-screen',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './report-screen.html',
  styleUrls: [
    '../inputs/inputs.scss',
    '../register/register.scss',
    './incidents.scss',
  ],
})
export class ReportScreen {
  protected readonly i18n = inject(GabesI18n);
  private readonly board = inject(ParkBoard);
  private readonly sync = inject(CheckSync);
  private readonly router = inject(Router);
  private readonly notice = inject(IncidentNotice);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly kinds = INCIDENT_KINDS;
  protected readonly maxPhotos = MAX_INCIDENT_PHOTOS;
  protected readonly activities = this.board.activities;

  protected readonly draft = signal<Omit<IncidentDraft, 'photoCount'>>({
    kind: null,
    activityId: null,
    occurredAt: nowInPark(),
    description: '',
    personInvolved: '',
    firstAid: '',
    emergencyCalled: false,
    closeActivity: false,
  });
  protected readonly photos = signal<readonly Photo[]>([]);
  protected readonly problems = signal<readonly IncidentProblem[]>([]);
  protected readonly photoProblem = signal('');
  protected readonly preparing = signal(false);
  protected readonly busy = signal(false);
  protected readonly failure = signal('');
  protected readonly now = signal(nowInPark());

  protected readonly full = computed(
    () => this.photos().length >= MAX_INCIDENT_PHOTOS,
  );

  constructor() {
    if (!this.board.loaded()) void this.board.load();
    inject(DestroyRef).onDestroy(() => {
      for (const p of this.photos()) URL.revokeObjectURL(p.url);
    });
  }

  protected value(event: Event): string {
    return (
      event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    ).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected patch(change: Partial<IncidentDraft>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  /** Choosing an activity offers to close it; elsewhere has nothing to close. */
  protected setActivity(id: string): void {
    const activityId = id || null;
    const before = this.draft().activityId;
    this.patch({
      activityId,
      closeActivity:
        activityId === null
          ? false
          : before === null
            ? true
            : this.draft().closeActivity,
    });
  }

  protected hasProblem(p: IncidentProblem): boolean {
    return this.problems().includes(p);
  }

  protected problemText(p: IncidentProblem): string {
    const t = this.i18n.t().incident;
    switch (p) {
      case 'missing-kind':
        return t.missingKind;
      case 'missing-description':
        return t.missingDescription;
      case 'bad-time':
        return t.badTime;
      case 'future-time':
        return t.futureTime;
      case 'too-many-photos':
        return t.tooManyPhotos;
    }
  }

  protected async addPhotos(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    if (files.length === 0) return;
    const room = MAX_INCIDENT_PHOTOS - this.photos().length;
    this.photoProblem.set(
      files.length > room ? this.i18n.t().incident.tooManyPhotos : '',
    );
    this.preparing.set(true);
    try {
      for (const file of files.slice(0, Math.max(0, room))) {
        try {
          const prepared = await preparePhoto(file);
          const url = URL.createObjectURL(
            new Blob([prepared.bytes], { type: prepared.type }),
          );
          this.photos.update((ps) => [
            ...ps,
            { id: crypto.randomUUID(), bytes: prepared.bytes, url },
          ]);
        } catch {
          this.photoProblem.set(this.i18n.t().incident.photoFailed);
        }
      }
    } finally {
      this.preparing.set(false);
    }
  }

  protected removePhoto(photo: Photo): void {
    URL.revokeObjectURL(photo.url);
    this.photos.update((ps) => ps.filter((p) => p.id !== photo.id));
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy() || this.preparing()) return;
    const d = this.draft();
    const photos = this.photos();
    const now = nowInPark();
    this.now.set(now);
    const problems = incidentProblems({ ...d, photoCount: photos.length }, now);
    this.problems.set(problems);
    if (problems.length > 0 || d.kind === null) {
      // Move to the first thing to fix, for keyboards and screen readers.
      setTimeout(() =>
        this.host.nativeElement
          .querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus(),
      );
      return;
    }
    const t = this.i18n.t().incident;
    const id = crypto.randomUUID();
    const kept = photos.map((p) => ({
      path: incidentPhotoPath(id, p.id),
      bytes: p.bytes,
    }));
    this.busy.set(true);
    this.failure.set('');
    try {
      await this.sync.saveIncident({
        id,
        incident: {
          id,
          kind: d.kind,
          activityId: d.activityId,
          occurredAt: parkTimeToIso(d.occurredAt),
          description: d.description.trim(),
          personInvolved: d.personInvolved.trim() || null,
          firstAid: d.firstAid.trim() || null,
          emergencyCalled: d.emergencyCalled,
          photos: kept.map((p) => p.path),
          by: this.board.currentStaffId(),
        },
        photos: kept,
      });
      if (d.closeActivity && d.activityId !== null) {
        await this.board.reportFault(
          d.activityId,
          t.faultNote(t.kinds[d.kind]),
        );
      }
      this.notice.message.set(t.saved);
      await this.router.navigateByUrl('/incidents');
    } catch {
      // Only a broken phone database lands here: nothing was kept.
      this.failure.set(t.failed);
    } finally {
      this.busy.set(false);
    }
  }
}
