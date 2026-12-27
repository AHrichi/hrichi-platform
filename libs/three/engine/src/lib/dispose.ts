import type { Material, Object3D, Texture, WebGLRenderer } from 'three';

interface Disposable {
  dispose(): void;
}

function isTexture(value: unknown): value is Texture {
  return (value as Texture | null)?.isTexture === true;
}

/** Disposes a material and every texture it references, uniforms included. */
export function disposeMaterial(material: Material): void {
  for (const value of Object.values(material)) {
    if (isTexture(value)) {
      value.dispose();
    }
  }
  const uniforms = (
    material as { uniforms?: Record<string, { value: unknown }> }
  ).uniforms;
  for (const uniform of Object.values(uniforms ?? {})) {
    if (isTexture(uniform.value)) {
      uniform.value.dispose();
    }
  }
  material.dispose();
}

/**
 * Frees the GPU memory held by everything under `root`: geometries,
 * materials and their textures. Three.js never does this on its own, so a
 * route change without it leaks GPU memory.
 */
export function disposeObject(root: Object3D): void {
  root.traverse((object) => {
    const { geometry, material } = object as Object3D & {
      geometry?: Disposable;
      material?: Material | Material[];
    };
    geometry?.dispose();
    for (const each of [material ?? []].flat()) {
      disposeMaterial(each);
    }
  });
}

/**
 * The lighting table standard materials read, once a renderer has drawn one.
 * three shares it between all its renderers for as long as the page lives,
 * and each of them leaves a listener on it that it never takes off: through
 * it, every closed view stayed in memory, canvas and page included.
 * Disposing the table frees them; a view that is still open sends it to the
 * GPU again with its next frame.
 */
export function sharedTable(
  renderer: Pick<WebGLRenderer, 'properties'>,
  root: Object3D,
): Texture | null {
  let table: Texture | null = null;
  root.traverse((object) => {
    const { material } = object as { material?: Material | Material[] };
    for (const each of [material ?? []].flat()) {
      const { uniforms } = renderer.properties.get(each) as {
        uniforms?: { dfgLUT?: { value: unknown } };
      };
      const value = uniforms?.dfgLUT?.value;
      if (isTexture(value)) table = value;
    }
  });
  return table;
}
