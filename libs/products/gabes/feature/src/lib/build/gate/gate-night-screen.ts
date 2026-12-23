import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  gateCounts,
  type GateNight,
  type GateTicket,
  type GateVerdict,
  gateVerdict,
  type TicketScan,
} from '@ah/products/gabes/domain';
import { seatsLabel } from '@ah/products/gabes/domain/site';
import { AhButton } from '@ah/ui';
import { GabesI18n } from '../../i18n/gabes-i18n';
import { CheckSync } from '../../park/check-sync';
import { gateDevice, GATE_COPY, GateStore } from './gate-store';
import { canScanQr, TicketScanner } from './ticket-scanner';

/** What the gate shows after a code: its verdict, or who just came in. */
export type GateShown =
  GateVerdict | { readonly kind: 'in'; readonly ticket: GateTicket };

/** With signal, the list is fetched again this often: other phones' scans. */
const REFRESH_MS = 60_000;

/**
 * One night's gate (ADR-0045, feature 28): scan or type a ticket's code,
 * and the phone says at once whether to let them in, from the list it
 * downloaded, with no signal needed. A paid ticket comes straight in; an
 * unpaid one first says what to collect. Each entry is saved on the phone,
 * then sent; the server keeps the first entry of a ticket, and a second
 * one, from a phone that had no signal, goes to the bookings team.
 */
@Component({
  selector: 'ga-gate-night-screen',
  imports: [AhButton, RouterLink, TicketScanner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './gate-night-screen.html',
  styleUrls: ['../build.scss', './gate-night-screen.scss'],
})
export class GateNightScreen {
  protected readonly app = inject(GabesI18n);
  private readonly store = inject(GateStore);
  private readonly sync = inject(CheckSync);
  private readonly id =
    inject(ActivatedRoute).snapshot.paramMap.get('screeningId') ?? '';
  private readonly device = gateDevice();

  protected readonly t = computed(() => GATE_COPY[this.app.lang()]);
  protected readonly night = signal<GateNight | null>(null);
  protected readonly loaded = signal(false);
  /** The server couldn't be reached: the list is the one kept. */
  protected readonly stale = signal(false);
  protected readonly updating = signal(false);
  private readonly scans = signal<readonly TicketScan[]>([]);
  protected readonly shown = signal<GateShown | null>(null);
  protected readonly typed = signal('');
  protected readonly camera = signal<'ready' | 'none' | 'refused'>(
    canScanQr() ? 'ready' : 'none',
  );
  protected readonly busy = signal(false);

  protected readonly counts = computed(() => {
    const n = this.night();
    return n ? gateCounts(n, this.scans()) : null;
  });
  private readonly mine = computed(() =>
    this.sync.waitingScans().filter((r) => r.screeningId === this.id),
  );
  protected readonly waiting = computed(
    () => this.mine().filter((r) => r.status === 'pending').length,
  );
  protected readonly refused = computed(
    () => this.mine().filter((r) => r.status === 'rejected').length,
  );

  constructor() {
    void this.load();
    const timer = setInterval(() => void this.update(), REFRESH_MS);
    const sent = () => void this.update();
    this.sync.whenSent(sent);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      this.sync.stopWhenSent(sent);
    });
  }

  private async load(): Promise<void> {
    const [saved, scans] = await Promise.all([
      this.store.saved(this.id),
      this.sync.scansOf(this.id),
    ]);
    this.night.set(saved);
    this.scans.set(scans);
    this.loaded.set(true);
    await this.update();
  }

  protected async update(): Promise<void> {
    if (this.updating()) return;
    this.updating.set(true);
    try {
      this.night.set(await this.store.download(this.id));
      this.stale.set(false);
    } catch {
      this.stale.set(true);
    } finally {
      this.updating.set(false);
    }
  }

  /** A code from the camera or typed: the verdict, and a paid one comes in. */
  protected async check(text: string): Promise<void> {
    const night = this.night();
    if (!night || this.busy()) return;
    const verdict = gateVerdict(text, night, this.scans());
    if (verdict.kind === 'admit' && !verdict.toPay) {
      await this.admit(verdict.ticket, 0);
      return;
    }
    this.shown.set(verdict);
    buzz(verdict.kind === 'admit' ? [60, 60, 60] : [200, 100, 200]);
  }

  protected async submitTyped(event: Event): Promise<void> {
    event.preventDefault();
    const text = this.typed();
    this.typed.set('');
    await this.check(text);
  }

  /** Lets them in: on the phone first, sent when there is signal. */
  protected async admit(ticket: GateTicket, collected: number): Promise<void> {
    this.busy.set(true);
    try {
      const scan: TicketScan = {
        id: crypto.randomUUID(),
        screeningId: this.id,
        code: ticket.code,
        at: new Date().toISOString(),
        device: this.device,
        collectedMillimes: collected,
      };
      await this.sync.saveScan(scan);
      this.scans.update((s) => [...s, scan]);
      this.shown.set({ kind: 'in', ticket });
      buzz(80);
    } finally {
      this.busy.set(false);
    }
  }

  protected dismiss(): void {
    this.shown.set(null);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected tone(s: GateShown): 'ok' | 'warn' | 'bad' {
    if (s.kind === 'in') return 'ok';
    if (s.kind === 'admit') return 'warn';
    return 'bad';
  }

  protected seats(ticket: GateTicket): string {
    return seatsLabel(ticket.seats, null, this.app.lang());
  }

  protected time(iso: string): string {
    return this.app.time(iso);
  }

  protected num(n: number): string {
    return this.app.num(n);
  }

  protected money(millimes: number): string {
    return this.app.money(millimes);
  }
}

/** A short buzz for yes, a longer one for no, where the phone can. */
function buzz(pattern: number | number[]): void {
  try {
    (
      navigator as Navigator & { vibrate?: (p: number | number[]) => boolean }
    ).vibrate?.(pattern);
  } catch {
    // No vibration here.
  }
}
