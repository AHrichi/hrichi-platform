import {
  AmbientLight,
  Box3,
  Box3Helper,
  Color,
  DirectionalLight,
  Fog,
  GridHelper,
  Group,
  HemisphereLight,
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Plane,
  PlaneGeometry,
  Raycaster,
  Vector2,
  Vector3,
} from 'three';
import { createStage, type Stage } from '@ah/three/engine';
import type { QualityTier } from '@ah/three/engine/quality';
import {
  type FieldPiece,
  houseRoof,
  type PaintballField,
  type ParkItem,
  type ParkModel,
  wallsBox,
} from '@ah/products/gabes/domain/scene';
import type { PlanPoint } from '@ah/products/gabes/domain';
import { CameraRig, type CameraPose } from './camera-rig';
import {
  climbWallShape,
  disposeItem,
  fenceShape,
  fieldGround,
  fieldShape,
  houseRoofShape,
  lineShape,
  MeshKit,
  palmShape,
  pieceShape,
  placePiece,
  spotShape,
} from './park-meshes';

/** What the scene shows: the whole park, or one paintball field. */
export type SceneContent =
  | { readonly mode: 'park'; readonly park: ParkModel }
  | { readonly mode: 'field'; readonly field: PaintballField };

/** Where a drag is going, after the page's snapping. */
export interface DragPreview {
  /** Everything that moves with the dragged thing (it included). */
  readonly ids: readonly string[];
  /** Where the dragged thing's anchor ends up. */
  readonly at: PlanPoint;
  /** It joined something on the way: shown with a marker. */
  readonly snapped: boolean;
}

export interface SceneHandlers {
  /** Something was tapped (its id), or empty ground (null). */
  pick(id: string | null, ground: PlanPoint | null): void;
  /** A drag of `id` is at `to`: what moves, and where. */
  drag(id: string, to: PlanPoint): DragPreview | null;
  /** A drag ended at `to`. */
  drop(id: string, to: PlanPoint): void;
  /** Whether `id` can be dragged. */
  movable(id: string): boolean;
}

export type ViewPreset = 'orbit' | 'top' | 'low';

export interface ParkSceneController {
  update(content: SceneContent): void;
  select(id: string | null, also?: readonly string[]): void;
  /** The ground point under a screen point (for drops from the tray). */
  groundAt(clientX: number, clientY: number): PlanPoint | null;
  /** The ground point in the middle of the view. */
  centre(): PlanPoint;
  view(preset: ViewPreset): void;
  fit(): void;
  orbit(dAzimuth: number, dPolar: number): void;
  pan(dxPx: number, dyPx: number): void;
  zoom(factor: number): void;
  dispose(): void;
}

interface Entry {
  readonly object: Object3D;
  readonly signature: string;
  /** Where its anchor is, for dragging. */
  readonly anchor: PlanPoint;
}

const TAP_PX = 6;
/**
 * How near a press must be to a piece to take it, when it misses every
 * mesh: from above a 2.4 m wall is a few pixels wide, under a finger.
 */
const NEAR_PX: Readonly<Record<string, number>> = { mouse: 10, pen: 12 };
const NEAR_TOUCH_PX = 24;

/**
 * The park's 3D view (ADR-0037, 3D addendum). The page owns the data; the
 * scene draws it, rebuilding only what changed, and reports taps and
 * drags in plan metres. A drag on something selected and movable moves
 * it and what is joined to it. A first tap selects; a drag that starts on
 * anything else, or on the ground, turns the view, so looking round never
 * moves things by accident. Two fingers or the right button pan, the
 * wheel or a pinch zooms.
 */
export function createParkScene(
  canvas: HTMLCanvasElement,
  tier: Exclude<QualityTier, 'off'>,
  initial: SceneContent,
  handlers: SceneHandlers,
): ParkSceneController {
  const stage: Stage = createStage({ canvas, tier, fov: 45 });
  const { scene, camera, renderer } = stage;
  camera.near = 0.1;
  camera.far = 3000;
  camera.updateProjectionMatrix();
  const shadows = tier === 'high';
  renderer.shadowMap.enabled = shadows;
  const kit = new MeshKit(shadows);
  stage.track(kit);

  scene.background = new Color(0xcfe3ef);
  scene.fog = new Fog(0xcfe3ef, 250, 1400);
  scene.add(new HemisphereLight(0xf4f8ff, 0x7d6a4c, 1.4));
  scene.add(new AmbientLight(0xffffff, 0.25));
  const sun = new DirectionalLight(0xfff2dc, 2.2);
  sun.castShadow = shadows;
  sun.shadow.mapSize.set(2048, 2048);
  scene.add(sun, sun.target);

  const groundMat = new MeshStandardMaterial({ color: 0x9cb86e, roughness: 1 });
  const ground = new Mesh(new PlaneGeometry(1, 1), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = shadows;
  scene.add(ground);
  let grid: GridHelper | null = null;

  const content = new Group();
  scene.add(content);
  const entries = new Map<string, Entry>();
  let current: SceneContent = initial;
  let selected: string | null = null;
  let selectedAlso: readonly string[] = [];
  let helpers: Box3Helper[] = [];
  /** Shapes left where a drag dropped them, until the page redraws them. */
  const displaced = new Set<string>();
  let settle: ReturnType<typeof setTimeout> | null = null;

  const rig = new CameraRig(
    camera,
    { target: { x: 0, z: 0 }, distance: 60, azimuth: 0.6, polar: 0.95 },
    () => stage.requestRender(),
  );

  // ------------------------------------------------------- building --

  function boundsOf(c: SceneContent) {
    if (c.mode === 'park') return c.park.bounds;
    const hw = c.field.widthM / 2 + c.field.bufferM + 6;
    const hl = c.field.lengthM / 2 + c.field.bufferM + 6;
    return { minX: -hw, minY: -hl, maxX: hw, maxY: hl };
  }

  function layGround(c: SceneContent): void {
    const b = boundsOf(c);
    const w = Math.max(40, b.maxX - b.minX) * 3;
    const l = Math.max(40, b.maxY - b.minY) * 3;
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    ground.scale.set(w, l, 1);
    ground.position.set(cx, 0, -cy);
    if (grid) {
      scene.remove(grid);
      grid.geometry.dispose();
      (grid.material as Material).dispose();
    }
    const size =
      Math.ceil(Math.max(b.maxX - b.minX, b.maxY - b.minY) / 10) * 10;
    grid = new GridHelper(
      size,
      size / (c.mode === 'field' ? 1 : 5),
      0x6f8a4a,
      0x86a05c,
    );
    grid.position.set(cx, 0.01, -cy);
    const gm = grid.material as Material;
    gm.transparent = true;
    gm.opacity = 0.35;
    scene.add(grid);
    const span = Math.max(b.maxX - b.minX, b.maxY - b.minY);
    sun.position.set(cx + span * 0.4, span * 0.8 + 20, -cy + span * 0.3);
    sun.target.position.set(cx, 0, -cy);
    const cam = sun.shadow.camera;
    cam.left = -span;
    cam.right = span;
    cam.top = span;
    cam.bottom = -span;
    cam.near = 1;
    cam.far = span * 3 + 60;
    cam.updateProjectionMatrix();
    rig.setLimits(2, Math.max(120, span * 3));
  }

  function itemsOf(
    c: SceneContent,
  ): { id: string; sig: string; make: () => Object3D; anchor: PlanPoint }[] {
    if (c.mode === 'field') {
      const f = c.field;
      const groundSig = JSON.stringify([
        f.use,
        f.widthM,
        f.lengthM,
        f.bufferM,
        f.netHeightM,
        f.use === 'house' ? wallsBox(f) : null,
      ]);
      const roof = houseRoof(f);
      return [
        {
          id: '__ground',
          sig: groundSig,
          make: () => fieldGround(kit, f),
          anchor: { x: 0, y: 0 },
        },
        // A house's roof, seen through so its walls can still be picked.
        ...(roof
          ? [
              {
                id: '__roof',
                sig: JSON.stringify(roof),
                make: () => houseRoofShape(kit, f, true) ?? new Group(),
                anchor: { x: 0, y: 0 },
              },
            ]
          : []),
        ...f.pieces.map((p: FieldPiece) => ({
          id: p.id,
          sig: JSON.stringify(p),
          make: () => placePiece(pieceShape(kit, p, f.use === 'house'), p),
          anchor: { x: p.x, y: p.y },
        })),
      ];
    }
    const trunks = new Map(
      c.park.items.flatMap((i) =>
        i.type === 'palm' ? [[i.id, i.trunkM] as const] : [],
      ),
    );
    return c.park.items.map((item: ParkItem) => ({
      id: item.id,
      sig: JSON.stringify(item),
      make: () => withLabel(shapeOf(item, trunks), item),
      anchor: anchorOf(item),
    }));
  }

  function shapeOf(
    item: ParkItem,
    trunks: ReadonlyMap<string, number>,
  ): Object3D {
    switch (item.type) {
      case 'palm':
        return placeAt(palmShape(kit, item), item.at);
      case 'spot':
        return placeAt(
          spotShape(kit, item, nearestTrunk(item, trunks)),
          item.at,
        );
      case 'line':
        return lineShape(kit, item);
      case 'fence':
        return fenceShape(kit, item);
      case 'wall':
        return placeAt(climbWallShape(kit, item), item.at);
      case 'field':
        return fieldShape(kit, item);
    }
  }

  function nearestTrunk(
    item: ParkItem,
    trunks: ReadonlyMap<string, number>,
  ): number {
    // A trunk guard is built round its palm's trunk; any palm will do for
    // its size when the exact one isn't known.
    return item.type === 'spot' && trunks.size ? [...trunks.values()][0] : 0.4;
  }

  function withLabel(o: Object3D, item: ParkItem): Object3D {
    if (item.type === 'field') return o;
    const label = kit.label(item.code);
    const top = new Box3().setFromObject(o);
    const centre = top.getCenter(new Vector3());
    label.position.set(centre.x, Math.max(top.max.y, 1) + 0.9, centre.z);
    const g = new Group();
    g.add(o, label);
    return g;
  }

  function sync(c: SceneContent): void {
    const seen = new Set<string>();
    for (const it of itemsOf(c)) {
      seen.add(it.id);
      const old = entries.get(it.id);
      if (old && old.signature === it.sig) {
        if (displaced.has(it.id)) restore(old.object);
        displaced.delete(it.id);
        continue;
      }
      displaced.delete(it.id);
      if (old) {
        content.remove(old.object);
        disposeItem(old.object);
      }
      const object = it.make();
      object.traverse((o) => (o.userData['pickId'] = it.id));
      content.add(object);
      entries.set(it.id, { object, signature: it.sig, anchor: it.anchor });
    }
    for (const [id, e] of entries) {
      if (seen.has(id)) continue;
      content.remove(e.object);
      disposeItem(e.object);
      entries.delete(id);
    }
    drawSelection();
    stage.requestRender();
  }

  function drawSelection(): void {
    for (const h of helpers) {
      scene.remove(h);
      h.geometry.dispose();
      (h.material as Material).dispose();
    }
    helpers = [];
    const ids = [selected, ...selectedAlso].filter((x): x is string => !!x);
    for (const id of ids) {
      const e = entries.get(id);
      if (!e) continue;
      const box = new Box3().setFromObject(e.object);
      const helper = new Box3Helper(box, id === selected ? 0xffb000 : 0xff5a36);
      scene.add(helper);
      helpers.push(helper);
    }
  }

  // ------------------------------------------------------- pointers --

  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const floor = new Plane(new Vector3(0, 1, 0), 0);

  function ray(clientX: number, clientY: number): boolean {
    const r = canvas.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    ndc.set(
      ((clientX - r.left) / r.width) * 2 - 1,
      -((clientY - r.top) / r.height) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, camera);
    return true;
  }

  function groundAt(clientX: number, clientY: number): PlanPoint | null {
    if (!ray(clientX, clientY)) return null;
    const hit = raycaster.ray.intersectPlane(floor, new Vector3());
    return hit ? { x: hit.x, y: -hit.z } : null;
  }

  function pickAt(
    clientX: number,
    clientY: number,
    pointerType: string | null = 'mouse',
  ): string | null {
    if (!ray(clientX, clientY)) return null;
    const hits = raycaster.intersectObjects(content.children, true);
    for (const h of hits) {
      const id = h.object.userData['pickId'] as string | undefined;
      if (id && !id.startsWith('__')) return id;
    }
    if (pointerType === null) return null;
    return nearOnScreen(
      clientX,
      clientY,
      NEAR_PX[pointerType] ?? NEAR_TOUCH_PX,
    );
  }

  const box = new Box3();
  const corner = new Vector3();

  /** The piece whose outline on screen is nearest, within `tolerance`. */
  function nearOnScreen(
    clientX: number,
    clientY: number,
    tolerance: number,
  ): string | null {
    const r = canvas.getBoundingClientRect();
    let best: string | null = null;
    let bestD = tolerance;
    let bestArea = Infinity;
    for (const [id, e] of entries) {
      if (id.startsWith('__')) continue;
      box.setFromObject(e.object);
      if (box.isEmpty()) continue;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      let seen = false;
      for (let i = 0; i < 8; i++) {
        corner
          .set(
            i & 1 ? box.max.x : box.min.x,
            i & 2 ? box.max.y : box.min.y,
            i & 4 ? box.max.z : box.min.z,
          )
          .project(camera);
        if (corner.z > 1) continue; // behind the camera
        seen = true;
        const sx = r.left + ((corner.x + 1) / 2) * r.width;
        const sy = r.top + ((1 - corner.y) / 2) * r.height;
        minX = Math.min(minX, sx);
        maxX = Math.max(maxX, sx);
        minY = Math.min(minY, sy);
        maxY = Math.max(maxY, sy);
      }
      if (!seen) continue;
      const d = Math.hypot(
        Math.max(minX - clientX, 0, clientX - maxX),
        Math.max(minY - clientY, 0, clientY - maxY),
      );
      const area = (maxX - minX) * (maxY - minY);
      // Nearest first; of those it's inside, the smallest.
      if (d < bestD || (d === bestD && area < bestArea)) {
        best = id;
        bestD = d;
        bestArea = area;
      }
    }
    return best;
  }

  type Gesture =
    | { type: 'none' }
    | { type: 'orbit' | 'pan'; x: number; y: number; moved: boolean }
    | {
        type: 'drag';
        id: string;
        offset: PlanPoint;
        x: number;
        y: number;
        moved: boolean;
        preview: DragPreview | null;
        to: PlanPoint | null;
      }
    | { type: 'pinch'; dist: number; mid: { x: number; y: number } };

  const pointers = new Map<number, { x: number; y: number }>();
  let gesture: Gesture = { type: 'none' };
  let downAt = { x: 0, y: 0 };
  let downPick: string | null = null;

  /** Selected, and allowed to move: a drag on it moves it. */
  function armed(id: string): boolean {
    return (
      (id === selected || selectedAlso.includes(id)) && handlers.movable(id)
    );
  }

  function startTwoFinger(): void {
    const [a, b] = [...pointers.values()];
    cancelDrag();
    gesture = {
      type: 'pinch',
      dist: Math.hypot(a.x - b.x, a.y - b.y),
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
  }

  function onDown(ev: PointerEvent): void {
    canvas.setPointerCapture(ev.pointerId);
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 2) return startTwoFinger();
    if (pointers.size > 2) return;
    downAt = { x: ev.clientX, y: ev.clientY };
    downPick = pickAt(ev.clientX, ev.clientY, ev.pointerType);
    const panning = ev.button === 2 || ev.shiftKey || ev.button === 1;
    // Only what is already selected moves: a drag that starts on anything
    // else looks round, so looking round never moves things by accident.
    if (!panning && downPick && armed(downPick)) {
      const g = groundAt(ev.clientX, ev.clientY);
      const anchor = entries.get(downPick)?.anchor;
      if (g && anchor) {
        gesture = {
          type: 'drag',
          id: downPick,
          offset: { x: g.x - anchor.x, y: g.y - anchor.y },
          x: ev.clientX,
          y: ev.clientY,
          moved: false,
          preview: null,
          to: null,
        };
        return;
      }
    }
    gesture = {
      type: panning ? 'pan' : 'orbit',
      x: ev.clientX,
      y: ev.clientY,
      moved: false,
    };
  }

  function onMove(ev: PointerEvent): void {
    if (!pointers.has(ev.pointerId)) {
      // Hovering: say what can be dragged (meshes only: this runs a lot).
      const id = pickAt(ev.clientX, ev.clientY, null);
      canvas.style.cursor = id && armed(id) ? 'grab' : id ? 'pointer' : '';
      return;
    }
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const g = gesture;
    if (g.type === 'pinch') {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (dist > 0 && g.dist > 0) rig.zoom(g.dist / dist);
      rig.pan(mid.x - g.mid.x, mid.y - g.mid.y, stage.height);
      gesture = { type: 'pinch', dist, mid };
      return;
    }
    if (g.type === 'none') return;
    const dx = ev.clientX - g.x;
    const dy = ev.clientY - g.y;
    const far =
      Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) > TAP_PX;
    if (!g.moved && !far) return;
    if (g.type === 'orbit') {
      rig.orbit(-dx * 0.008, -dy * 0.006);
      gesture = { ...g, x: ev.clientX, y: ev.clientY, moved: true };
    } else if (g.type === 'pan') {
      rig.pan(dx, dy, stage.height);
      gesture = { ...g, x: ev.clientX, y: ev.clientY, moved: true };
    } else if (g.type === 'drag') {
      const at = groundAt(ev.clientX, ev.clientY);
      if (!at) return;
      const to = { x: at.x - g.offset.x, y: at.y - g.offset.y };
      const preview = handlers.drag(g.id, to);
      showDrag(g.id, preview, to);
      canvas.style.cursor = 'grabbing';
      gesture = {
        ...g,
        x: ev.clientX,
        y: ev.clientY,
        moved: true,
        preview,
        to,
      };
    }
  }

  /** Moves the dragged shapes on screen only; the page saves on drop. */
  function showDrag(
    id: string,
    preview: DragPreview | null,
    to: PlanPoint,
  ): void {
    const anchor = entries.get(id)?.anchor;
    if (!anchor) return;
    const ids = preview?.ids ?? [id];
    const at = preview?.at ?? to;
    const dx = at.x - anchor.x;
    const dy = at.y - anchor.y;
    for (const each of ids) {
      const e = entries.get(each);
      if (!e) continue;
      const base = e.object.userData['base'] as Vector3 | undefined;
      if (!base) e.object.userData['base'] = e.object.position.clone();
      const from = e.object.userData['base'] as Vector3;
      // A field's pieces sit in its turned frame; so do their steps.
      e.object.position.set(from.x + dx, from.y, from.z - dy);
    }
    for (const h of helpers) h.visible = false;
    stage.requestRender();
  }

  function restore(o: Object3D): void {
    const base = o.userData['base'] as Vector3 | undefined;
    if (base) o.position.copy(base);
    delete o.userData['base'];
  }

  function cancelDrag(): void {
    if (gesture.type !== 'drag') return;
    for (const e of entries.values()) restore(e.object);
    for (const h of helpers) h.visible = true;
    stage.requestRender();
  }

  function onUp(ev: PointerEvent): void {
    if (!pointers.has(ev.pointerId)) return;
    pointers.delete(ev.pointerId);
    const g = gesture;
    if (g.type === 'pinch') {
      if (pointers.size === 0) gesture = { type: 'none' };
      return;
    }
    gesture = { type: 'none' };
    canvas.style.cursor = '';
    if (g.type === 'drag' && g.moved && g.to) {
      const to = g.preview?.at ?? g.to;
      // The page redraws from its data; leave the shapes where they are
      // until then so nothing jumps back. If it never does (the move was
      // refused), they go back after a moment.
      for (const [id, e] of entries) {
        if (e.object.userData['base']) displaced.add(id);
      }
      handlers.drop(g.id, to);
      if (settle) clearTimeout(settle);
      settle = setTimeout(() => {
        for (const id of displaced) {
          const e = entries.get(id);
          if (e) restore(e.object);
        }
        displaced.clear();
        drawSelection();
        stage.requestRender();
      }, 1500);
      return;
    }
    if (g.type !== 'none' && !g.moved) {
      handlers.pick(downPick, groundAt(ev.clientX, ev.clientY));
    }
  }

  function onCancel(ev: PointerEvent): void {
    pointers.delete(ev.pointerId);
    cancelDrag();
    gesture = { type: 'none' };
  }

  function onWheel(ev: WheelEvent): void {
    ev.preventDefault();
    rig.zoom(Math.exp(ev.deltaY * 0.0015));
  }

  const onMenu = (ev: Event) => ev.preventDefault();
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onMenu);

  // --------------------------------------------------------- views --

  function fitPose(polar: number, azimuth: number): CameraPose {
    const b = boundsOf(current);
    const span = Math.max(20, b.maxX - b.minX, b.maxY - b.minY);
    const fov = (camera.fov * Math.PI) / 180;
    return {
      target: { x: (b.minX + b.maxX) / 2, z: -(b.minY + b.maxY) / 2 },
      distance:
        (span / 2 / Math.tan(fov / 2)) *
        (current.mode === 'field' ? 0.95 : 0.8),
      azimuth,
      polar,
    };
  }

  layGround(current);
  sync(current);
  rig.set(fitPose(0.95, 0.6));
  stage.renderNow();

  return {
    update(next) {
      const regrounded =
        JSON.stringify(boundsOf(next)) !== JSON.stringify(boundsOf(current)) ||
        next.mode !== current.mode;
      current = next;
      if (regrounded) layGround(next);
      sync(next);
    },
    select(id, also = []) {
      selected = id;
      selectedAlso = also;
      drawSelection();
      stage.requestRender();
    },
    groundAt,
    centre() {
      const t = rig.current.target;
      return { x: t.x, y: -t.z };
    },
    view(preset) {
      const az = rig.current.azimuth;
      if (preset === 'top')
        rig.set({
          ...fitPose(0.02, 0),
          target: rig.current.target,
          distance: rig.current.distance * 1.1,
        });
      else if (preset === 'low')
        rig.set({ ...rig.current, polar: 1.35, azimuth: az });
      else rig.set({ ...rig.current, polar: 0.95, azimuth: az });
    },
    fit() {
      rig.set(fitPose(rig.current.polar, rig.current.azimuth));
    },
    orbit: (a, p) => rig.orbit(a, p),
    pan: (dx, dy) => rig.pan(dx, dy, stage.height),
    zoom: (f) => rig.zoom(f),
    dispose() {
      if (settle) clearTimeout(settle);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onMenu);
      for (const e of entries.values()) disposeItem(e.object);
      entries.clear();
      // The stage frees the rest: the ground, helpers, the kit's materials.
      stage.dispose();
    },
  };
}

function placeAt(o: Object3D, p: PlanPoint): Object3D {
  o.position.set(p.x, 0, -p.y);
  return o;
}

function anchorOf(item: ParkItem): PlanPoint {
  switch (item.type) {
    case 'palm':
    case 'spot':
    case 'wall':
    case 'field':
      return item.at;
    case 'fence':
      return item.points[0];
    case 'line':
      return { x: item.points[0].x, y: item.points[0].y };
  }
}
