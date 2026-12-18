/**
 * Focus modes for the study timer (ADR-0038): blocks of work with a break
 * after each. The research doesn't favour fixed blocks over breaks taken
 * when tired (Biwer et al. 2023; the 2025 follow-up with Flowtime), so the
 * learner picks: a fixed rhythm helps to start and to stop for a break,
 * Flowtime follows their own focus.
 */
export type FocusMode = 'free' | 'pomodoro' | 'deep' | 'flow';

export interface FocusSpec {
  readonly id: FocusMode;
  readonly name: string;
  /** What it does, in a line. */
  readonly hint: string;
  /** A block's length in minutes; null when the learner ends it. */
  readonly work: number | null;
}

export const FOCUS_MODES: readonly FocusSpec[] = [
  {
    id: 'free',
    name: 'Free',
    hint: 'One timer, no blocks. Take a break when you like.',
    work: null,
  },
  {
    id: 'pomodoro',
    name: 'Pomodoro 25 · 5',
    hint: '25 minutes, a 5-minute break, and 15 minutes after every fourth.',
    work: 25,
  },
  {
    id: 'deep',
    name: 'Deep 50 · 10',
    hint: '50 minutes, then a 10-minute break.',
    work: 50,
  },
  {
    id: 'flow',
    name: 'Flowtime',
    hint: 'Work until your focus drops, then take a break a fifth as long.',
    work: null,
  },
];

export const isFocusMode = (value: unknown): value is FocusMode =>
  FOCUS_MODES.some((m) => m.id === value);

export const focusSpec = (mode: FocusMode): FocusSpec =>
  FOCUS_MODES.find((m) => m.id === mode) ?? FOCUS_MODES[0];

const MIN = 60_000;

/** A block's length in ms, or null when the learner ends it. */
export function blockMs(mode: FocusMode): number | null {
  const work = focusSpec(mode).work;
  return work === null ? null : work * MIN;
}

/**
 * The break after the `blocks`-th block (counting from 1), `worked` ms
 * into it. Flowtime and Free take a fifth of the work, 1 to 15 minutes.
 */
export function breakMs(
  mode: FocusMode,
  blocks: number,
  worked: number,
): number {
  switch (mode) {
    case 'pomodoro':
      return (blocks % 4 === 0 ? 15 : 5) * MIN;
    case 'deep':
      return 10 * MIN;
    default:
      return Math.min(15, Math.max(1, Math.round(worked / 5 / MIN))) * MIN;
  }
}

/**
 * A short two-note chime, and a buzz on phones, when a block or a break
 * ends. Made with Web Audio, so there is no sound file to fetch. Browsers
 * only let a page play sound after a tap; starting the timer is one.
 */
export function chime(view: Window | null): void {
  if (!view) return;
  try {
    view.navigator.vibrate?.([120, 80, 120]);
  } catch {
    // No vibration here.
  }
  const audioWindow = view as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Context = audioWindow.AudioContext ?? audioWindow.webkitAudioContext;
  if (!Context) return;
  try {
    const audio = new Context();
    const start = audio.currentTime;
    for (const [i, freq] of [660, 880].entries()) {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.type = 'sine';
      tone.frequency.value = freq;
      const at = start + i * 0.22;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
      tone.connect(gain).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 0.4);
    }
    view.setTimeout(() => void audio.close().catch(() => undefined), 1200);
  } catch {
    // Sound refused: the screen still says so.
  }
}
