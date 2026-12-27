import {
  BufferGeometry,
  DataTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  Points,
  ShaderMaterial,
} from 'three';
import { disposeObject, sharedTable } from './dispose';

describe('disposeObject', () => {
  it('disposes nested geometries, materials and their textures', () => {
    const map = new DataTexture();
    const uniformTexture = new DataTexture();
    const meshGeometry = new BufferGeometry();
    const pointsGeometry = new BufferGeometry();
    const basic = new MeshBasicMaterial({ map });
    const shader = new ShaderMaterial({
      uniforms: { uTexture: { value: uniformTexture } },
    });
    const root = new Group();
    const child = new Group();
    root.add(child);
    child.add(new Mesh(meshGeometry, [basic, shader]));
    root.add(new Points(pointsGeometry, shader));

    const disposed = [
      map,
      uniformTexture,
      meshGeometry,
      pointsGeometry,
      basic,
      shader,
    ].map((resource) => {
      const listener = vi.fn();
      resource.addEventListener('dispose', listener);
      return listener;
    });

    disposeObject(root);

    for (const listener of disposed) {
      expect(listener).toHaveBeenCalled();
    }
  });
});

describe('sharedTable', () => {
  const lit = new MeshBasicMaterial();
  const plain = new MeshBasicMaterial();
  const table = new DataTexture();
  // What the renderer remembers of each material once it has drawn it.
  const seen = new Map<unknown, object>([
    [lit, { uniforms: { dfgLUT: { value: table } } }],
  ]);
  const renderer = {
    properties: { get: (key: unknown) => seen.get(key) ?? {} },
  } as unknown as Parameters<typeof sharedTable>[0];

  it('finds the lighting table among the materials that were drawn', () => {
    const root = new Group();
    root.add(new Mesh(new BufferGeometry(), [plain, lit]));
    root.add(new Mesh(new BufferGeometry(), plain));
    expect(sharedTable(renderer, root)).toBe(table);
  });

  it('finds none where no material uses it', () => {
    const root = new Group();
    root.add(new Mesh(new BufferGeometry(), plain));
    expect(sharedTable(renderer, root)).toBeNull();
  });
});
