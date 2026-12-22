import {
  computed,
  DestroyRef,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import {
  CheckOutbox,
  DoorOutbox,
  type DoorRow,
  IncidentOutbox,
  type IncidentReport,
  type IncidentRow,
  type OutboxRow,
  RideOutbox,
  type RideRow,
  ScanOutbox,
  type ScanRow,
  WindOutbox,
  type WindRow,
} from '@ah/products/gabes/data-access';
import type {
  CheckEvent,
  DoorCount,
  PhoneQueue,
  Ride,
  TicketScan,
  WindReading,
} from '@ah/products/gabes/domain';
import { SITE_ADMIN } from '../build/website/site-admin.token';
import { PARK_DATABASE, PARK_REMOTE } from './park-remote.token';

export type QueuedKind =
  'check' | 'wind' | 'incident' | 'door' | 'ride' | 'scan';

/** One event on this phone, as the health page lists it. */
export interface QueuedItem {
  readonly id: string;
  readonly kind: QueuedKind;
  readonly status: 'pending' | 'sent' | 'rejected';
  readonly savedAt: string;
  readonly error: string | null;
}

function item(
  kind: QueuedKind,
  row: {
    id: string;
    status: QueuedItem['status'];
    savedAt: string;
    error: string | null;
  },
): QueuedItem {
  return {
    id: row.id,
    kind,
    status: row.status,
    savedAt: row.savedAt,
    error: row.error,
  };
}

/** How often to retry while something waits, ms. */
const RETRY_MS = 30_000;

/**
 * Keeps the phone's outboxes moving (review §3.2): checks and gust
 * readings are sent after every save, when the network comes back, when
 * the app opens, and every 30 s while anything waits. Background Sync
 * isn't on iOS, so the app does it itself.
 */
@Injectable({ providedIn: 'root' })
export class CheckSync {
  private readonly checks: CheckOutbox;
  private readonly wind: WindOutbox;
  private readonly reports: IncidentOutbox;
  private readonly doors: DoorOutbox;
  private readonly rides: RideOutbox;
  private readonly scans: ScanOutbox;
  private readonly sentListeners: (() => void)[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private destroyed = false;

  /** Checks not yet on the server (pending or refused), oldest first. */
  readonly waiting = signal<readonly OutboxRow[]>([]);
  /** Gust readings not yet on the server, oldest first. */
  readonly waitingWind = signal<readonly WindRow[]>([]);
  /** Incident reports not yet on the server, photos and all. */
  readonly waitingIncidents = signal<readonly IncidentRow[]>([]);
  /** Door counts not yet on the server. */
  readonly waitingDoors = signal<readonly DoorRow[]>([]);
  /** Ride taps not yet on the server. */
  readonly waitingRides = signal<readonly RideRow[]>([]);
  /** Tickets let in at the gate, not yet on the server (ADR-0045). */
  readonly waitingScans = signal<readonly ScanRow[]>([]);

  /** Every outbox's rows, with what kind of event each is. */
  readonly everything = computed<readonly QueuedItem[]>(() => [
    ...this.waiting().map((r) => item('check', r)),
    ...this.waitingWind().map((r) => item('wind', r)),
    ...this.waitingIncidents().map((r) => item('incident', r)),
    ...this.waitingDoors().map((r) => item('door', r)),
    ...this.waitingRides().map((r) => item('ride', r)),
    ...this.waitingScans().map((r) => item('scan', r)),
  ]);

  /** For the health page: how much waits, since when, what was refused. */
  readonly queue = computed<PhoneQueue>(() => {
    const all = this.everything();
    const pending = all
      .filter((i) => i.status === 'pending')
      .map((i) => i.savedAt)
      .sort();
    return {
      pending: pending.length,
      oldestPendingAt: pending[0] ?? null,
      refused: all.filter((i) => i.status === 'rejected').length,
    };
  });

  constructor() {
    const db = inject(PARK_DATABASE);
    const remote = inject(PARK_REMOTE);
    this.checks = new CheckOutbox(db, remote);
    this.wind = new WindOutbox(db, remote);
    this.reports = new IncidentOutbox(db, remote);
    this.doors = new DoorOutbox(db, remote);
    this.rides = new RideOutbox(db, remote);
    const site = inject(SITE_ADMIN);
    this.scans = new ScanOutbox(db, (scan) => site.recordTicketScan(scan));
    const onOnline = () => void this.flush();
    globalThis.addEventListener?.('online', onOnline);
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      globalThis.removeEventListener?.('online', onOnline);
      this.stopTimer();
    });
  }

  /** How many events wait to be sent. */
  pendingCount(): number {
    return (
      this.waiting().filter((r) => r.status === 'pending').length +
      this.waitingWind().filter((r) => r.status === 'pending').length +
      this.waitingIncidents().filter((r) => r.status === 'pending').length +
      this.waitingDoors().filter((r) => r.status === 'pending').length +
      this.waitingRides().filter((r) => r.status === 'pending').length +
      this.waitingScans().filter((r) => r.status === 'pending').length
    );
  }

  /** Called once when the app opens. */
  async start(): Promise<void> {
    await this.flush();
  }

  /** Saves a check on the phone first, then tries to send. */
  async save(check: CheckEvent): Promise<void> {
    await this.checks.save(check);
    await this.refresh();
    void this.flush();
  }

  /** Saves a gust reading on the phone first, then tries to send. */
  async saveWind(reading: WindReading): Promise<void> {
    await this.wind.save(reading);
    await this.refresh();
    void this.flush();
  }

  /** Saves an incident report, photos included, on the phone first. */
  async saveIncident(report: IncidentReport): Promise<void> {
    await this.reports.save(report);
    await this.refresh();
    void this.flush();
  }

  /** Someone in or out at the door: on the phone first, then sent. */
  async saveDoorCount(count: DoorCount): Promise<void> {
    await this.doors.save(count);
    await this.refresh();
    void this.flush();
  }

  /** A ride tap: on the phone first, then sent. */
  async saveRide(ride: Ride): Promise<void> {
    await this.rides.save(ride);
    await this.refresh();
    void this.flush();
  }

  /** A ticket let in at the gate: on the phone first, then sent. */
  async saveScan(scan: TicketScan): Promise<void> {
    await this.scans.save(scan);
    await this.refresh();
    void this.flush();
  }

  /** This phone's scans of a night, sent or not: the gate checks them. */
  scansOf(screeningId: string): Promise<readonly ScanRow[]> {
    return this.scans.ofNight(screeningId);
  }

  /**
   * Never throws: an event that can't go now stays saved and waits for the
   * next try. Only a broken phone database (storage full or blocked) ends
   * up here, and the waiting lists still show what is stuck.
   */
  async flush(): Promise<void> {
    if (this.destroyed) return;
    try {
      const [checks, wind, reports, doors, rides, scans] = await Promise.all([
        this.checks.flush(),
        this.wind.flush(),
        this.reports.flush(),
        this.doors.flush(),
        this.rides.flush(),
        this.scans.flush(),
      ]);
      await this.refresh();
      if (
        checks.sent +
          wind.sent +
          reports.sent +
          doors.sent +
          rides.sent +
          scans.sent >
        0
      ) {
        for (const listener of this.sentListeners) listener();
      }
    } catch (error) {
      if (!this.destroyed) console.error('Sync failed', error);
    }
  }

  /** Runs after anything reaches the server, so the board reloads. */
  whenSent(listener: () => void): void {
    this.sentListeners.push(listener);
  }

  /** For a screen that listens only while it's open. */
  stopWhenSent(listener: () => void): void {
    const i = this.sentListeners.indexOf(listener);
    if (i >= 0) this.sentListeners.splice(i, 1);
  }

  private async refresh(): Promise<void> {
    const [checks, wind, reports, doors, rides, scans] = await Promise.all([
      this.checks.waiting(),
      this.wind.waiting(),
      this.reports.waiting(),
      this.doors.waiting(),
      this.rides.waiting(),
      this.scans.waiting(),
    ]);
    this.waiting.set(checks);
    this.waitingWind.set(wind);
    this.waitingIncidents.set(reports);
    this.waitingDoors.set(doors);
    this.waitingRides.set(rides);
    this.waitingScans.set(scans);
    if (this.pendingCount() > 0) this.startTimer();
    else this.stopTimer();
  }

  private startTimer(): void {
    this.timer ??= setInterval(() => void this.flush(), RETRY_MS);
  }

  private stopTimer(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }
}
