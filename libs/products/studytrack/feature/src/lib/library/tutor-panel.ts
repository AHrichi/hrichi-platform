import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { TUTOR_ASKS } from '@ah/products/studytrack/domain';
import { AssistantService, LocalAi } from '@ah/platform/assistant';
import {
  AhButton,
  AhSegmentedControl,
  ChatComposer,
  ChatMessage,
} from '@ah/ui';
import { StudyStore } from '../state/study-store';
import { Tutor, type TutorPlace } from './tutor';

/** Something the view can offer to explain: this page, this section. */
export interface PassageSource {
  readonly id: string;
  readonly label: string;
}

/**
 * Explain (ADR-0053): the passage, one-press requests (Explain, Simplify,
 * Go deeper, an example, a question), the conversation, and which AI
 * answers. The view provides the conversation with `provideTutor()` and
 * says what can be explained; any text can be pasted too.
 */
@Component({
  selector: 'st-tutor',
  imports: [AhButton, AhSegmentedControl, ChatComposer, ChatMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sources().length) {
      <div class="st-row" role="group" aria-label="What to explain">
        @for (s of sources(); track s.id) {
          <button
            ahButton="secondary"
            size="sm"
            type="button"
            (click)="pick.emit(s.id)"
          >
            {{ s.label }}
          </button>
        }
      </div>
    }
    @if (canPaste && !sources().length) {
      <button
        class="copied"
        [ahButton]="tutor.passage() ? 'secondary' : 'primary'"
        size="sm"
        type="button"
        (click)="pasteCopied()"
      >
        Paste what you copied
      </button>
    }
    <details
      class="paste"
      [open]="!canPaste && !sources().length && !tutor.passage()"
      #box
    >
      <summary class="st-small">
        {{
          canPaste && !sources().length
            ? 'Or paste it in a box'
            : 'Paste a passage'
        }}
      </summary>
      <form class="paste-form" (submit)="paste($event)">
        <label class="ah-visually-hidden" [for]="id + '-paste'"
          >Passage to explain</label
        >
        <textarea
          rows="4"
          maxlength="40000"
          placeholder="Copy the part you want explained, and paste it here"
          [id]="id + '-paste'"
          [value]="pasted()"
          (input)="pasted.set($any($event.target).value)"
          #passageBox
        ></textarea>
        <button
          ahButton="secondary"
          size="sm"
          type="submit"
          [disabled]="!pasted().trim()"
        >
          Use this passage
        </button>
      </form>
    </details>

    @if (tutor.passage(); as p) {
      <figure class="passage">
        <figcaption class="st-small st-muted">
          {{ p.from }}
          @if (p.cut) {
            · only the start, it was too long
          }
        </figcaption>
        <blockquote class="quote" dir="auto" tabindex="0">
          {{ p.text }}
        </blockquote>
      </figure>
    } @else if (sources().length) {
      <p class="st-small st-muted">
        Pick one above, or select text on the page and press Explain.
      </p>
    }

    <div class="log" role="log" aria-label="Answers" #log>
      @for (entry of chat.entries(); track entry.id) {
        @switch (entry.kind) {
          @case ('user') {
            <ah-chat-message class="asked" from="user" [text]="entry.text" />
          }
          @case ('assistant') {
            <div class="answer">
              <ah-chat-message
                from="assistant"
                format="rich"
                [text]="entry.text"
                [meta]="entry.provider ?? null"
              />
              <div class="st-row">
                @if (canSave()) {
                  <button
                    ahButton="ghost"
                    size="sm"
                    type="button"
                    (click)="save.emit(entry.text)"
                  >
                    Save as note
                  </button>
                }
                <button
                  ahButton="ghost"
                  size="sm"
                  type="button"
                  (click)="copy(entry.text)"
                >
                  Copy answer
                </button>
              </div>
            </div>
          }
          @case ('notice') {
            <ah-chat-message
              from="notice"
              [tone]="entry.tone"
              [text]="entry.text"
            />
          }
        }
      }
    </div>
    <!-- Outside the log, so it isn't read out word by word. -->
    @if (chat.busy()) {
      <div class="writing">
        @if (chat.draft()) {
          <ah-chat-message
            from="assistant"
            format="rich"
            [text]="chat.draft()"
          />
        } @else {
          <ah-chat-message [typing]="true" typingLabel="Reading the passage…" />
        }
      </div>
    }

    <!-- Why the buttons below can't be used yet, or how long it takes. -->
    <div class="help" role="status">
      @if (tutor.place() === 'local') {
        @switch (local.status()) {
          @case ('ready') {
            @if (local.loading()) {
              <p class="st-small">
                Loading {{ local.model() }} into memory. The first answer can
                take a minute or two.
              </p>
            }
          }
          @case ('blocked') {
            <p class="st-small">
              Ollama is running but doesn't take requests from this site. Allow
              it once with this command (Windows), then quit Ollama from the
              tray and start it again:
            </p>
            <pre class="command" tabindex="0"><code>{{ allow }}</code></pre>
          }
          @case ('empty') {
            <p class="st-small">
              Ollama is running but has no chat model. Add one with:
            </p>
            <pre
              class="command"
              tabindex="0"
            ><code>ollama pull qwen2.5:7b</code></pre>
          }
          @case ('off') {
            <p class="st-small">
              This page can't reach Ollama. Start it, and choose Allow if your
              browser asks about apps on this device. Or choose Online below:
              the passage is only sent if you do.
            </p>
          }
          @case ('denied') {
            <p class="st-small">
              Your browser doesn't let this site reach Ollama. Allow access to
              apps on this device in the site's settings, beside the address,
              then check again. Or choose Online below: the passage is only sent
              if you do.
            </p>
          }
          @case ('asking') {
            <p class="st-small">
              Looking for Ollama. If your browser asks to let this site reach
              apps on this device, choose Allow.
            </p>
          }
          @default {
            <p class="st-small">Looking for Ollama on this device…</p>
          }
        }
      }
    </div>
    @if (tutor.place() === 'local' && broken()) {
      <button
        class="again"
        ahButton="secondary"
        size="sm"
        type="button"
        (click)="look()"
      >
        Check again
      </button>
    }

    <div class="st-row" role="group" aria-label="Ask about the passage">
      @for (ask of asks; track ask.id) {
        <button
          ahButton="secondary"
          size="sm"
          type="button"
          [disabled]="!canAsk() || chat.busy()"
          (click)="send(ask.text)"
        >
          {{ ask.label }}
        </button>
      }
    </div>

    <ah-chat-composer
      label="Ask about the passage"
      placeholder="Ask your own question"
      [busy]="chat.busy()"
      [disabled]="!canAsk()"
      (send)="send($event)"
      (stop)="chat.stop()"
    />
    <p class="st-small st-muted">
      An AI can be wrong, most of all about code and numbers. Check it against
      what you're reading.
    </p>

    <div class="choice">
      <ah-segmented-control
        label="Which AI answers"
        [options]="places"
        [value]="tutor.place()"
        (valueChange)="tutor.setPlace($event)"
      />
      @if (tutor.place() === 'online') {
        <p class="st-small">
          The passage and your questions go to an online AI service (Groq or
          Cloudflare). The rest of the book, and your tracker, don't.
        </p>
      } @else {
        @if (local.models().length > 1) {
          <label class="st-small model">
            Model
            <select (change)="choose($any($event.target).value)">
              @for (m of local.models(); track m) {
                <option [value]="m" [selected]="m === local.model()">
                  {{ m }}
                </option>
              }
            </select>
          </label>
        }
        <p class="st-small">
          Your own Ollama answers. Nothing you ask leaves this device.
        </p>
      }
    </div>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-3);
    }

    p,
    figure,
    blockquote {
      margin: 0;
    }

    .paste summary {
      padding-block: var(--space-2);
      cursor: pointer;
    }

    .paste-form {
      display: grid;
      gap: var(--space-2);
      justify-items: start;
    }

    textarea {
      box-sizing: border-box;
      inline-size: 100%;
      padding: var(--space-2);
      border: var(--border-width-hairline) solid var(--color-border-control);
      border-radius: var(--radius-md);
      background: var(--color-bg-canvas);
      color: var(--color-text-default);
      font: inherit;
      resize: vertical;
    }

    .passage {
      display: grid;
      gap: var(--space-1);
    }

    .quote {
      max-block-size: 8rem;
      padding-inline-start: var(--space-3);
      border-inline-start: 3px solid var(--color-accent-default);
      overflow: auto;
      font-size: var(--font-size-200);
      white-space: pre-line;
      overflow-wrap: anywhere;
    }

    .command {
      margin: var(--space-1) 0 0;
      padding: var(--space-2);
      border-radius: var(--radius-sm);
      background: var(--color-bg-canvas);
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      user-select: all;
    }

    .model {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
    }

    // An empty log or status takes no room, but stays there to be read out.
    .log:empty,
    .help:empty {
      margin-block-start: calc(-1 * var(--space-3));
    }

    .again,
    .copied {
      justify-self: start;
    }

    // Room for the question to sit at the top while its answer is written.
    .writing {
      min-block-size: 14rem;
    }

    .choice {
      display: grid;
      gap: var(--space-2);
      justify-items: start;
      padding-block-start: var(--space-3);
      border-block-start: var(--border-width-hairline) solid
        var(--color-border-default);
    }

    .log,
    .answer {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-2);
    }

    .asked {
      scroll-margin-block-start: var(--space-3);
    }
  `,
})
export class TutorPanel {
  protected readonly tutor = inject(Tutor);
  protected readonly chat = inject(AssistantService);
  protected readonly local = inject(LocalAi);
  private readonly store = inject(StudyStore);
  private readonly document = inject(DOCUMENT);
  /** What the view can offer; empty where the material isn't in the app. */
  readonly sources = input<readonly PassageSource[]>([]);
  readonly pick = output<string>();
  /** An answer to keep as the note of the selected text. */
  readonly save = output<string>();

  protected readonly id = 'st-tutor';
  protected readonly asks = TUTOR_ASKS;
  protected readonly places = [
    { value: 'local' as TutorPlace, label: 'This device' },
    { value: 'online' as TutorPlace, label: 'Online' },
  ];
  protected readonly allow = `setx OLLAMA_ORIGINS "${this.document.location.origin}"`;
  protected readonly pasted = signal('');
  /** The browser can hand over what was copied, on a press. */
  protected readonly canPaste =
    !!this.document.defaultView?.navigator.clipboard?.readText;
  protected readonly broken = computed(() =>
    ['blocked', 'empty', 'denied', 'off'].includes(this.local.status()),
  );
  protected readonly canAsk = computed(
    () =>
      !!this.tutor.passage() &&
      this.chat.usable() &&
      (this.tutor.place() === 'online' || this.local.ready()),
  );
  protected readonly canSave = computed(() => !!this.tutor.passage()?.mark);
  private readonly log = viewChild.required<ElementRef<HTMLElement>>('log');
  private readonly box =
    viewChild.required<ElementRef<HTMLDetailsElement>>('box');
  private readonly passageBox =
    viewChild.required<ElementRef<HTMLTextAreaElement>>('passageBox');

  constructor() {
    // This device's AI is looked for only when it is the one to answer.
    effect(() => {
      if (this.tutor.place() !== 'local') return;
      untracked(() => void this.look());
    });
  }

  /** Finds Ollama, and has it load the model while the learner decides. */
  protected async look(): Promise<void> {
    if (await this.local.check()) await this.local.warmUp();
  }

  protected choose(model: string): void {
    this.local.choose(model);
    void this.local.warmUp();
  }

  protected paste(event: Event): void {
    event.preventDefault();
    if (this.tutor.take(this.pasted(), 'Pasted text')) this.pasted.set('');
  }

  /**
   * One press instead of a trip to the box, for the sites this app can't
   * read. The text is shown before anything is asked about it. The browser
   * may say no: then the box is there.
   */
  protected async pasteCopied(): Promise<void> {
    let text: string;
    try {
      text =
        (await this.document.defaultView?.navigator.clipboard.readText()) ?? '';
    } catch {
      this.store.say("Your browser didn't share it; paste it in the box");
      this.box().nativeElement.open = true;
      this.passageBox().nativeElement.focus();
      return;
    }
    if (!this.tutor.take(text, 'What you copied')) {
      this.store.say('Nothing copied yet: select some text and copy it first');
    }
  }

  protected send(text: string): void {
    if (!this.canAsk()) return;
    void this.chat.send(text);
    // The question comes into view, and its answer is read from the top.
    setTimeout(() => {
      const asked =
        this.log().nativeElement.querySelectorAll<HTMLElement>('.asked');
      asked.item(asked.length - 1)?.scrollIntoView?.({ block: 'start' });
    });
  }

  protected async copy(text: string): Promise<void> {
    try {
      await this.document.defaultView?.navigator.clipboard.writeText(text);
      this.store.say('Copied');
    } catch {
      this.store.say("Couldn't copy; use your browser's copy instead");
    }
  }
}
