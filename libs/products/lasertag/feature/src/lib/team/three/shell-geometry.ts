import {
  type BufferGeometry,
  ExtrudeGeometry,
  Group,
  type Material,
  Mesh,
  type Object3D,
  Path,
  Shape,
  Vector2,
} from 'three';
import {
  printShapes,
  type Pt,
  type ShellPartId,
  type ShellSizes,
  type Solid,
} from '@ah/products/lasertag/domain/gear';
import { GLTFLoader, STLExporter } from './addons';

const points = (path: readonly Pt[]) => path.map(([x, y]) => new Vector2(x, y));

function geometry(solid: Solid): BufferGeometry {
  const shape = new Shape(points(solid.outline));
  shape.holes = solid.holes.map((hole) => new Path(points(hole)));
  const built = new ExtrudeGeometry(shape, {
    depth: solid.z1 - solid.z0,
    bevelEnabled: false,
  });
  return built.translate(0, 0, solid.z0);
}

/** A part as it lies on the printer's bed, in millimetres. */
export function partMesh(
  sizes: ShellSizes,
  part: ShellPartId,
  material?: Material,
): Group {
  const group = new Group();
  group.name = part;
  for (const solid of printShapes(sizes, part)) {
    group.add(new Mesh(geometry(solid), material));
  }
  return group;
}

/**
 * A part for the printer. Its shapes overlap; slicers join them. The
 * Blender script makes one body of them, for whoever wants to change it.
 */
export function partStl(sizes: ShellSizes, part: ShellPartId): Blob {
  const mesh = partMesh(sizes, part);
  mesh.updateMatrixWorld(true);
  const data = new STLExporter().parse(mesh, { binary: true });
  mesh.traverse((o) => (o as Mesh).geometry?.dispose());
  return new Blob([data as unknown as BlobPart], { type: 'model/stl' });
}

/** A .glb file someone chose; rejects when it isn't one. */
export function openGlb(file: ArrayBuffer): Promise<Object3D> {
  return new Promise((resolve, reject) => {
    new GLTFLoader().parse(file, '', (gltf) => resolve(gltf.scene), reject);
  });
}
