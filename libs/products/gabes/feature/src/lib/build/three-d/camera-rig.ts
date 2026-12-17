import { type PerspectiveCamera, Vector3 } from 'three';

/**
 * A camera that circles a point on the ground (ADR-0037, 3D addendum):
 * turn round it, tilt, pan along the ground and zoom. Written here rather
 * than taken from three's examples so a drag on a wall moves the wall and
 * a drag on the grass turns the view, with one set of pointer handlers.
 *
 * Angles: `azimuth` 0 looks north (the camera stands to the south), more
 * turns the camera counter-clockwise round the target; `polar` 0 is
 * straight down, π/2 level with the ground.
 */
export interface CameraPose {
  /** The ground point looked at, in scene axes (x east, z south). */
  readonly target: { x: number; z: number };
  readonly distance: number;
  readonly azimuth: number;
  readonly polar: number;
}

export const MIN_POLAR = 0.02;
export const MAX_POLAR = 1.45;

export class CameraRig {
  private pose: CameraPose;
  private minDistance = 2;
  private maxDistance = 600;

  constructor(
    private readonly camera: PerspectiveCamera,
    pose: CameraPose,
    private readonly changed: () => void,
  ) {
    this.pose = pose;
    this.apply();
  }

  get current(): CameraPose {
    return this.pose;
  }

  setLimits(minDistance: number, maxDistance: number): void {
    this.minDistance = minDistance;
    this.maxDistance = maxDistance;
    this.set(this.pose);
  }

  set(pose: CameraPose): void {
    this.pose = {
      target: { ...pose.target },
      distance: clamp(pose.distance, this.minDistance, this.maxDistance),
      azimuth: pose.azimuth,
      polar: clamp(pose.polar, MIN_POLAR, MAX_POLAR),
    };
    this.apply();
  }

  /** Turns round the target and tilts, radians. */
  orbit(dAzimuth: number, dPolar: number): void {
    this.set({
      ...this.pose,
      azimuth: this.pose.azimuth + dAzimuth,
      polar: this.pose.polar + dPolar,
    });
  }

  /** Slides the target along the ground by screen pixels. */
  pan(dxPx: number, dyPx: number, heightPx: number): void {
    const p = this.pose;
    // Metres per pixel at the target.
    const fov = (this.camera.fov * Math.PI) / 180;
    const mpp = (2 * p.distance * Math.tan(fov / 2)) / Math.max(1, heightPx);
    // The screen's right and "up" (away from the camera), on the ground.
    const right = { x: Math.cos(p.azimuth), z: -Math.sin(p.azimuth) };
    const away = { x: -Math.sin(p.azimuth), z: -Math.cos(p.azimuth) };
    // Looking straight down, screen up is away; level, it's foreshortened.
    const tilt = 1 / Math.max(0.35, Math.cos(p.polar));
    this.set({
      ...p,
      target: {
        x: p.target.x - right.x * dxPx * mpp + away.x * dyPx * mpp * tilt,
        z: p.target.z - right.z * dxPx * mpp + away.z * dyPx * mpp * tilt,
      },
    });
  }

  /** Brings the camera nearer (factor < 1) or farther. */
  zoom(factor: number): void {
    this.set({ ...this.pose, distance: this.pose.distance * factor });
  }

  /** Where the camera is, for a pose (scene axes). */
  static position(pose: CameraPose): Vector3 {
    const s = Math.sin(pose.polar) * pose.distance;
    return new Vector3(
      pose.target.x + s * Math.sin(pose.azimuth),
      Math.cos(pose.polar) * pose.distance,
      pose.target.z + s * Math.cos(pose.azimuth),
    );
  }

  private apply(): void {
    const at = CameraRig.position(this.pose);
    this.camera.position.copy(at);
    // Straight down, "up" on screen is north turned by the azimuth.
    this.camera.up.set(
      -Math.sin(this.pose.azimuth),
      0,
      -Math.cos(this.pose.azimuth),
    );
    if (this.pose.polar > MIN_POLAR * 4) this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.pose.target.x, 0, this.pose.target.z);
    this.camera.updateMatrixWorld();
    this.changed();
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
