import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { deviceKind, SyncEngine } from '@ah/platform/sync';
import { formatDayYear, parseDay } from '@ah/products/studytrack/domain';
import type { SyncDevice } from '@ah/shared/sync';
import { AhButton } from '@ah/ui';
import { StudyPrefs } from '../state/study-prefs';
import { ClaudeConnect } from './claude-connect';
import { CLAUDE_COPY } from './claude-copy';
import { DEVICES_CARD } from './devices-card';
import { SYNC_COPY } from './sync-copy';

/**
 * Opt-in device sync, on the Plan screen (ADR-0034, after SerraCalc's
 * panel, ADR-0032). Off: what it does and where the data goes, then "Turn
 * on" or "I have a code". On: where it stands, Sync now, a code to link
 * another device (with a countdown and a link to copy), a key for Claude
 * (ADR-0064), the linked devices, and the ways out. A link from another
 * device (`#link=CODE`) opens the code form, filled in, and waits for the
 * learner to confirm.
 */
@Component({
  selector: 'st-sync-panel',
  imports: [AhButton, ClaudeConnect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sync-panel.html',
  styleUrl: './sync-panel.scss',
})
export class SyncPanel {
  protected readonly sync = inject(SyncEngine);
  protected readonly t = SYNC_COPY;
  protected readonly claude = CLAUDE_COPY;
  private readonly document = inject(DOCUMENT);
  private readonly prefs = inject(StudyPrefs);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly name = signal<string>(SYNC_COPY.kinds[deviceKind()]);
  protected readonly joining = signal(false);
  protected readonly code = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly pairing = signal<{
    code: string;
    expiresAt: string;
  } | null>(null);
  protected readonly copied = signal(false);
  protected readonly devices = signal<readonly SyncDevice[] | null>(null);
  protected readonly hasKey = computed(
    () => this.devices()?.some((d) => d.keyUntil) ?? false,
  );
  private readonly now = signal(Date.now());
  private readonly codeInput =
    viewChild<ElementRef<HTMLInputElement>>('codeInput');

  /** The code's time left, in milliseconds. */
  protected readonly remaining = computed(() => {
    const pairing = this.pairing();
    return pairing
      ? Math.max(0, Date.parse(pairing.expiresAt) - this.now())
      : 0;
  });
  protected readonly remainingText = computed(() => {
    const seconds = Math.ceil(this.remaining() / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  });

  protected readonly statusText = computed(() => {
    const t = this.t;
    switch (this.sync.status()) {
      case 'syncing':
        return t.syncing;
      case 'offline':
        return t.offline;
      case 'waiting':
        return t.waiting;
      case 'unavailable':
        return t.unavailable;
      case 'attention':
        return this.sync.problem() === 'clock'
          ? t.clock
          : this.sync.problem() === 'full'
            ? t.full
            : t.tooLarge;
      default: {
        const at = this.sync.lastSyncAt();
        return at ? t.synced(this.when(at)) : t.never;
      }
    }
  });

  protected readonly usageText = computed(() => {
    const usage = this.sync.usage();
    return usage
      ? this.t.usage(this.size(usage.bytes), this.size(usage.maxBytes))
      : null;
  });

  constructor() {
    effect(() => {
      if (this.sync.on()) untracked(() => void this.loadDevices());
      else this.devices.set(null);
    });
    const tick = setInterval(() => {
      if (this.pairing()) this.now.set(Date.now());
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(tick));

    // A link from another device: fill the code in, and let the learner
    // confirm (a link alone never joins a space).
    afterNextRender(() => {
      const location = this.document.defaultView?.location;
      const match = /^#link=([0-9A-Za-z]{4}-?[0-9A-Za-z]{4})$/.exec(
        location?.hash ?? '',
      );
      if (!match || !location || this.sync.on()) return;
      this.prefs.setFolded(DEVICES_CARD, false);
      this.code.set(match[1].toUpperCase());
      this.joining.set(true);
      this.document.defaultView?.history.replaceState(
        null,
        '',
        location.pathname + location.search,
      );
      setTimeout(() => {
        this.host.nativeElement.scrollIntoView?.({ block: 'center' });
        this.codeInput()?.nativeElement.focus();
      });
    });
  }

  protected startJoin(): void {
    this.error.set(null);
    this.joining.set(true);
    setTimeout(() => this.codeInput()?.nativeElement.focus());
  }

  protected async turnOn(): Promise<void> {
    await this.run(() => this.sync.turnOn(this.deviceName()));
  }

  protected async join(): Promise<void> {
    const joined = await this.run(() =>
      this.sync.join(this.code(), this.deviceName()),
    );
    if (joined) {
      this.joining.set(false);
      this.code.set('');
    }
  }

  protected async link(): Promise<void> {
    this.copied.set(false);
    const reply = await this.sync.linkCode();
    if (reply.ok) {
      this.now.set(Date.now());
      this.pairing.set({ code: reply.code, expiresAt: reply.expiresAt });
      this.error.set(null);
    } else {
      this.error.set(this.errorText(reply.code));
    }
  }

  protected async copyLink(): Promise<void> {
    const pairing = this.pairing();
    if (!pairing) return;
    const url = new URL('plan', this.document.baseURI);
    url.hash = `link=${pairing.code}`;
    try {
      await navigator.clipboard.writeText(url.toString());
      this.copied.set(true);
    } catch {
      // No clipboard here: the code on screen does the same.
    }
  }

  protected async syncNow(): Promise<void> {
    await this.sync.syncNow();
    await this.loadDevices();
  }

  protected async remove(device: SyncDevice): Promise<void> {
    const copy = device.keyUntil ? this.claude : this.t;
    if (!confirm(copy.removeConfirm(device.name))) return;
    const reply = await this.sync.removeDevice(device.id);
    if (!reply.ok) this.error.set(this.errorText(reply.code));
    await this.loadDevices();
  }

  protected async turnOff(): Promise<void> {
    if (!confirm(this.t.turnOffConfirm)) return;
    this.pairing.set(null);
    await this.sync.turnOffHere();
  }

  protected async deleteCloud(): Promise<void> {
    if (!confirm(this.t.deleteConfirm)) return;
    this.pairing.set(null);
    const reply = await this.sync.deleteCloudCopy();
    if (!reply.ok) this.error.set(this.errorText(reply.code));
  }

  /** A code read out one character at a time. */
  protected spelled(code: string): string {
    return code.replace('-', '').split('').join(' ');
  }

  /** When a device last synced, or how an assistant's key stands. */
  protected about(device: SyncDevice): string {
    if (!device.keyUntil) return this.t.lastSeen(this.when(device.lastSeenAt));
    if (Date.parse(device.keyUntil) <= Date.now()) return this.claude.expired;
    const used =
      device.lastSeenAt === device.createdAt
        ? this.claude.unused
        : this.claude.used(this.when(device.lastSeenAt));
    const until = formatDayYear(parseDay(device.keyUntil.slice(0, 10)));
    return `${used}, ${this.claude.until(until)}`;
  }

  protected when(iso: string): string {
    const date = new Date(iso);
    const today = new Date().toDateString() === date.toDateString();
    return new Intl.DateTimeFormat(
      'en-GB',
      today
        ? { timeStyle: 'short' }
        : {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          },
    ).format(date);
  }

  private async run(
    action: () => Promise<{ ok: boolean; code?: string }>,
  ): Promise<boolean> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const reply = await action();
      if (!reply.ok) this.error.set(this.errorText(reply.code ?? ''));
      return reply.ok;
    } finally {
      this.busy.set(false);
    }
  }

  protected async loadDevices(): Promise<void> {
    const reply = await this.sync.devices();
    if (reply.ok) this.devices.set(reply.devices);
  }

  private deviceName(): string {
    return this.name().trim() || this.t.kinds[deviceKind()];
  }

  private errorText(code: string): string {
    const errors = this.t.errors;
    switch (code) {
      case 'CODE_INVALID':
        return errors.code;
      case 'OFFLINE':
        return errors.network;
      case 'RATE_LIMITED':
        return errors.busy;
      default:
        return errors.unavailable;
    }
  }

  private size(bytes: number): string {
    return bytes >= 1_000_000
      ? `${(bytes / 1_000_000).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1000))} KB`;
  }
}
