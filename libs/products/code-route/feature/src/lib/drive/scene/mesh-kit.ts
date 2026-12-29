import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  type ColorRepresentation,
  CylinderGeometry,
  Euler,
  type Material,
  Matrix4,
  Mesh,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';

/**
 * The road's plane has x to the east and y to the north; the scene's has y
 * upwards. A heading turns the same way in both.
 */
export const inScene = (x: number, y: number, up = 0): Vector3 =>
  new Vector3(x, up, -y);

interface Placed {
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
  readonly turnX?: number;
  readonly turnY?: number;
  readonly turnZ?: number;
}

/**
 * Many simple shapes in one mesh, each in its own colour: a street of
 * houses is then a single draw.
 */
export class Merged {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  private readonly index: number[] = [];

  get empty(): boolean {
    return this.index.length === 0;
  }

  add(
    geometry: BufferGeometry,
    colour: ColorRepresentation,
    at: Placed = {},
  ): this {
    const matrix = new Matrix4().compose(
      new Vector3(at.x ?? 0, at.y ?? 0, at.z ?? 0),
      new Quaternion().setFromEuler(
        new Euler(at.turnX ?? 0, at.turnY ?? 0, at.turnZ ?? 0, 'YXZ'),
      ),
      new Vector3(1, 1, 1),
    );
    geometry.applyMatrix4(matrix);
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const first = this.positions.length / 3;
    const { r, g, b } = new Color(colour);
    for (let i = 0; i < position.count; i++) {
      this.positions.push(position.getX(i), position.getY(i), position.getZ(i));
      this.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.colours.push(r, g, b);
    }
    const index = geometry.getIndex();
    for (let i = 0; i < (index?.count ?? position.count); i++) {
      this.index.push(first + (index ? index.getX(i) : i));
    }
    geometry.dispose();
    return this;
  }

  /** `length` along x, `height` up, `width` along z, by its middle. */
  box(
    length: number,
    height: number,
    width: number,
    colour: ColorRepresentation,
    at: Placed = {},
  ): this {
    return this.add(new BoxGeometry(length, height, width), colour, at);
  }

  cylinder(
    radius: number,
    height: number,
    colour: ColorRepresentation,
    at: Placed = {},
    sides = 14,
    top = radius,
  ): this {
    return this.add(
      new CylinderGeometry(top, radius, height, sides),
      colour,
      at,
    );
  }

  ball(radius: number, colour: ColorRepresentation, at: Placed = {}): this {
    return this.add(new SphereGeometry(radius, 14, 10), colour, at);
  }

  /**
   * A prism: a side view, drawn as x and height, as wide as `width`. The
   * outline goes round against the clock, nose to the right.
   */
  profile(
    outline: readonly (readonly [x: number, up: number])[],
    width: number,
    colour: ColorRepresentation,
    /** How much narrower each side is at the outline's highest point. */
    lean = 0,
  ): this {
    const top = Math.max(...outline.map(([, up]) => up));
    const low = Math.min(...outline.map(([, up]) => up));
    const half = (up: number): number =>
      width / 2 - (lean * (up - low)) / Math.max(0.01, top - low);
    const points: number[] = [];
    const quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3): void => {
      for (const p of [a, b, c, a, c, d]) points.push(p.x, p.y, p.z);
    };
    const side = (i: number, sign: number): Vector3 => {
      const [x, up] = outline[i % outline.length];
      return new Vector3(x, up, sign * half(up));
    };
    for (let i = 0; i < outline.length; i++) {
      quad(side(i, 1), side(i, -1), side(i + 1, -1), side(i + 1, 1));
    }
    // The outlines are convex enough for a fan from their first corner.
    for (let i = 1; i < outline.length - 1; i++) {
      for (const p of [side(0, 1), side(i, 1), side(i + 1, 1)]) {
        points.push(p.x, p.y, p.z);
      }
      for (const p of [side(0, -1), side(i + 1, -1), side(i, -1)]) {
        points.push(p.x, p.y, p.z);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(points), 3),
    );
    geometry.computeVertexNormals();
    return this.add(geometry, colour);
  }

  /** A flat patch, its corners in order. */
  patch(corners: readonly Vector3[], colour: ColorRepresentation): this {
    const [a, b, c, d] = corners;
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      'position',
      new BufferAttribute(
        new Float32Array([a, b, c, a, c, d].flatMap((p) => [p.x, p.y, p.z])),
        3,
      ),
    );
    geometry.computeVertexNormals();
    return this.add(geometry, colour);
  }

  mesh(material: Material, shadow = true): Mesh {
    const geometry = new BufferGeometry();
    const set = (name: string, values: number[]): void => {
      geometry.setAttribute(
        name,
        new BufferAttribute(new Float32Array(values), 3),
      );
    };
    set('position', this.positions);
    set('normal', this.normals);
    set('color', this.colours);
    geometry.setIndex(this.index);
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    return mesh;
  }
}
