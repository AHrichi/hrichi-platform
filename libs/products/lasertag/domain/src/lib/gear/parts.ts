/**
 * What each device is made of and which wire goes where. The pins are
 * ordinary ones of the ESP32-S3-DevKitC-1: none of the start-up pins (0, 3,
 * 45, 46), the USB pins (19, 20), the memory pins (26 to 37), the serial
 * pins (43, 44) or the board's own light (38 or 48, by version). The
 * battery is read on ADC1, because ADC2 doesn't work while the radio is on.
 */
export type DeviceId = 'blaster' | 'vest' | 'gateway';
export const DEVICES: readonly DeviceId[] = ['blaster', 'vest', 'gateway'];

export const RESERVED_PINS: readonly number[] = [
  0, 3, 45, 46, 19, 20, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 43,
  44, 48,
];

export type PartId =
  | 'board'
  | 'ir-led'
  | 'led-resistor'
  | 'mosfet'
  | 'gate-resistor'
  | 'lens'
  | 'receiver'
  | 'filter-resistor'
  | 'filter-capacitor'
  | 'trigger'
  | 'reload'
  | 'buzzer'
  | 'motor'
  | 'diode'
  | 'pixels'
  | 'battery'
  | 'charger'
  | 'divider'
  | 'switch'
  | 'usb-cable'
  | 'shell'
  | 'vest-fabric';

export interface Part {
  readonly id: PartId;
  /** What to look for in a shop: the same in every language. */
  readonly spec: string;
  readonly qty: Readonly<Partial<Record<DeviceId, number>>>;
}

export const PARTS: readonly Part[] = [
  {
    id: 'board',
    spec: 'ESP32-S3-DevKitC-1 (N8)',
    qty: { blaster: 1, vest: 1, gateway: 1 },
  },
  { id: 'ir-led', spec: 'TSAL6200, 940 nm, 5 mm', qty: { blaster: 1 } },
  { id: 'led-resistor', spec: '15 Ω, 0.5 W', qty: { blaster: 1 } },
  {
    id: 'mosfet',
    spec: 'N-MOSFET, 3.3 V gate (AO3400, IRLB8721)',
    qty: { blaster: 3, vest: 2 },
  },
  { id: 'gate-resistor', spec: '100 Ω + 100 kΩ', qty: { blaster: 3, vest: 2 } },
  { id: 'lens', spec: 'Ø 25 mm, f 40 mm', qty: { blaster: 1 } },
  { id: 'receiver', spec: 'TSOP4838, 38 kHz', qty: { vest: 7 } },
  { id: 'filter-resistor', spec: '100 Ω', qty: { vest: 4 } },
  { id: 'filter-capacitor', spec: '4.7 µF', qty: { vest: 4 } },
  { id: 'trigger', spec: 'Micro switch, NO', qty: { blaster: 1 } },
  { id: 'reload', spec: 'Push button 12 mm, NO', qty: { blaster: 1 } },
  { id: 'buzzer', spec: 'Passive buzzer, 3–5 V', qty: { blaster: 1, vest: 1 } },
  { id: 'motor', spec: 'Vibration motor, 3 V', qty: { blaster: 1, vest: 1 } },
  { id: 'diode', spec: '1N4148', qty: { blaster: 2, vest: 2 } },
  { id: 'pixels', spec: 'WS2812B, 5 V', qty: { blaster: 1, vest: 8 } },
  {
    id: 'battery',
    spec: '18650 Li-ion, 3.7 V, protected',
    qty: { blaster: 1, vest: 1 },
  },
  {
    id: 'charger',
    spec: 'USB-C charger + 5 V boost, 1 cell',
    qty: { blaster: 1, vest: 1 },
  },
  { id: 'divider', spec: '2 × 100 kΩ', qty: { blaster: 1, vest: 1 } },
  { id: 'switch', spec: 'Slide switch, 2 A', qty: { blaster: 1, vest: 1 } },
  { id: 'usb-cable', spec: 'USB data cable', qty: { gateway: 1 } },
  { id: 'shell', spec: 'PETG', qty: { blaster: 1 } },
  { id: 'vest-fabric', spec: 'Sports bib', qty: { vest: 1 } },
];

/** The insulation's colour, for drawing a wire as it looks on the table. */
export const WIRE_COLORS = {
  red: '#d92d20',
  black: '#1a1a1a',
  yellow: '#f2c200',
  green: '#1e9e4a',
  blue: '#2563eb',
  orange: '#f07800',
  purple: '#8b3fd9',
  white: '#f5f5f5',
} as const;
export type WireColor = keyof typeof WIRE_COLORS;

/** What a pin of the board is for. */
export type WireUse =
  | 'ir-led'
  | 'trigger'
  | 'reload'
  | 'buzzer'
  | 'motor'
  | 'pixels'
  | 'battery-sense'
  | 'receiver-front'
  | 'receiver-back'
  | 'receiver-shoulder'
  | 'receiver-head'
  | 'power'
  | 'sensor-power'
  | 'ground';

export interface Wire {
  readonly use: WireUse;
  /** A GPIO number, or one of the board's power pins. */
  readonly pin: number | '5V' | '3V3' | 'GND';
  readonly color: WireColor;
}

const POWER: readonly Wire[] = [
  { use: 'power', pin: '5V', color: 'red' },
  { use: 'ground', pin: 'GND', color: 'black' },
];

export const WIRING: Readonly<Record<DeviceId, readonly Wire[]>> = {
  blaster: [
    ...POWER,
    { use: 'ir-led', pin: 4, color: 'purple' },
    { use: 'trigger', pin: 5, color: 'yellow' },
    { use: 'reload', pin: 6, color: 'green' },
    { use: 'buzzer', pin: 7, color: 'blue' },
    { use: 'motor', pin: 15, color: 'orange' },
    { use: 'pixels', pin: 16, color: 'white' },
    { use: 'battery-sense', pin: 1, color: 'red' },
  ],
  vest: [
    ...POWER,
    // From 3.3 V, never 5 V: their outputs go straight into the board.
    { use: 'sensor-power', pin: '3V3', color: 'orange' },
    { use: 'receiver-head', pin: 4, color: 'purple' },
    { use: 'receiver-front', pin: 5, color: 'yellow' },
    { use: 'receiver-back', pin: 6, color: 'green' },
    { use: 'receiver-shoulder', pin: 17, color: 'blue' },
    { use: 'buzzer', pin: 7, color: 'blue' },
    { use: 'motor', pin: 15, color: 'orange' },
    { use: 'pixels', pin: 16, color: 'white' },
    { use: 'battery-sense', pin: 1, color: 'red' },
  ],
  // The gateway is a bare board on a USB cable.
  gateway: [],
};

export interface PartLine {
  readonly part: Part;
  readonly qty: number;
}

/** Everything to buy for this many kits (a blaster and a vest) and a gateway. */
export function shoppingList(kits: number, gateways = 1): PartLine[] {
  return PARTS.map((part) => ({
    part,
    qty:
      ((part.qty.blaster ?? 0) + (part.qty.vest ?? 0)) * kits +
      (part.qty.gateway ?? 0) * gateways,
  })).filter((line) => line.qty > 0);
}

export interface Cost {
  readonly total: number;
  /** Lines without a price yet: the total leaves them out. */
  readonly missing: number;
}

/** The list's cost at the prices someone typed, each for one piece. */
export function costOf(
  lines: readonly PartLine[],
  prices: Readonly<Partial<Record<PartId, number>>>,
): Cost {
  let total = 0;
  let missing = 0;
  for (const { part, qty } of lines) {
    const price = prices[part.id];
    if (price === undefined) missing += 1;
    else total += price * qty;
  }
  return { total, missing };
}

/** The LED's current through its resistor, in milliamps. */
export function ledCurrentMa(
  batteryV: number,
  resistorOhm: number,
  forwardV = 1.5,
): number {
  return Math.max(0, ((batteryV - forwardV) / resistorOhm) * 1000);
}
