import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  noteBlocks,
  NOTES_MAX,
  type NotesView,
} from '@ah/products/lasertag/domain';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';
import { VenueDesk } from '../../state/venue-desk';
import { PROJECT } from '../i18n/project.en';
import { TeamI18n } from '../team-i18n';
import { NotesDraft } from './notes-draft';

/**
 * The managers' private notes: plain text, kept by the service and never on
 * the device. Two people writing at once: the second is told, and keeps
 * what they typed.
 */
@Component({
  selector: 'lt-notes-card',
  imports: [AhAlert, AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notes-card.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    './keeping.scss',
    './notes-card.scss',
  ],
  // Closing the tab asks first while something typed isn't saved.
  host: { '(window:beforeunload)': 'keep($event)' },
})
export class NotesCard {
  private readonly i18n = inject(BarqI18n);
  private readonly team = inject(TeamI18n);
  private readonly desk = inject(VenueDesk);
  private readonly session = inject(BarqSession);
  private readonly kept = inject(NotesDraft).kept;

  private readonly project = this.team.pick(PROJECT);
  protected readonly words = computed(() => this.project().notes);
  protected readonly max = NOTES_MAX;

  protected readonly notes = signal<NotesView | null>(null);
  private readonly me = computed(() => this.session.player()?.id ?? '');
  /** What this manager is typing; null while reading. */
  protected readonly draft = computed(() => {
    const kept = this.kept();
    return kept?.by === this.me() ? kept : null;
  });
  protected readonly busy = signal(false);
  protected readonly said = signal('');
  protected readonly problem = signal<string | null>(null);

  protected readonly blocks = computed(() =>
    noteBlocks(this.notes()?.text ?? ''),
  );
  protected readonly left = computed(() =>
    this.words().left(
      this.i18n.num(NOTES_MAX - (this.draft()?.text.length ?? 0)),
    ),
  );
  protected readonly saved = computed(() => {
    const notes = this.notes();
    if (!notes?.updatedAt) return null;
    const day = this.i18n.day(notes.updatedAt.slice(0, 10));
    return notes.by ? this.words().by(day, notes.by) : this.words().on(day);
  });

  constructor() {
    void this.load();
  }

  protected write(): void {
    this.said.set('');
    this.problem.set(null);
    const { rev, text } = this.notes() ?? { rev: 0, text: '' };
    this.kept.set({ by: this.me(), rev, text });
  }

  protected type(text: string): void {
    this.kept.update((draft) => draft && { ...draft, text });
  }

  /** Back to reading, with what the service has now. */
  protected leave(): void {
    this.kept.set(null);
    this.problem.set(null);
    void this.load();
  }

  protected async save(): Promise<void> {
    const draft = this.draft();
    if (!draft || this.busy()) return;
    this.busy.set(true);
    this.problem.set(null);
    try {
      const api = await this.session.api();
      this.notes.set(
        await api.saveNotes(this.desk.slug, draft.rev, draft.text),
      );
      this.kept.set(null);
      this.said.set(this.words().saved);
    } catch (error) {
      const problem = problemOf(error);
      this.problem.set(
        problem.detail === 'notes-moved'
          ? this.words().moved
          : this.team.problem(problem),
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected keep(event: BeforeUnloadEvent): void {
    const draft = this.draft();
    if (draft && draft.text !== this.notes()?.text) event.preventDefault();
  }

  private async load(): Promise<void> {
    try {
      const api = await this.session.api();
      this.notes.set(await api.notes(this.desk.slug));
    } catch (error) {
      this.problem.set(this.team.problem(problemOf(error)));
    }
  }
}
