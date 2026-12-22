import type {
  CheckEvent,
  DoorCount,
  Ride,
  TicketScan,
  WindReading,
} from '@ah/products/gabes/domain';
import { Outbox } from './outbox';
import type {
  DoorRow,
  IncidentRow,
  OutboxRow,
  ParkDatabase,
  RideRow,
  ScanRow,
  WindRow,
} from './park-database';
import type { IncidentReport, ParkRemote } from './park-remote';

export type { FlushResult } from './outbox';

/** Checks wait on the phone until they're sent (see `Outbox`). */
export class CheckOutbox extends Outbox<CheckEvent> {
  constructor(
    db: ParkDatabase,
    remote: ParkRemote,
    now: () => Date = () => new Date(),
  ) {
    super(db.outbox, (check) => remote.recordCheck(check), toCheck, now);
  }
}

/** Gust readings wait on the phone until they're sent (see `Outbox`). */
export class WindOutbox extends Outbox<WindReading> {
  constructor(
    db: ParkDatabase,
    remote: ParkRemote,
    now: () => Date = () => new Date(),
  ) {
    super(db.windOutbox, (reading) => remote.recordWind(reading), toWind, now);
  }
}

/**
 * Incident reports wait on the phone, photos and all, until they're sent:
 * an accident at the far end of the zip line may have no signal.
 */
export class IncidentOutbox extends Outbox<IncidentReport> {
  constructor(
    db: ParkDatabase,
    remote: ParkRemote,
    now: () => Date = () => new Date(),
  ) {
    super(
      db.incidentOutbox,
      (report) => remote.reportIncident(report),
      toReport,
      now,
    );
  }
}

/**
 * Door counts wait on the phone until they're sent: tapping +1 at the
 * cinema gate must never wait for the network.
 */
export class DoorOutbox extends Outbox<DoorCount> {
  constructor(
    db: ParkDatabase,
    remote: ParkRemote,
    now: () => Date = () => new Date(),
  ) {
    super(db.doorOutbox, (c) => remote.recordDoorCount(c), toDoor, now);
  }
}

/**
 * Tickets let in at the gate wait on the phone (ADR-0045): the gate never
 * waits for the network. The phone keeps them once sent, so it still knows
 * which tickets it let in.
 */
export class ScanOutbox extends Outbox<TicketScan> {
  constructor(
    private readonly db: ParkDatabase,
    send: (scan: TicketScan) => Promise<unknown>,
    now: () => Date = () => new Date(),
  ) {
    super(
      db.scanOutbox,
      async (scan) => {
        await send(scan);
      },
      toScan,
      now,
    );
  }

  /** This phone's scans of one night, sent or not. */
  async ofNight(screeningId: string): Promise<ScanRow[]> {
    return this.db.scanOutbox
      .where('screeningId')
      .equals(screeningId)
      .toArray();
  }
}

function toScan(row: ScanRow): TicketScan {
  return {
    id: row.id,
    screeningId: row.screeningId,
    code: row.code,
    at: row.at,
    device: row.device,
    collectedMillimes: row.collectedMillimes,
  };
}

/** Ride taps wait on the phone: the tower may have no signal. */
export class RideOutbox extends Outbox<Ride> {
  constructor(
    db: ParkDatabase,
    remote: ParkRemote,
    now: () => Date = () => new Date(),
  ) {
    super(db.rideOutbox, (r) => remote.recordRide(r), toRide, now);
  }
}

function toRide(row: RideRow): Ride {
  return {
    id: row.id,
    activityId: row.activityId,
    delta: row.delta,
    at: row.at,
    by: row.by,
  };
}

function toDoor(row: DoorRow): DoorCount {
  return {
    id: row.id,
    screeningId: row.screeningId,
    delta: row.delta,
    at: row.at,
    by: row.by,
  };
}

function toReport(row: IncidentRow): IncidentReport {
  return { id: row.id, incident: row.incident, photos: row.photos };
}

/** The check as it was made, without the outbox's own fields. */
function toCheck(row: OutboxRow): CheckEvent {
  return {
    id: row.id,
    activityId: row.activityId,
    kind: row.kind,
    passed: row.passed,
    at: row.at,
    by: row.by,
    ...(row.note === undefined ? {} : { note: row.note }),
    ...(row.answers === undefined ? {} : { answers: row.answers }),
  };
}

function toWind(row: WindRow): WindReading {
  return { id: row.id, at: row.at, gustKmh: row.gustKmh, by: row.by };
}
