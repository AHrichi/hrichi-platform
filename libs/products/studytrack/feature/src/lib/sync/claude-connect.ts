import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { SyncEngine } from '@ah/platform/sync';
import { formatDayYear, parseDay } from '@ah/products/studytrack/domain';
import type { SyncConnector } from '@ah/shared/sync';
import { AhButton } from '@ah/ui';
import { StudyStore } from '../state/study-store';
import { CLAUDE_COPY } from './claude-copy';
import { SYNC_COPY } from './sync-copy';

/**
 * Connects Claude to the applications (ADR-0064): makes a key, shows it once
 * with where to put it, and forgets it. The key is a guest of the device
 * list, which is where it is removed.
 */
@Component({
  selector: 'st-claude-connect',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './claude-connect.html',
  styleUrl: './claude-connect.scss',
})
export class ClaudeConnect {
  private readonly sync = inject(SyncEngine);
  private readonly store = inject(StudyStore);
  protected readonly t = CLAUDE_COPY;

  /** Whether a key is already among the devices. */
  readonly connected = input(false);
  /** A key was made: the list of devices has one more. */
  readonly made = output<void>();

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly connector = signal<SyncConnector | null>(null);
  protected readonly until = computed(() => {
    const expiresAt = this.connector()?.expiresAt;
    return expiresAt ? formatDayYear(parseDay(expiresAt.slice(0, 10))) : '';
  });
  protected readonly command = computed(() => {
    const made = this.connector();
    return made
      ? `claude mcp add --transport http --scope user study-track ${made.address} --header "Authorization: Bearer ${made.key}"`
      : '';
  });

  protected async connect(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    const reply = await this.sync.createConnector(this.t.title);
    this.busy.set(false);
    if (reply.ok) {
      this.connector.set(reply);
      this.made.emit();
    } else {
      this.error.set(this.reason(reply.code));
    }
  }

  protected select(event: Event): void {
    (event.target as HTMLInputElement).select();
  }

  protected async copy(what: string, words: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(words);
      this.store.say(this.t.copied(what));
    } catch {
      this.store.say(this.t.blocked);
    }
  }

  private reason(code: string): string {
    switch (code) {
      case 'BAD_REQUEST':
        return this.t.full;
      case 'OFFLINE':
        return SYNC_COPY.errors.network;
      case 'RATE_LIMITED':
        return SYNC_COPY.errors.busy;
      default:
        return SYNC_COPY.errors.unavailable;
    }
  }
}
