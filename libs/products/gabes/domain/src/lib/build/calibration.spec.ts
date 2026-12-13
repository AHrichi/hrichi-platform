import { describe, expect, it } from 'vitest';
import {
  compassCorrection,
  correctedHeading,
  gpsLineErrorDeg,
  headingMean,
  shadowBearing,
  sunPosition,
  turnDeg,
} from './calibration';

describe('compass calibration', () => {
  it('averages headings across north', () => {
    const r = headingMean([358, 0, 2, 359, 1]);
    expect(Math.abs(turnDeg(0, r?.meanDeg ?? 99))).toBeLessThan(1e-9);
    expect(r?.spreadDeg).toBeCloseTo(2, 9);
  });

  it('corrects a reading by what the reference showed', () => {
    // The shadow points to 95° and the phone read 352°: +103°.
    expect(compassCorrection(95, 352)).toBeCloseTo(103, 9);
    expect(compassCorrection(10, 14)).toBeCloseTo(-4, 9);
    expect(correctedHeading(358, 4)).toBeCloseTo(2, 9);
  });

  it('places the sun due south and high at solar noon in Gabes', () => {
    // 21 June 2026, Gabes (33.88 N, 10.10 E): solar noon ≈ 11:21 UTC.
    const noon = sunPosition(new Date('2026-06-21T11:21:00Z'), 33.88, 10.1);
    expect(noon.azimuthDeg).toBeGreaterThan(176);
    expect(noon.azimuthDeg).toBeLessThan(184);
    // 90 − 33.88 + 23.44
    expect(noon.altitudeDeg).toBeCloseTo(79.56, 0);
  });

  it('places the morning sun in the east, its shadow in the west', () => {
    const morning = sunPosition(new Date('2026-03-20T07:00:00Z'), 33.88, 10.1);
    expect(morning.azimuthDeg).toBeGreaterThan(95);
    expect(morning.azimuthDeg).toBeLessThan(120);
    expect(morning.altitudeDeg).toBeGreaterThan(10);
    expect(shadowBearing(morning.azimuthDeg)).toBeGreaterThan(275);
  });

  it('says how far a line between two GPS positions can be off', () => {
    // 5 m each over 115 m: about 5°.
    expect(gpsLineErrorDeg(115, 5, 5)).toBeCloseTo(4.97, 1);
    expect(gpsLineErrorDeg(0, 5, 5)).toBe(180);
  });
});
