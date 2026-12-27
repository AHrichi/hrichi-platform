import { computed, Injectable, signal } from '@angular/core';
import {
  type GearOrder,
  type GearReport,
  LineReader,
  orderLine,
  parseOrder,
  parseReport,
  reportLine,
  type UnitKind,
} from '@ah/products/lasertag/domain/gear';

/** The part of Web Serial used here: TypeScript's DOM types don't have it. */
interface SerialPort extends EventTarget {
  readonly readable: ReadableStream<Uint8Array> | null;
  readonly writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
}
interface Serial {
  requestPort(): Promise<SerialPort>;
}

export type LinkState = 'off' | 'connecting' | 'on' | 'lost';

export interface UnitSeen {
  readonly kind: UnitKind;
  readonly unit: number;
  readonly battery: number | null;
  /** `Date.now()` of the last thing heard from it. */
  readonly at: number;
}

export interface LinkLine {
  readonly n: number;
  readonly out: boolean;
  readonly text: string;
}

/** As in the firmware's `barq_device.h`. */
const BAUD = 460_800;
/** The gateway stops a match after 5 s without a word from the app. */
const KEEP_ALIVE_MS = 1500;
const BEAT_MS = 2000;
const KEPT_LINES = 40;

/**
 * The gear on the other end of the gateway's USB cable, or pretend gear
 * that sends the same lines. One link for the whole team part, so a match
 * at the counter uses what was connected on the test page.
 */
@Injectable({ providedIn: 'root' })
export class GearLink {
  readonly state = signal<LinkState>('off');
  readonly pretend = signal(false);
  readonly failed = signal(false);
  /** The gateway has said its name: it is ours, with the right program. */
  readonly greeted = signal(false);
  readonly lines = signal<readonly LinkLine[]>([]);
  private readonly seen = signal<ReadonlyMap<string, UnitSeen>>(new Map());
  readonly units = computed(() =>
    [...this.seen().values()].sort(
      (a, b) => a.unit - b.unit || a.kind.localeCompare(b.kind),
    ),
  );

  private readonly listeners = new Set<(report: GearReport) => void>();
  private port: SerialPort | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private writing: Promise<void> = Promise.resolve();
  private beats: ReturnType<typeof setInterval> | null = null;
  private alive: ReturnType<typeof setInterval> | null = null;
  private count = 0;

  private get serial(): Serial | null {
    const nav = globalThis.navigator as
      (Navigator & { serial?: Serial }) | undefined;
    return nav?.serial ?? null;
  }
  /** Chrome and Edge on a computer; not phones, Firefox or Safari. */
  readonly supported = this.serial !== null;

  /** Calls `listener` for every report; returns the way to stop. */
  listen(listener: (report: GearReport) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async connect(): Promise<void> {
    const serial = this.serial;
    if (!serial || this.state() === 'connecting') return;
    await this.disconnect();
    this.failed.set(false);
    let port: SerialPort;
    try {
      port = await serial.requestPort();
    } catch {
      return; // Nobody chose a port: that is an answer, not a failure.
    }
    this.state.set('connecting');
    try {
      await port.open({ baudRate: BAUD });
      this.port = port;
      this.state.set('on');
      void this.read(port);
    } catch {
      this.failed.set(true);
      this.state.set('off');
    }
  }

  private async read(port: SerialPort): Promise<void> {
    const text = new TextDecoder();
    const lines = new LineReader();
    try {
      const reader = port.readable?.getReader();
      if (!reader) throw new Error('No readable side');
      this.reader = reader;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        for (const line of lines.push(text.decode(value, { stream: true }))) {
          this.take(line);
        }
      }
    } catch {
      // The cable came out: handled below, like an ordinary end.
    }
    if (this.port !== port) return; // Disconnected on purpose.
    this.port = null;
    this.reader = null;
    this.stopKeepAlive();
    this.state.set('lost');
  }

  /** Kits that exist only here, one blaster and one vest per number. */
  async connectPretend(numbers: readonly number[]): Promise<void> {
    await this.disconnect();
    this.failed.set(false);
    this.pretend.set(true);
    this.state.set('on');
    const beat = () => {
      this.take(reportLine({ type: 'gateway', version: 1 }));
      for (const unit of numbers) {
        const battery = 95 - ((unit * 7) % 40);
        this.take(reportLine({ type: 'beat', kind: 'blaster', unit, battery }));
        this.take(reportLine({ type: 'beat', kind: 'vest', unit, battery }));
      }
    };
    beat();
    this.beats = setInterval(beat, BEAT_MS);
  }

  async disconnect(): Promise<void> {
    if (this.alive) this.send({ type: 'match', on: false });
    this.stopKeepAlive();
    if (this.beats) clearInterval(this.beats);
    this.beats = null;
    const { port, reader } = this;
    this.port = null;
    this.reader = null;
    this.pretend.set(false);
    this.greeted.set(false);
    this.seen.set(new Map());
    this.lines.set([]);
    this.state.set('off');
    try {
      await this.writing;
      await reader?.cancel();
      reader?.releaseLock();
      await port?.close();
    } catch {
      // Already gone with its cable.
    }
  }

  send(order: GearOrder): void {
    if (order.type === 'match') {
      this.stopKeepAlive();
      if (order.on) {
        this.alive = setInterval(
          () => this.write(orderLine(order)),
          KEEP_ALIVE_MS,
        );
      }
    }
    this.write(orderLine(order));
  }

  private stopKeepAlive(): void {
    if (this.alive) clearInterval(this.alive);
    this.alive = null;
  }

  private write(line: string): void {
    this.note(line, true);
    if (this.pretend()) {
      this.answer(line);
      return;
    }
    const writable = this.port?.writable;
    if (!writable) return;
    this.writing = this.writing.then(async () => {
      const writer = writable.getWriter();
      try {
        await writer.write(new TextEncoder().encode(`${line}\n`));
      } catch {
        // The reading side notices a lost cable and says so.
      } finally {
        writer.releaseLock();
      }
    });
  }

  /** What a pretend kit does when tested: it says hello again. */
  private answer(line: string): void {
    const order = parseOrder(line);
    if (order?.type !== 'test') return;
    this.take(
      reportLine({ type: 'hello', kind: order.kind, unit: order.unit }),
    );
  }

  /** What pretend gear says, through the same line and checks as real gear. */
  report(report: GearReport): void {
    this.take(reportLine(report));
  }

  /** A line from the gear. Pretend matches come in through here too. */
  take(line: string): void {
    const report = parseReport(line);
    if (!report) return;
    this.note(line, false);
    if (report.type === 'gateway') this.greeted.set(true);
    else this.see(report);
    for (const listener of [...this.listeners]) listener(report);
  }

  private see(report: Exclude<GearReport, { type: 'gateway' }>): void {
    const kind: UnitKind =
      report.type === 'shot'
        ? 'blaster'
        : report.type === 'hit'
          ? 'vest'
          : report.kind;
    const key = `${kind}${report.unit}`;
    this.seen.update((seen) =>
      new Map(seen).set(key, {
        kind,
        unit: report.unit,
        battery:
          report.type === 'beat'
            ? report.battery
            : (seen.get(key)?.battery ?? null),
        at: Date.now(),
      }),
    );
  }

  private note(text: string, out: boolean): void {
    this.lines.update((l) =>
      [{ n: this.count++, out, text }, ...l].slice(0, KEPT_LINES),
    );
  }
}
