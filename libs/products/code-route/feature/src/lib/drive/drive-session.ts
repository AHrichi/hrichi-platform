import { signal } from '@angular/core';
import {
  CarefulDriver,
  type Decision,
  Drive,
  type DriveFrame,
  type Vehicle,
  type World,
} from '@ah/products/code-route/domain';
import { DriverInput } from './driver-input';

export type SessionState = 'ready' | 'running' | 'paused' | 'done';

/** How often the dashboard is written again; the road has its own pace. */
const HUD_SECONDS = 1 / 12;
/** How long a decision stays said on the road. */
const SAID_SECONDS = 5;

/**
 * One drive being driven: the clock, the hands on the wheel (a person's or
 * the careful driver's), and what the page shows of it.
 */
export class DriveSession {
  readonly drive: Drive;
  readonly input: DriverInput;
  readonly state = signal<SessionState>('ready');
  readonly hud = signal<DriveFrame | null>(null);
  readonly said = signal<Decision | null>(null);
  readonly right = signal(0);
  readonly total = signal(0);
  /** The careful driver is, or was, at the wheel: nothing counts. */
  readonly watched = signal(false);
  readonly watching = signal(false);

  private robot: CarefulDriver | null = null;
  private request = 0;
  private last = 0;
  private sinceHud = 0;
  private saidFor = 0;
  private heard = 0;

  constructor(
    readonly world: World,
    readonly vehicle: Vehicle,
    easyClutch: boolean,
    private readonly on: {
      picture?: (frame: DriveFrame) => void;
      done: (session: DriveSession) => void;
    },
    /** The overhead map alone needs every picture; the dashboard doesn't. */
    private readonly smooth: () => boolean = () => false,
  ) {
    this.drive = new Drive(world, vehicle, {
      easyClutch: easyClutch && vehicle.gearbox === 'manual',
    });
    this.input = new DriverInput(vehicle);
    this.input.reset(vehicle, world.start.running);
    this.hud.set(this.drive.frame());
  }

  start(watch = false): void {
    if (watch) {
      this.robot = new CarefulDriver(this.drive);
      this.watched.set(true);
      this.watching.set(true);
    }
    this.resume();
  }

  /** From the careful driver to the person, in the gear the car is in. */
  takeOver(): void {
    this.robot = null;
    this.watching.set(false);
    this.input.release();
    this.input.gear = this.drive.car.gear;
    this.input.handbrake = false;
  }

  resume(): void {
    if (this.state() === 'running' || this.state() === 'done') return;
    this.state.set('running');
    this.last = performance.now();
    this.request = requestAnimationFrame(this.tick);
  }

  pause(): void {
    if (this.state() !== 'running') return;
    this.state.set('paused');
    this.input.release();
    cancelAnimationFrame(this.request);
  }

  stop(): void {
    cancelAnimationFrame(this.request);
    if (this.state() === 'running') this.state.set('paused');
  }

  /** Lets `seconds` pass: the clock calls it, and so do the tests. */
  advance(seconds: number): void {
    const { drive } = this;
    const controls = this.robot
      ? this.robot.controls(seconds)
      : this.input.read(seconds, drive.car.speed);
    drive.step(controls, seconds);
    this.listen(seconds);
    const frame = drive.frame();
    this.on.picture?.(frame);
    this.sinceHud += seconds;
    if (this.sinceHud >= HUD_SECONDS || drive.done || this.smooth()) {
      this.sinceHud = 0;
      this.hud.set(frame);
    }
    if (drive.done) {
      this.state.set('done');
      cancelAnimationFrame(this.request);
      this.on.done(this);
    }
  }

  private readonly tick = (now: number): void => {
    if (this.state() !== 'running') return;
    const seconds = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.request = requestAnimationFrame(this.tick);
    if (seconds > 0) this.advance(seconds);
  };

  private listen(seconds: number): void {
    const { decisions } = this.drive;
    this.saidFor += seconds;
    const fresh = decisions.slice(this.heard);
    if (fresh.length) {
      this.heard = decisions.length;
      if (fresh.some((d) => d.outcome === 'gear-popped')) {
        this.input.poppedOut();
      }
      // Of two at once, the mistake is the one to hear about.
      this.said.set(fresh.find((d) => !d.right) ?? fresh[fresh.length - 1]);
      this.saidFor = 0;
      this.right.update((n) => n + fresh.filter((d) => d.right).length);
      this.total.set(decisions.length);
    } else if (this.saidFor > SAID_SECONDS && this.said()) {
      this.said.set(null);
    }
  }
}
