import {
  type Controls,
  HANDS_OFF,
  type Vehicle,
} from '@ah/products/code-route/domain';

/** Keys by their place on the keyboard, so AZERTY and QWERTY both work. */
const KEYS = {
  gas: ['ArrowUp', 'KeyW'],
  brake: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  clutch: ['ShiftLeft', 'ShiftRight', 'KeyC'],
  starter: ['KeyI'],
  lookLeft: ['KeyF'],
  lookRight: ['KeyG'],
} as const;
type Held = keyof typeof KEYS;

export type Pedal = 'gas' | 'brake' | 'clutch';

const toward = (from: number, to: number, step: number): number =>
  from < to ? Math.min(to, from + step) : Math.max(to, from - step);

/**
 * Turns keys, touches and a game controller into a driver's hands and feet.
 * A key is on or off but a foot is not, so pedals travel, and the clutch
 * comes up slowly where it bites, as a careful left foot would do it.
 */
export class DriverInput {
  gear = 0;
  handbrake = true;
  /** Pedals pressed on the screen, from 0 to 1, and the wheel there. */
  readonly touch: Record<Pedal, number> = { gas: 0, brake: 0, clutch: 0 };
  wheel: number | null = null;
  starter = false;
  /** A look held on the screen: 1 is left, -1 is right. */
  glance: -1 | 0 | 1 = 0;

  private padLook = 0;
  private readonly held = new Set<string>();
  private readonly now = { gas: 0, brake: 0, clutch: 0, steer: 0 };
  private pads: readonly boolean[] = [];

  constructor(private vehicle: Vehicle) {}

  /** A fresh car: everything let go, in neutral, handbrake on. */
  reset(vehicle: Vehicle, running: boolean): void {
    this.vehicle = vehicle;
    this.release();
    this.gear = 0;
    this.handbrake = running ? false : true;
    Object.assign(this.now, { gas: 0, brake: 0, clutch: 0, steer: 0 });
  }

  release(): void {
    this.held.clear();
    Object.assign(this.touch, { gas: 0, brake: 0, clutch: 0 });
    this.wheel = null;
    this.starter = false;
    this.glance = 0;
  }

  /** Where the driver looks, from 1 for left to -1 for right. */
  get look(): number {
    const keys =
      (this.down('lookLeft') ? 1 : 0) - (this.down('lookRight') ? 1 : 0);
    return keys || this.glance || this.padLook;
  }

  /** True when the key means something here. */
  press(code: string, repeat = false): boolean {
    if (Object.values(KEYS).some((codes) => codes.includes(code as never))) {
      this.held.add(code);
      return true;
    }
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(code);
    if (repeat && (digit || ['KeyE', 'KeyQ', 'Space'].includes(code))) {
      return true;
    }
    if (digit) this.choose(Number(digit[1]));
    else if (code === 'KeyE') this.shift(1);
    else if (code === 'KeyQ') this.shift(-1);
    else if (code === 'KeyN') this.choose(0);
    else if (code === 'KeyR') this.choose(-1);
    else if (code === 'Space') this.handbrake = !this.handbrake;
    else return false;
    return true;
  }

  lift(code: string): void {
    this.held.delete(code);
  }

  private down(what: Held): boolean {
    return KEYS[what].some((code) => this.held.has(code));
  }

  get highest(): number {
    return this.vehicle.gearbox === 'automatic'
      ? 1
      : this.vehicle.ratios.length;
  }

  choose(gear: number): void {
    if (gear <= this.highest) this.gear = Math.max(-1, gear);
  }
  shift(by: number): void {
    this.choose(Math.max(-1, this.gear + by));
  }

  /** The gearbox put itself in neutral: the lever moved with it. */
  poppedOut(): void {
    this.gear = 0;
  }

  read(dt: number, speed: number): Controls {
    const pad = this.gamepad();
    this.padLook = pad?.look ?? 0;
    const want = (pedal: Pedal, analog: number): number =>
      Math.max(this.down(pedal) ? 1 : 0, this.touch[pedal], analog);
    const { now } = this;
    const gas = want('gas', pad?.gas ?? 0);
    const brake = want('brake', pad?.brake ?? 0);
    const clutch = want('clutch', pad?.clutch ?? 0);
    now.gas = toward(now.gas, gas, dt * (gas > now.gas ? 1.3 : 5));
    now.brake = toward(now.brake, brake, dt * (brake > now.brake ? 2.1 : 6));
    const biting = now.clutch < 0.74 && now.clutch > 0.2 && Math.abs(speed) < 4;
    now.clutch = toward(
      now.clutch,
      clutch,
      dt * (clutch > now.clutch ? 9 : biting ? 0.42 : 4),
    );

    const drawn = this.wheel ?? pad?.steer ?? null;
    if (drawn !== null && (drawn !== 0 || this.wheel !== null)) {
      now.steer = toward(now.steer, drawn, dt * 5);
    } else {
      const keys = (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0);
      // As far as a car can turn at this speed without sliding.
      const most = Math.min(
        1,
        Math.atan((5 * this.vehicle.wheelbase) / Math.max(1, speed ** 2)) /
          this.vehicle.lock,
      );
      const back = Math.sign(now.steer) !== keys && now.steer !== 0;
      now.steer = toward(
        now.steer,
        keys * most,
        dt * (keys === 0 ? 2.4 : back ? 3.4 : 0.35 + 1.1 * most),
      );
    }
    return {
      ...HANDS_OFF,
      ...now,
      gear: this.gear,
      handbrake: this.handbrake,
      starter: this.down('starter') || this.starter || (pad?.starter ?? false),
    };
  }

  /** Triggers for pedals, bumpers for gears, the right stick to look. */
  private gamepad(): {
    gas: number;
    brake: number;
    clutch: number;
    steer: number;
    look: number;
    starter: boolean;
  } | null {
    const pad = globalThis.navigator?.getGamepads?.().find((p) => p?.connected);
    if (!pad || pad.mapping !== 'standard') return null;
    const { buttons, axes } = pad;
    const on = buttons.map((button) => button.pressed);
    const fresh = (i: number): boolean => on[i] && !this.pads[i];
    if (fresh(5)) this.shift(1);
    if (fresh(4)) this.shift(-1);
    if (fresh(1)) this.handbrake = !this.handbrake;
    this.pads = on;
    const steer = Math.abs(axes[0] ?? 0) < 0.08 ? 0 : (axes[0] ?? 0);
    return {
      gas: buttons[7]?.value ?? 0,
      brake: buttons[6]?.value ?? 0,
      clutch: on[0] ? 1 : 0,
      steer,
      look: Math.abs(axes[2] ?? 0) < 0.3 ? 0 : -(axes[2] ?? 0),
      starter: on[3] ?? false,
    };
  }
}
