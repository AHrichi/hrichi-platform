import { hasFault, type Vehicle } from './vehicles';

export const GRAVITY = 9.81;
export const KMH = 3.6;

/** What the driver's hands and feet do. */
export interface Controls {
  /** The pedals, from 0 (up) to 1 (on the floor). */
  readonly gas: number;
  readonly brake: number;
  readonly clutch: number;
  /** The wheel, from -1 (full left) to 1 (full right). */
  readonly steer: number;
  /** The gear wanted: -1 is reverse, 0 neutral; 1 is "D" in an automatic. */
  readonly gear: number;
  readonly handbrake: boolean;
  /** The key turned to the starter. */
  readonly starter: boolean;
}

export const HANDS_OFF: Controls = {
  gas: 0,
  brake: 0,
  clutch: 0,
  steer: 0,
  gear: 0,
  handbrake: true,
  starter: false,
};

/** The road under the car. */
export interface Ground {
  /** The slope ahead of the car's nose: 0.1 climbs ten metres in a hundred. */
  readonly slope: number;
  /** 0.9 on dry asphalt, about 0.55 in the rain. */
  readonly grip: number;
}

export type CarEvent =
  | 'started'
  | 'start-given-up'
  | 'battery-flat'
  | 'lurched'
  | 'stalled'
  | 'idle-cut'
  | 'overheated'
  | 'ground-gears'
  | 'popped-out'
  | 'wheels-locked'
  | 'shifted';

/** Angles in radians, speeds in m/s, heading anticlockwise from east. */
export interface CarState {
  /** The middle of the rear axle. */
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  /** Forwards, negative when rolling back. */
  readonly speed: number;
  readonly acceleration: number;
  /** The front wheels' angle, to the right. */
  readonly wheelAngle: number;
  readonly rpm: number;
  readonly running: boolean;
  /** The gear in mesh, and the automatic's own choice inside "D". */
  readonly gear: number;
  readonly autoGear: number;
  /** Seconds before the gear being changed to takes. */
  readonly shifting: number;
  readonly sinceShift: number;
  /** Seconds the starter has been turning this time. */
  readonly cranking: number;
  /** 1 is a full battery. */
  readonly battery: number;
  /** Seconds the engine has been idling, and rolling with no foot down. */
  readonly idling: number;
  readonly coasting: number;
  /** Coolant and brakes, in °C. */
  readonly coolant: number;
  readonly brakeHeat: number;
  /** Seconds since the start, and since the engine last ran. */
  readonly time: number;
  readonly stoppedFor: number;
}

export function parkedCar(
  vehicle: Vehicle,
  at: { x: number; y: number; heading: number } = { x: 0, y: 0, heading: 0 },
  running = false,
): CarState {
  return {
    ...at,
    speed: 0,
    acceleration: 0,
    wheelAngle: 0,
    rpm: running ? vehicle.idle : 0,
    running,
    gear: 0,
    autoGear: 1,
    shifting: 0,
    sinceShift: 10,
    cranking: 0,
    battery: hasFault(vehicle, 'weak-battery') ? 0.6 : 1,
    idling: 0,
    coasting: 0,
    coolant: running ? 85 : 25,
    brakeHeat: 40,
    time: 0,
    stoppedFor: 0,
  };
}

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));
const RPM = 60 / (2 * Math.PI);

type Curve = readonly (readonly [rpm: number, share: number])[];
/** The share of the peak torque, against the share of the redline. */
const PETROL: Curve = [
  [0, 0.3],
  [0.12, 0.62],
  [0.3, 0.86],
  [0.55, 1],
  [0.8, 0.93],
  [1, 0.74],
  [1.05, 0],
];
const DIESEL: Curve = [
  [0, 0.3],
  [0.17, 0.52],
  [0.3, 0.84],
  [0.42, 1],
  [0.62, 1],
  [0.85, 0.82],
  [1, 0.6],
  [1.05, 0],
];

function along(curve: Curve, at: number): number {
  for (let i = 1; i < curve.length; i++) {
    const [x1, y1] = curve[i];
    if (at <= x1) {
      const [x0, y0] = curve[i - 1];
      return y0 + ((y1 - y0) * (at - x0)) / (x1 - x0);
    }
  }
  return 0;
}

/** Full-gas torque at a speed of the engine, in N·m. */
export function fullTorque(vehicle: Vehicle, rpm: number): number {
  if (vehicle.fuel === 'electric') {
    const base = (vehicle.power * 1000) / Math.max(1, rpm / RPM);
    return rpm > vehicle.redline ? 0 : Math.min(vehicle.peakTorque, base);
  }
  const share = along(
    vehicle.fuel === 'diesel' ? DIESEL : PETROL,
    Math.max(0, rpm) / vehicle.redline,
  );
  const pickup =
    hasFault(vehicle, 'slow-pickup') && rpm < 0.45 * vehicle.redline ? 0.7 : 1;
  return share * pickup * vehicle.peakTorque;
}

/** A small opening already fills an engine that turns slowly. */
export const throttle = (vehicle: Vehicle, gas: number, rpm: number): number =>
  1 - (1 - gas) ** (1 + 2.2 * Math.max(0, 1 - rpm / vehicle.redline));

/** What turning the engine over costs: engine braking. */
export const dragTorque = (vehicle: Vehicle, rpm: number): number =>
  vehicle.fuel === 'electric'
    ? 0
    : vehicle.peakTorque *
      (vehicle.fuel === 'diesel' ? 0.09 : 0.11) *
      (0.6 + (1.4 * Math.max(0, rpm)) / vehicle.redline);

/** Engine turns per wheel turn. Zero in neutral, negative in reverse. */
export function gearing(vehicle: Vehicle, gear: number, autoGear = 1): number {
  if (gear === 0) return 0;
  if (gear < 0) return -vehicle.reverse * vehicle.finalDrive;
  const index = vehicle.gearbox === 'automatic' ? autoGear : gear;
  return (vehicle.ratios[index - 1] ?? 1) * vehicle.finalDrive;
}

/** The engine speed that goes with a road speed in a gear. */
export const rpmAt = (vehicle: Vehicle, gear: number, speed: number): number =>
  Math.abs(gearing(vehicle, gear, gear) * (speed / vehicle.wheelRadius)) * RPM;

/** Seconds the starter needs before the engine catches. */
export function crankNeeded(vehicle: Vehicle, state: CarState): number {
  if (vehicle.fuel === 'electric') return 0.3;
  let need = vehicle.old ? 1.2 : 0.7;
  if (hasFault(vehicle, 'slow-start') && state.coolant < 60) need = 3.4;
  if (hasFault(vehicle, 'hot-restart') && state.coolant >= 60) need = 2.6;
  // A tired battery turns the engine slowly.
  return need * (state.battery < 0.4 ? 1.4 : 1);
}

/** Seconds of idling before a car with this fault cuts out. */
export const IDLE_CUT_AFTER = 14;
/** The gas that keeps it alive. */
export const IDLE_CUT_GAS = 0.06;
export const HOT = 110;
export const BOILING = 122;

/** How hard the car can brake now, in m/s², with the pedal on the floor. */
export function brakingPower(vehicle: Vehicle, state: CarState): number {
  const worn = hasFault(vehicle, 'weak-brakes') ? 0.62 : 1;
  const fades = hasFault(vehicle, 'fading-brakes') ? 160 : 330;
  const fade = 1 - 0.6 * clamp((state.brakeHeat - fades) / 220, 0, 1);
  return vehicle.brakes * worn * fade;
}

/** How much of the clutch's grip is there: none until the biting point. */
export function clutchGrip(pedal: number): number {
  const engaged = clamp((0.72 - pedal) / 0.5, 0, 1);
  return engaged ** 2.6;
}

function clutchCapacity(
  vehicle: Vehicle,
  state: CarState,
  pedal: number,
  wheelSide: number,
): number {
  const engine = state.rpm / RPM;
  if (vehicle.gearbox === 'automatic') {
    if (vehicle.fuel === 'electric') return 4 * vehicle.peakTorque;
    // A torque converter: a creep at idle, a firm hold with revs.
    const locked = Math.abs(engine - wheelSide) < 25 && state.rpm > 1150;
    const pull = 0.09 * (state.rpm / vehicle.idle) ** 2;
    return vehicle.peakTorque * (locked ? 2 : Math.min(1.6, pull));
  }
  const lining = hasFault(vehicle, 'slipping-clutch') ? 0.62 : 1.5;
  return vehicle.peakTorque * lining * clutchGrip(pedal);
}

/** The automatic's choice: lower with the foot down, higher when cruising. */
function automaticGear(vehicle: Vehicle, state: CarState, gas: number): number {
  const { autoGear, sinceShift } = state;
  if (vehicle.ratios.length < 2 || sinceShift < 0.8) return autoGear;
  const rpm = rpmAt(vehicle, autoGear, state.speed);
  const share = vehicle.redline / 6200;
  if (
    autoGear < vehicle.ratios.length &&
    rpm > (2000 + 3400 * gas * gas) * share
  ) {
    return autoGear + 1;
  }
  if (autoGear > 1 && rpm < (1150 + 1100 * gas) * share) return autoGear - 1;
  return autoGear;
}

const STEP = 1 / 240;

/** The car a moment later, and what happened to it meanwhile. */
export function stepCar(
  vehicle: Vehicle,
  state: CarState,
  controls: Controls,
  ground: Ground,
  seconds: number,
): { readonly state: CarState; readonly events: readonly CarEvent[] } {
  const events: CarEvent[] = [];
  const count = Math.max(1, Math.round(seconds / STEP));
  let next = state;
  for (let i = 0; i < count; i++) {
    next = step(vehicle, next, controls, ground, seconds / count, events);
  }
  return { state: next, events };
}

function step(
  vehicle: Vehicle,
  s: CarState,
  controls: Controls,
  ground: Ground,
  dt: number,
  events: CarEvent[],
): CarState {
  const { gas, brake, clutch, handbrake } = controls;
  const automatic = vehicle.gearbox === 'automatic';
  const electric = vehicle.fuel === 'electric';
  let { gear, autoGear, shifting, sinceShift } = s;

  // --- The gear lever.
  shifting = Math.max(0, shifting - dt);
  sinceShift += dt;
  const wanted = clamp(
    Math.round(controls.gear),
    -1,
    automatic ? 1 : vehicle.ratios.length,
  );
  if (wanted !== gear && shifting === 0) {
    const against =
      wanted < 0 ? s.speed > 1 : wanted > 0 && s.speed < -1 && gear !== 0;
    if (wanted === 0) {
      gear = 0;
    } else if (against || (!automatic && clutch < 0.6 && s.running)) {
      if (sinceShift > 0.6) {
        events.push('ground-gears');
        sinceShift = 0;
      }
    } else {
      gear = wanted;
      autoGear = 1;
      sinceShift = 0;
      shifting = hasFault(vehicle, 'stiff-second') && wanted === 2 ? 0.9 : 0.18;
      events.push('shifted');
    }
  }
  if (automatic && gear > 0) {
    const better = automaticGear(vehicle, { ...s, autoGear, sinceShift }, gas);
    if (better !== autoGear) {
      autoGear = better;
      sinceShift = 0;
      shifting = 0.12;
    }
  }
  // Rolling with no foot on a pedal lets go of a worn gear.
  const loose =
    gear >= 3 && gas < 0.02 && brake < 0.05 && clutch < 0.1 && s.speed > 9;
  let coasting = loose ? s.coasting + dt : 0;
  if (hasFault(vehicle, 'pops-out') && coasting > 1.8 && sinceShift > 8) {
    gear = 0;
    sinceShift = 0;
    coasting = 0;
    events.push('popped-out');
  }

  // --- The engine: its key, its starter, its faults.
  let { running, cranking, battery, idling, coolant, stoppedFor } = s;
  let omega = s.rpm / RPM;
  const ratio = shifting > 0 ? 0 : gearing(vehicle, gear, autoGear);
  let engineTorque = 0;
  if (running) {
    cranking = 0;
    stoppedFor = 0;
    battery = Math.min(1, battery + dt * 0.02);
    if (electric) {
      const regen = s.speed * ratio > 0.5 && gas < 0.03 ? 0.18 : 0;
      engineTorque =
        gas * fullTorque(vehicle, s.rpm) - regen * vehicle.peakTorque;
    } else {
      const full = fullTorque(vehicle, s.rpm);
      const drag = dragTorque(vehicle, s.rpm);
      const hold =
        dragTorque(vehicle, vehicle.idle) / fullTorque(vehicle, vehicle.idle);
      // The idle controller: a little gas of its own. A new car creeps on
      // it if the clutch comes up slowly; no car survives letting it go.
      const own = clamp(
        hold + ((vehicle.old ? 2 : 4) * (vehicle.idle - s.rpm)) / vehicle.idle,
        0,
        hold + (vehicle.old ? 0.3 : 0.7),
      );
      const limited =
        s.rpm > vehicle.redline
          ? 0
          : Math.max(throttle(vehicle, gas, s.rpm), own);
      engineTorque = limited * full - drag;
    }
    idling = gas < IDLE_CUT_GAS ? idling + dt : 0;
    if (Math.abs(s.speed) > 3) idling = 0;
    if (hasFault(vehicle, 'idle-cut') && idling > IDLE_CUT_AFTER) {
      running = false;
      idling = 0;
      events.push('idle-cut');
    }
  } else {
    stoppedFor += dt;
    idling = 0;
    engineTorque = omega > 0 ? -dragTorque(vehicle, s.rpm) * 1.5 : 0;
    if (controls.starter) {
      if (battery <= 0.12) {
        if (cranking > 0) events.push('battery-flat');
        cranking = 0;
      } else if (!automatic && gear !== 0 && clutch < 0.6) {
        // In gear with the clutch up, the starter moves the car.
        if (cranking === 0) events.push('lurched');
        cranking += dt;
        engineTorque = cranking < 0.35 ? 0.5 * vehicle.peakTorque : 0;
      } else {
        cranking += dt;
        battery -= dt * (hasFault(vehicle, 'weak-battery') ? 0.055 : 0.02);
        omega = Math.max(omega, electric ? 0 : 240 / RPM);
        engineTorque = 0;
        if (cranking >= crankNeeded(vehicle, s)) {
          running = true;
          omega = electric ? 0 : (vehicle.idle * 1.15) / RPM;
          events.push('started');
        }
      }
    } else {
      if (cranking > 0.25) events.push('start-given-up');
      cranking = 0;
      battery = Math.min(1, battery + dt * 0.012);
    }
  }

  // --- Forces on the car, then the clutch between the two.
  const mass = vehicle.mass * 1.05;
  const weight = vehicle.mass * GRAVITY;
  const slopeForce = -weight * Math.sin(Math.atan(ground.slope));
  const air = -0.6 * vehicle.dragArea * s.speed * Math.abs(s.speed);
  const free = slopeForce + air;

  const power = brakingPower(vehicle, s);
  const asked = brake * power;
  const most = ground.grip * GRAVITY;
  const locks = !vehicle.abs && asked > most && Math.abs(s.speed) > 2;
  const parking = handbrake
    ? GRAVITY * (hasFault(vehicle, 'weak-handbrake') ? 0.055 : 0.24)
    : 0;
  const braking = Math.min(most, locks ? most * 0.78 : asked + parking);
  const friction = vehicle.mass * (braking + 0.013 * GRAVITY);

  const radius = vehicle.wheelRadius;
  const j = vehicle.inertia;
  const wheelSide = ratio * (s.speed / radius);
  const capacity =
    ratio === 0 ? 0 : clutchCapacity(vehicle, s, clutch, wheelSide);
  const efficiency = 0.93;

  /** The torque that brings both sides together in this step, if it can. */
  const clutchTorque = (roadTorque: number, roadInertia: number): number =>
    clamp(
      ((omega - wheelSide) / dt + engineTorque / j - roadTorque / roadInertia) /
        (1 / j + 1 / roadInertia),
      -capacity,
      capacity,
    );

  let torque = 0;
  let speed = s.speed;
  if (ratio !== 0) {
    const roadInertia = (mass * radius * radius) / (ratio * ratio);
    const moving = Math.sign(s.speed);
    torque = clutchTorque(
      ((free - moving * friction) * radius) / ratio,
      roadInertia,
    );
  }
  let drive = (torque * ratio * efficiency) / radius;
  const grip = ground.grip * weight * 0.62;
  drive = clamp(drive, -grip, grip);
  let force = drive + free;
  if (Math.abs(speed) < 0.02 && Math.abs(force) <= friction) {
    // Held still: the engine pushes against a wall.
    if (ratio !== 0) torque = clutchTorque(0, 1e9);
    drive = clamp((torque * ratio * efficiency) / radius, -grip, grip);
    force = drive + free;
    speed = 0;
  }
  if (speed === 0 && Math.abs(force) <= friction) {
    speed = 0;
  } else {
    const direction = speed === 0 ? Math.sign(force) : Math.sign(speed);
    const before = speed;
    speed += ((force - direction * friction) / mass) * dt;
    // Brakes and tyres stop a car; they never push it the other way.
    if (before !== 0 && Math.sign(speed) !== Math.sign(before)) speed = 0;
  }
  if (locks && s.brakeHeat >= 0 && brake > 0.5) {
    if (Math.floor(s.time * 2) !== Math.floor((s.time + dt) * 2)) {
      events.push('wheels-locked');
    }
  }

  omega += ((engineTorque - torque) / j) * dt;
  // The wheels turn an engine that is in gear, never a starter backwards.
  omega = Math.max(0, omega);
  if (electric) omega = Math.abs(ratio * (speed / radius));
  const rpm = omega * RPM;
  if (running && !electric && rpm < 0.5 * vehicle.idle) {
    running = false;
    events.push('stalled');
  }

  // --- Heat.
  const wind = clamp(Math.abs(speed) / 14, 0, 1);
  const target = running
    ? hasFault(vehicle, 'overheats')
      ? 92 + (1 - wind) * 45 + gas * 12
      : 90
    : 25;
  coolant +=
    ((target - coolant) * dt) / (running ? (coolant < 80 ? 45 : 75) : 600);
  if (running && coolant > BOILING) {
    running = false;
    events.push('overheated');
  }
  const work =
    Math.min(friction, vehicle.mass * braking) * Math.abs(speed) * dt;
  const brakeHeat =
    s.brakeHeat +
    work / (vehicle.mass * 9.5) -
    (s.brakeHeat - 25) * dt * (0.004 + 0.0011 * Math.abs(speed));

  // --- Steering: a bicycle's geometry, held back by the tyres' grip.
  const tight = Math.atan((6 * vehicle.wheelbase) / Math.max(1, speed * speed));
  const heavy = hasFault(vehicle, 'heavy-steering')
    ? clamp(0.35 + Math.abs(speed) / 12, 0.35, 1)
    : 1;
  const aim = clamp(controls.steer, -1, 1) * Math.min(vehicle.lock, tight);
  const rate = 1.5 * heavy * dt;
  const wheelAngle = s.wheelAngle + clamp(aim - s.wheelAngle, -rate, rate);
  const pull =
    hasFault(vehicle, 'pulls') && Math.abs(speed) > 1
      ? 0.012 + 0.02 * brake
      : 0;
  const angle = locks ? 0 : wheelAngle + pull;
  let turn = (speed * Math.tan(-angle)) / vehicle.wheelbase;
  const sideways = Math.abs(turn * speed);
  const limit = ground.grip * GRAVITY * 0.9;
  if (sideways > limit) turn *= limit / sideways;
  const heading = s.heading + turn * dt;
  const middle = s.heading + (turn * dt) / 2;

  return {
    x: s.x + Math.cos(middle) * speed * dt,
    y: s.y + Math.sin(middle) * speed * dt,
    heading,
    speed,
    acceleration: (speed - s.speed) / dt,
    wheelAngle,
    rpm,
    running,
    gear,
    autoGear,
    shifting,
    sinceShift,
    cranking,
    battery,
    idling,
    coasting,
    coolant,
    brakeHeat,
    time: s.time + dt,
    stoppedFor,
  };
}

/**
 * The clutch foot of a careful driver, for whoever turns "easy clutch" on:
 * down for a gear or a stop, up as the engine takes the load.
 */
export function easyClutch(
  vehicle: Vehicle,
  state: CarState,
  controls: Controls,
): number {
  if (vehicle.gearbox === 'automatic') return 0;
  if (controls.gear !== state.gear || state.shifting > 0) return 1;
  if (state.gear === 0) return 0;
  const wheels = rpmAt(vehicle, state.gear, state.speed);
  const rolling = Math.sign(state.speed) === Math.sign(state.gear);
  if (rolling && wheels > vehicle.idle * 1.15) {
    return clamp(1 - state.sinceShift / 0.45, 0, 1) * 0.6;
  }
  if (controls.brake > 0.05 || controls.gas < 0.02) return 1;
  const aim = vehicle.idle * (1.15 + 1.5 * controls.gas);
  return clamp(0.46 + (aim - state.rpm) / (vehicle.idle * 1.1), 0.15, 1);
}
