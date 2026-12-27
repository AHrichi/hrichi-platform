// The build treats `three` as shared (ADR-0014), so its add-ons are bundled
// with the scene by path; their own `import 'three'` is the shared copy.
/* eslint-disable @nx/enforce-module-boundaries -- the path import into node_modules is the point (see above) */
import type { OrbitControls as OrbitControlsType } from 'three/addons/controls/OrbitControls.js';
import type { STLExporter as STLExporterType } from 'three/addons/exporters/STLExporter.js';
import type { GLTFLoader as GLTFLoaderType } from 'three/addons/loaders/GLTFLoader.js';
// @ts-expect-error three ships no type declarations for these paths.
import { OrbitControls as Controls } from '../../../../../../../../node_modules/three/examples/jsm/controls/OrbitControls.js';
// @ts-expect-error as above
import { STLExporter as Exporter } from '../../../../../../../../node_modules/three/examples/jsm/exporters/STLExporter.js';
// @ts-expect-error as above
import { GLTFLoader as Loader } from '../../../../../../../../node_modules/three/examples/jsm/loaders/GLTFLoader.js';

export const OrbitControls = Controls as typeof OrbitControlsType;
export const STLExporter = Exporter as typeof STLExporterType;
export const GLTFLoader = Loader as typeof GLTFLoaderType;
