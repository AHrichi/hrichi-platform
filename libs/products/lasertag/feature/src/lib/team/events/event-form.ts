import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import {
  ARENA_THEME_IDS,
  EVENT_KINDS,
  EVENT_LIMITS,
  type EventBody,
  eventProblem,
  wrongParts,
} from '@ah/products/lasertag/domain';
import {
  AhButton,
  AhNumberField,
  AhSegmentedControl,
  AhSelect,
  AhStepper,
} from '@ah/ui';
import { ArenaWords } from '../arena/arena-words';
import { TeamI18n } from '../team-i18n';
import { bodyOf, type EventDraft } from './event-draft';

/**
 * What an evening is made of. Mistakes are said beside their field, and
 * only once someone tried to save: nobody is told off while typing.
 */
@Component({
  selector: 'lt-event-form',
  imports: [AhButton, AhNumberField, AhSegmentedControl, AhSelect, AhStepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './event-form.html',
  styleUrls: ['../../screens/screen.scss', '../pages/pages.scss'],
})
export class EventForm {
  protected readonly team = inject(TeamI18n);
  protected readonly arena = inject(ArenaWords);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  readonly start = input.required<EventDraft>();
  /** Saving, or not allowed to. */
  readonly locked = input(false);
  readonly action = input.required<string>();
  /** Has a way back to how it was. */
  readonly canStop = input(false);
  readonly save = output<EventBody>();
  readonly stop = output<void>();

  protected readonly limits = EVENT_LIMITS;
  /** What was typed stays: only another saved event replaces it. */
  private readonly given = computed(() => JSON.stringify(this.start()));
  protected readonly draft = linkedSignal<EventDraft>(
    () => JSON.parse(this.given()) as EventDraft,
  );
  private readonly tried = signal(false);
  private readonly body = computed(() => bodyOf(this.draft()));

  /** What to say beside each field; nothing before the first try. */
  protected readonly wrong = computed(() => {
    const t = this.team.t();
    if (!this.tried()) return {};
    const parts = wrongParts(this.body());
    const wrong: Partial<Record<keyof EventBody, string>> = Object.fromEntries(
      parts.map((part) => [part, t.events.form.wrong[part]]),
    );
    const date = parts.length === 0 && eventProblem(this.body(), new Date());
    if (date) wrong.start = t.venue.problems[`SETTINGS_INVALID:${date}`];
    return wrong;
  });

  protected readonly kinds = computed(() => {
    const names = this.team.t().events.kinds;
    return EVENT_KINDS.map((value) => ({ value, label: names[value] }));
  });
  protected readonly themes = computed(() => {
    const t = this.team.t();
    return [
      { value: 'none' as const, label: t.events.form.themeNone },
      ...ARENA_THEME_IDS.map((value) => ({
        value,
        label: this.arena.t().themes.names[value],
      })),
    ];
  });

  protected edit(change: Partial<EventDraft>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.tried.set(true);
    if (Object.keys(this.wrong()).length === 0) {
      this.save.emit(this.body());
      return;
    }
    // The first mistake is where the hands go next.
    afterNextRender(
      () =>
        this.host.nativeElement
          .querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus(),
      { injector: this.injector },
    );
  }
}
