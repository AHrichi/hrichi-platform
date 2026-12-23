import {
  DOCUMENT,
  inject,
  Injectable,
  Injector,
  type Provider,
  signal,
} from '@angular/core';
import {
  clipPassage,
  type PdfRect,
  STUDY_TUTOR,
  type TutorContext,
} from '@ah/products/studytrack/domain';
import {
  ASSISTANT_TRANSPORT,
  AssistantService,
  type AssistantTransport,
  LocalAi,
  provideAssistant,
  workerTransport,
} from '@ah/platform/assistant';

/** Which AI answers: the one on this device, or one online. */
export type TutorPlace = 'local' | 'online';

/** Where on a page selected text is, to keep an answer as its note. */
export interface PassageMark {
  readonly page: number;
  readonly rects: readonly PdfRect[];
  readonly text: string;
}

/** What is being explained. */
export interface Passage {
  readonly text: string;
  /** "p. 12", "Coroutines, pp. 12–14", "Pasted text". */
  readonly from: string;
  /** It was too long: only its start is used. */
  readonly cut: boolean;
  readonly mark: PassageMark | null;
}

/** The choice of AI: a device's, like the theme. */
export const TUTOR_KEY = 'studytrack:tutor';

/**
 * What Explain (ADR-0053) is working on: the passage, the material it is
 * from, and which AI answers. The passage goes only where the learner
 * chose: this device's Ollama unless they switch to the online AI, and
 * never from one to the other by itself.
 */
@Injectable()
export class Tutor {
  private readonly injector = inject(Injector);
  private readonly view = inject(DOCUMENT).defaultView;

  readonly passage = signal<Passage | null>(null);
  readonly material = signal({ title: '', skill: '' });
  readonly place = signal<TutorPlace>(this.read());

  /** A new passage starts a new conversation. */
  take(text: string, from: string, mark: PassageMark | null = null): boolean {
    const clipped = clipPassage(text);
    if (!clipped.text) return false;
    this.injector.get(AssistantService).reset();
    this.passage.set({ ...clipped, from, mark });
    return true;
  }

  /** Another material, or done: nothing of the last one stays. */
  clear(): void {
    this.injector.get(AssistantService).reset();
    this.passage.set(null);
  }

  setPlace(place: TutorPlace): void {
    this.injector.get(AssistantService).stop();
    this.place.set(place);
    try {
      this.view?.localStorage.setItem(TUTOR_KEY, place);
    } catch {
      // Storage refused: the choice lasts as long as the page.
    }
  }

  /** What goes with each question. */
  context(): TutorContext {
    const passage = this.passage();
    const { title, skill } = this.material();
    return {
      material: title.slice(0, 200),
      skill: skill.slice(0, 200),
      place: (passage?.from ?? '').slice(0, 250),
      cut: passage?.cut ?? false,
      passage: passage?.text ?? '',
    };
  }

  private read(): TutorPlace {
    try {
      return this.view?.localStorage.getItem(TUTOR_KEY) === 'online'
        ? 'online'
        : 'local';
    } catch {
      return 'local';
    }
  }
}

/** Sends each question to the AI chosen at that moment. */
function tutorTransport(): AssistantTransport {
  const tutor = inject(Tutor);
  const local = inject(LocalAi).transport(STUDY_TUTOR);
  const online = workerTransport();
  return {
    chat: (request, signal, onText) =>
      (tutor.place() === 'local' ? local : online).chat(
        request,
        signal,
        onText,
      ),
  };
}

/**
 * Explain, for a view: one conversation that lasts as long as the view
 * does, so closing the panel to read on doesn't lose it. It isn't stored:
 * it quotes the book.
 */
export function provideTutor(): Provider[] {
  return [
    Tutor,
    { provide: ASSISTANT_TRANSPORT, useFactory: tutorTransport },
    provideAssistant(() => {
      const tutor = inject(Tutor);
      return {
        profile: STUDY_TUTOR,
        locale: () => 'en',
        context: () => tutor.context(),
        executors: {},
        worksOffline: () => tutor.place() === 'local',
        noAnswerText: () =>
          tutor.place() === 'local'
            ? 'The AI on this device didn’t answer. Check that Ollama is running, then try again.'
            : null,
      };
    }),
  ];
}
