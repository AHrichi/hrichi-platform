import type { DriveFrame, Vehicle } from '@ah/products/code-route/domain';

/**
 * The engine, heard: its note rises with the revs, so a driver can learn to
 * change gear by ear. Made on the spot; there is no recording to load.
 */
export class EngineSound {
  private context: AudioContext | null = null;
  private engine: OscillatorNode | null = null;
  private under: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private volume: GainNode | null = null;
  private starter: GainNode | null = null;

  /** Browsers allow sound only after a press: call it from one. */
  start(vehicle: Vehicle): void {
    if (this.context || typeof AudioContext === 'undefined') return;
    const context = new AudioContext();
    const electric = vehicle.fuel === 'electric';
    const filter = new BiquadFilterNode(context, { type: 'lowpass', Q: 1 });
    const volume = new GainNode(context, { gain: 0 });
    this.engine = new OscillatorNode(context, {
      type: electric ? 'sine' : 'sawtooth',
    });
    this.under = new OscillatorNode(context, {
      type: electric ? 'sine' : 'square',
    });
    this.engine.connect(filter);
    this.under.connect(new GainNode(context, { gain: 0.4 })).connect(filter);
    filter.connect(volume).connect(context.destination);
    // The starter motor: a whine cut into turns.
    const whine = new OscillatorNode(context, {
      type: 'sawtooth',
      frequency: 95,
    });
    const turns = new OscillatorNode(context, { type: 'sine', frequency: 7 });
    const starter = new GainNode(context, { gain: 0 });
    const cut = new GainNode(context, { gain: 0.5 });
    turns.connect(new GainNode(context, { gain: 0.5 })).connect(cut.gain);
    whine
      .connect(new BiquadFilterNode(context, { frequency: 700 }))
      .connect(cut)
      .connect(starter)
      .connect(context.destination);
    for (const node of [this.engine, this.under, whine, turns]) node.start();
    Object.assign(this, { context, filter, volume, starter });
  }

  update({ car, controls }: DriveFrame, vehicle: Vehicle): void {
    const { context, engine, under, filter, volume, starter } = this;
    if (!context || !engine || !under || !filter || !volume || !starter) return;
    const at = context.currentTime + 0.04;
    const electric = vehicle.fuel === 'electric';
    // Two bangs a turn in four cylinders.
    const note = electric ? 60 + car.rpm / 14 : Math.max(18, car.rpm / 30);
    engine.frequency.linearRampToValueAtTime(note, at);
    under.frequency.linearRampToValueAtTime(note / 2, at);
    filter.frequency.linearRampToValueAtTime(
      240 + controls.gas * 900 + car.rpm * 0.14,
      at,
    );
    const loud = car.running
      ? electric
        ? Math.min(0.03, Math.abs(car.speed) * 0.003)
        : 0.05 + controls.gas * 0.07
      : 0;
    volume.gain.linearRampToValueAtTime(loud, at);
    starter.gain.linearRampToValueAtTime(car.cranking > 0 ? 0.09 : 0, at);
  }

  quiet(): void {
    const { context, volume, starter } = this;
    if (!context) return;
    volume?.gain.linearRampToValueAtTime(0, context.currentTime + 0.08);
    starter?.gain.linearRampToValueAtTime(0, context.currentTime + 0.08);
  }

  stop(): void {
    void this.context?.close();
    this.context = null;
  }
}
