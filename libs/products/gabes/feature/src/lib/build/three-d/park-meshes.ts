import {
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  type Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  Quaternion,
  ConeGeometry,
  RingGeometry,
  Group,
} from 'three';
import {
  type FieldItem,
  type FieldPiece,
  type FenceItem,
  houseRoof,
  isDoorway,
  isWall,
  type LineItem,
  type Opening,
  type PaintballField,
  type PalmItem,
  type SpotItem,
  type Team,
  type WallItem,
  wallsBox,
} from '@ah/products/gabes/domain/scene';
import {
  CHAIR_M,
  cinemaLayout,
  SCREEN_FOOT_M,
  SIZE_DEFAULTS,
} from '@ah/products/gabes/domain';

/**
 * The park's things as 3D shapes (ADR-0037, 3D addendum): simple, solid
 * and readable from afar, in metres, y up, x east, z south. A plan point
 * (x, y) is (x, 0, -y) here.
 */

const RAD = Math.PI / 180;

type MaterialName =
  | 'wood'
  | 'darkWood'
  | 'steel'
  | 'cable'
  | 'concrete'
  | 'plywood'
  | 'osb'
  | 'pallet'
  | 'mesh'
  | 'post'
  | 'sand'
  | 'line'
  | 'net'
  | 'trunk'
  | 'frond'
  | 'frondThin'
  | 'frondDead'
  | 'rubber'
  | 'drum'
  | 'drumAlt'
  | 'red'
  | 'blue'
  | 'yellow'
  | 'roof'
  | 'building'
  | 'door'
  | 'signedRing'
  | 'unsignedRing'
  | 'climb'
  | 'marker'
  | 'plot'
  | 'roofGhost';

const COLOURS: Readonly<Record<MaterialName, [number, number?]>> = {
  wood: [0xa77b4f],
  darkWood: [0x6e4b2e],
  steel: [0x8c949c],
  cable: [0x3b3f44],
  concrete: [0xb9b5ad],
  plywood: [0xd8b98a],
  osb: [0xc9a35e],
  pallet: [0xb08a5a],
  mesh: [0x2f5d3a, 0.45],
  post: [0x5b4330],
  sand: [0xd9c49a],
  line: [0xf5f2ea],
  net: [0x1f2a24, 0.22],
  trunk: [0x8a6a48],
  frond: [0x3f7d3a],
  frondThin: [0x8a9f55],
  frondDead: [0x8b6b3d],
  rubber: [0x262626],
  drum: [0x2f6fdb],
  drumAlt: [0xe07b2a],
  red: [0xd64541],
  blue: [0x2f6fdb],
  yellow: [0xf2c230],
  roof: [0x8f3b2b],
  building: [0xefe6d6],
  door: [0x5a3b22],
  signedRing: [0x3f9d4f],
  unsignedRing: [0xe0a23a],
  climb: [0x7a8a99],
  marker: [0x9b59b6],
  plot: [0xc9d3ad],
  // A house's roof while its walls are designed: seen through.
  roofGhost: [0x8f3b2b, 0.3],
};

/** Materials shared by every shape; freed once, with the scene. */
export class MeshKit {
  private readonly materials = new Map<string, MeshStandardMaterial>();
  private readonly labels = new Map<string, CanvasTexture>();
  private readonly ghosts = new Map<string, MeshStandardMaterial>();

  constructor(readonly shadows: boolean) {}

  m(name: MaterialName): MeshStandardMaterial {
    return this.colour(name, ...COLOURS[name]);
  }

  /** A plain material of a colour (a hold's, say), shared by colour. */
  hex(css: string): MeshStandardMaterial {
    return this.colour(`#${css}`, Number.parseInt(css.replace('#', ''), 16));
  }

  team(team: Team | null): MeshStandardMaterial {
    return this.m(team === 'b' ? 'blue' : team === 'a' ? 'red' : 'yellow');
  }

  private colour(
    key: string,
    colour: number,
    opacity?: number,
  ): MeshStandardMaterial {
    let mat = this.materials.get(key);
    if (!mat) {
      mat = new MeshStandardMaterial({
        color: colour,
        roughness: 0.85,
        metalness: key === 'steel' || key === 'cable' ? 0.5 : 0,
        transparent: opacity !== undefined,
        opacity: opacity ?? 1,
        // Flags, nets and thin boards are seen from both sides.
        side: DoubleSide,
        depthWrite: opacity === undefined,
      });
      this.materials.set(key, mat);
    }
    return mat;
  }

  /** A material seen through: what is still only planned. */
  ghost(of: Material): Material {
    if (!(of instanceof MeshStandardMaterial)) return of;
    let g = this.ghosts.get(of.uuid);
    if (!g) {
      g = of.clone();
      g.transparent = true;
      g.opacity = Math.min(of.opacity, 0.5);
      g.depthWrite = false;
      this.ghosts.set(of.uuid, g);
    }
    return g;
  }

  /** A mesh that casts and takes shadows when the device can afford them. */
  mesh(
    geometry: ConstructorParameters<typeof Mesh>[0],
    material: Material,
  ): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = this.shadows && !material.transparent;
    mesh.receiveShadow = this.shadows;
    return mesh;
  }

  box(w: number, h: number, d: number, mat: MaterialName | Material): Mesh {
    return this.mesh(
      new BoxGeometry(w, h, d),
      typeof mat === 'string' ? this.m(mat) : mat,
    );
  }

  /** A code over something, always facing the camera. */
  label(text: string): Sprite {
    let tex = this.labels.get(text);
    if (!tex) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 96;
      const g = canvas.getContext('2d');
      if (g) {
        g.fillStyle = 'rgba(20, 24, 28, 0.78)';
        roundRect(g, 4, 14, 248, 68, 18);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = '600 44px system-ui, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(text, 128, 50, 232);
      }
      tex = new CanvasTexture(canvas);
      this.labels.set(text, tex);
    }
    const sprite = new Sprite(
      new SpriteMaterial({ map: tex, depthTest: false, transparent: true }),
    );
    sprite.scale.set(2.4, 0.9, 1);
    sprite.renderOrder = 10;
    sprite.userData['ownMaterial'] = true;
    return sprite;
  }

  dispose(): void {
    this.materials.forEach((m) => m.dispose());
    this.labels.forEach((t) => t.dispose());
    this.ghosts.forEach((m) => m.dispose());
    this.ghosts.clear();
    this.materials.clear();
    this.labels.clear();
  }
}

function roundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/**
 * Frees what an item's shapes hold: their geometries, and the materials
 * made for them alone (labels). Shared materials stay with the kit.
 */
export function disposeItem(root: Object3D): void {
  root.traverse((o) => {
    const m = o as Mesh;
    m.geometry?.dispose();
    if (o.userData['ownMaterial']) {
      for (const mat of [m.material].flat()) (mat as Material)?.dispose();
    }
  });
}

const at = (o: Object3D, x: number, y: number, z: number) => {
  o.position.set(x, y, z);
  return o;
};

// ------------------------------------------------------------- palms --

/** Draws something see-through, as still only planned. */
export function ghostly(kit: MeshKit, o: Object3D): Object3D {
  o.traverse((c) => {
    const m = c as Mesh;
    if (!m.isMesh || c.userData['ownMaterial']) return;
    m.material = Array.isArray(m.material)
      ? m.material.map((x) => kit.ghost(x))
      : kit.ghost(m.material);
    m.castShadow = false;
  });
  return o;
}

/**
 * A palm as recorded: its height, its trunk's girth at the foot and at the
 * fixing, its lean towards the direction measured, and its crown (thin
 * fronds for a thin crown, brown for a dead one).
 */
export function palmShape(kit: MeshKit, p: PalmItem): Object3D {
  const g = new Group();
  const tree = new Group();
  const r = p.trunkM / 2;
  const h = p.heightM;
  if (p.girthAt) {
    const rf = p.girthAt.trunkM / 2;
    const z = p.girthAt.zM;
    tree.add(
      at(
        kit.mesh(new CylinderGeometry(rf, r, z, 10), kit.m('trunk')),
        0,
        z / 2,
        0,
      ),
    );
    tree.add(
      at(
        kit.mesh(
          new CylinderGeometry(rf * 0.85, rf, h - z, 10),
          kit.m('trunk'),
        ),
        0,
        z + (h - z) / 2,
        0,
      ),
    );
  } else {
    tree.add(
      at(
        kit.mesh(new CylinderGeometry(r * 0.75, r, h, 10), kit.m('trunk')),
        0,
        h / 2,
        0,
      ),
    );
  }
  const crown =
    p.crown === 'dead'
      ? 'frondDead'
      : p.crown === 'thin'
        ? 'frondThin'
        : 'frond';
  const fronds = p.crown === 'thin' ? 5 : p.crown === 'dead' ? 6 : 9;
  const droop = p.crown === 'dead' ? 0.9 : 0.35;
  for (let i = 0; i < fronds; i++) {
    const frond = kit.mesh(new ConeGeometry(0.35, 3.6, 4), kit.m(crown));
    const holder = new Object3D();
    holder.rotation.y = (i / fronds) * Math.PI * 2;
    frond.position.set(0, 0, 1.6);
    frond.rotation.x = Math.PI / 2 + droop + (i % 2) * 0.25;
    frond.scale.set(1, 1, 0.25);
    holder.add(frond);
    holder.position.y = h;
    tree.add(holder);
  }
  if (p.leanDeg > 0) {
    // Tilt the trunk from its foot towards the compass direction it leans.
    const t = p.leanTowardDeg * RAD;
    const axis = new Vector3(-Math.cos(t), 0, -Math.sin(t)).normalize();
    tree.quaternion.copy(
      new Quaternion().setFromAxisAngle(axis, p.leanDeg * RAD),
    );
  }
  g.add(tree);
  const ring = kit.mesh(
    new RingGeometry(r + 0.15, r + 0.4, 24),
    kit.m(p.signed ? 'signedRing' : 'unsignedRing'),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  g.add(ring);
  return g;
}

// ------------------------------------------------------------ spots --

function deckWithRail(kit: MeshKit, w: number, d: number, deck: number): Group {
  const g = new Group();
  g.add(at(kit.box(w, 0.12, d, 'wood'), 0, deck, 0));
  const hw = w / 2;
  const hd = d / 2;
  for (const [x, z] of [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ]) {
    g.add(at(kit.box(0.08, 1.1, 0.08, 'darkWood'), x, deck + 0.55, z));
  }
  for (const [x, z, rw, rd] of [
    [0, -hd, w, 0.06],
    [0, hd, w, 0.06],
    [-hw, 0, 0.06, d],
    [hw, 0, 0.06, d],
  ]) {
    g.add(at(kit.box(rw, 0.06, rd, 'darkWood'), x, deck + 1.08, z));
  }
  return g;
}

function ladder(kit: MeshKit, height: number, width = 0.5): Group {
  const g = new Group();
  const x = Math.max(0.1, width / 2 - 0.03);
  g.add(at(kit.box(0.06, height, 0.06, 'steel'), -x, height / 2, 0));
  g.add(at(kit.box(0.06, height, 0.06, 'steel'), x, height / 2, 0));
  for (let y = 0.3; y < height; y += 0.3) {
    g.add(at(kit.box(2 * x, 0.04, 0.04, 'steel'), 0, y, 0));
  }
  return g;
}

function building(
  kit: MeshKit,
  w: number,
  h: number,
  d: number,
  roofH: number,
): Group {
  const g = new Group();
  g.add(at(kit.box(w, h, d, 'building'), 0, h / 2, 0));
  const shape = new Shape();
  shape.moveTo(-d / 2 - 0.2, 0);
  shape.lineTo(d / 2 + 0.2, 0);
  shape.lineTo(0, roofH);
  shape.closePath();
  const roof = kit.mesh(
    new ExtrudeGeometry(shape, { depth: w + 0.4, bevelEnabled: false }),
    kit.m('roof'),
  );
  roof.rotation.y = Math.PI / 2;
  roof.position.set(-(w + 0.4) / 2, h, 0);
  g.add(roof);
  const doorH = Math.min(2, h - 0.25);
  g.add(
    at(
      kit.box(Math.min(0.9, w - 0.4), doorH, 0.05, 'door'),
      0,
      doorH / 2,
      d / 2 + 0.02,
    ),
  );
  return g;
}

export function spotShape(kit: MeshKit, s: SpotItem): Object3D {
  const g = new Group();
  switch (s.kind) {
    case 'tower': {
      const z = s.size ?? TOWER;
      const deck = s.deckM ?? z.heightM;
      const px = z.widthM / 2 - 0.1;
      const pz = z.depthM / 2 - 0.1;
      for (const [x, y] of [
        [-px, -pz],
        [px, -pz],
        [px, pz],
        [-px, pz],
      ]) {
        g.add(at(kit.box(0.16, deck, 0.16, 'darkWood'), x, deck / 2, y));
      }
      // Cross braces on two sides.
      for (const side of [-pz, pz]) {
        const brace = kit.box(0.08, Math.hypot(2 * px, deck), 0.08, 'wood');
        brace.position.set(0, deck / 2, side);
        brace.rotation.z = Math.atan2(2 * px, deck);
        g.add(brace);
      }
      g.add(deckWithRail(kit, z.widthM, z.depthM, deck));
      // Its ladder is its front.
      const l = ladder(kit, deck);
      l.position.set(0, 0, z.depthM / 2 + 0.15);
      l.rotation.x = -0.08;
      g.add(l);
      break;
    }
    case 'platform': {
      const deck = s.deckM ?? 4;
      const z = s.size ?? PLATFORM;
      const rx = z.widthM / 2;
      const rz = z.depthM / 2;
      const ring = kit.mesh(new CylinderGeometry(1, 1, 0.12, 8), kit.m('wood'));
      ring.scale.set(rx, 1, rz);
      g.add(at(ring, 0, deck, 0));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.add(
          at(
            kit.box(0.06, 1.1, 0.06, 'darkWood'),
            Math.cos(a) * (rx - 0.05),
            deck + 0.55,
            Math.sin(a) * (rz - 0.05),
          ),
        );
      }
      if (!s.roundPalm) {
        const px = Math.max(0.2, rx - 0.5);
        const pz = Math.max(0.2, rz - 0.5);
        for (const [x, y] of [
          [-px, -pz],
          [px, -pz],
          [px, pz],
          [-px, pz],
        ]) {
          g.add(at(kit.box(0.14, deck, 0.14, 'darkWood'), x, deck / 2, y));
        }
      }
      break;
    }
    case 'ladder': {
      const z = s.size ?? LADDER;
      const l = ladder(kit, z.heightM, z.widthM);
      l.rotation.x = -0.25;
      g.add(l);
      break;
    }
    case 'stairs': {
      // Their foot is their front (+z); they climb towards the back.
      const z = s.size ?? STAIRS;
      const n = Math.max(3, Math.round(z.heightM / 0.25));
      const rise = z.heightM / n;
      const run = z.depthM / n;
      for (let i = 0; i < n; i++) {
        g.add(
          at(
            kit.box(z.widthM, 0.06, run + 0.04, 'wood'),
            0,
            (i + 1) * rise,
            z.depthM / 2 - (i + 0.5) * run,
          ),
        );
      }
      const len = Math.hypot(z.depthM, z.heightM);
      for (const x of [-z.widthM / 2, z.widthM / 2]) {
        const side = kit.box(0.06, 0.25, len, 'darkWood');
        side.position.set(x, z.heightM / 2, 0);
        side.rotation.x = Math.atan2(z.heightM, z.depthM);
        g.add(side);
        const rail = kit.box(0.05, 0.05, len, 'darkWood');
        rail.position.set(x, z.heightM / 2 + 1, 0);
        rail.rotation.x = Math.atan2(z.heightM, z.depthM);
        g.add(rail);
      }
      break;
    }
    case 'pole': {
      const h = (s.size ?? POLE).heightM;
      g.add(
        at(
          kit.mesh(new CylinderGeometry(0.15, 0.2, h, 10), kit.m('trunk')),
          0,
          h / 2,
          0,
        ),
      );
      g.add(
        at(
          kit.mesh(new CylinderGeometry(0.35, 0.35, 0.08, 12), kit.m('wood')),
          0,
          h,
          0,
        ),
      );
      break;
    }
    case 'ground-anchor': {
      g.add(at(kit.box(0.6, 0.3, 0.6, 'concrete'), 0, 0.15, 0));
      const eye = kit.mesh(
        new TorusGeometry(0.12, 0.03, 8, 16),
        kit.m('steel'),
      );
      g.add(at(eye, 0, 0.42, 0));
      break;
    }
    case 'trunk-guard': {
      const r = (s.palmTrunkM ?? 0.4) / 2 + 0.12;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const slat = kit.box(0.08, 1.6, 0.03, 'wood');
        slat.position.set(Math.cos(a) * r, 0.8, Math.sin(a) * r);
        slat.rotation.y = -a + Math.PI / 2;
        g.add(slat);
      }
      break;
    }
    case 'main-gate': {
      const { widthM: w, heightM: h } = s.size ?? MAIN_GATE;
      const post = 0.5;
      const leaf = Math.max(0.3, (w - 2 * post) / 2 - 0.05);
      const x = w / 2 - post / 2;
      g.add(at(kit.box(post, h, post, 'concrete'), -x, h / 2, 0));
      g.add(at(kit.box(post, h, post, 'concrete'), x, h / 2, 0));
      g.add(at(kit.box(w, 0.7, 0.3, 'wood'), 0, h + 0.2, 0));
      const lh = Math.min(1.6, h - 0.4);
      g.add(
        at(
          kit.box(leaf, lh, 0.05, 'darkWood'),
          -leaf / 2 - 0.05,
          0.1 + lh / 2,
          0,
        ),
      );
      g.add(
        at(
          kit.box(leaf, lh, 0.05, 'darkWood'),
          leaf / 2 + 0.05,
          0.1 + lh / 2,
          0,
        ),
      );
      break;
    }
    case 'side-gate': {
      const { widthM: w, heightM: h } = s.size ?? SIDE_GATE;
      g.add(at(kit.box(0.12, h, 0.12, 'darkWood'), -w / 2, h / 2, 0));
      g.add(at(kit.box(0.12, h, 0.12, 'darkWood'), w / 2, h / 2, 0));
      const lh = Math.max(0.5, h - 0.4);
      g.add(
        at(
          kit.box(Math.max(0.2, w - 0.1), lh, 0.04, 'wood'),
          0,
          0.15 + lh / 2,
          0,
        ),
      );
      break;
    }
    case 'toilet':
    case 'kitchen':
    case 'meeting-room': {
      const z = s.size ?? BUILDINGS[s.kind];
      // The roof's rise grows with the span it covers.
      g.add(building(kit, z.widthM, z.heightM, z.depthM, z.depthM * 0.35));
      if (s.kind === 'kitchen' && z.widthM >= 2.4) {
        // A serving hatch beside the door.
        g.add(
          at(
            kit.box(Math.min(1.6, z.widthM / 2 - 0.7), 0.8, 0.05, 'darkWood'),
            z.widthM / 4 + 0.25,
            Math.min(1.6, z.heightM - 0.9),
            z.depthM / 2 + 0.03,
          ),
        );
      }
      break;
    }
    case 'cinema': {
      g.add(cinema(kit, s));
      break;
    }
    default: {
      // Anything else: a marker post with a star on top.
      g.add(at(kit.box(0.1, 1.6, 0.1, 'darkWood'), 0, 0.8, 0));
      g.add(
        at(
          kit.mesh(new SphereGeometry(0.25, 12, 8), kit.m('marker')),
          0,
          1.8,
          0,
        ),
      );
    }
  }
  // Which way it faces: its front (its door) is +z, towards the south.
  if (s.turnDeg) g.rotation.y = (s.turnDeg * Math.PI) / 180;
  return g;
}

/**
 * The open-air cinema: its ground, the screen on two legs along the back,
 * and the chairs in their rows facing it, the aisle between the blocks.
 * Its own axes: x across, plan y north is -z here; the way in (+z) south.
 */
function cinema(kit: MeshKit, s: SpotItem): Group {
  const g = new Group();
  const layout = cinemaLayout({
    kind: 'cinema',
    size: s.size,
    seating: s.seating ?? undefined,
  });
  if (!layout) return g;
  const { widthM: w, depthM: d } = layout.size;
  // The ground it takes, a hair above the grass so it never flickers.
  const pad = kit.mesh(new PlaneGeometry(w, d), kit.m('sand'));
  pad.rotation.x = -Math.PI / 2;
  g.add(at(pad, 0, 0.02, 0));

  // The screen: a white sheet in a dark frame, on two posts.
  const { x0, x1, y } = layout.screen;
  const sw = x1 - x0;
  const top = Math.max(layout.screenTopM, SCREEN_FOOT_M + 1);
  const sh = top - SCREEN_FOOT_M;
  const z = -y;
  for (const x of [x0 - 0.1, x1 + 0.1]) {
    g.add(
      at(kit.box(0.12, top + 0.15, 0.12, 'darkWood'), x, (top + 0.15) / 2, z),
    );
  }
  g.add(
    at(
      kit.box(sw + 0.3, sh + 0.2, 0.06, 'darkWood'),
      0,
      SCREEN_FOOT_M + sh / 2,
      z - 0.04,
    ),
  );
  g.add(at(kit.box(sw, sh, 0.02, 'line'), 0, SCREEN_FOOT_M + sh / 2, z + 0.01));

  // The chairs: a seat, a back on the side away from the screen, legs.
  const seat = kit.hex('c2532a');
  const c = CHAIR_M;
  for (const chair of layout.chairs) {
    const cz = -chair.y;
    g.add(at(kit.box(c, 0.05, c, seat), chair.x, 0.45, cz));
    g.add(at(kit.box(c, 0.42, 0.04, seat), chair.x, 0.68, cz + c / 2 - 0.02));
    // Two folding legs, one each side.
    for (const side of [-1, 1]) {
      g.add(
        at(
          kit.box(0.03, 0.45, c - 0.06, 'steel'),
          chair.x + side * (c / 2 - 0.03),
          0.225,
          cz,
        ),
      );
    }
  }
  return g;
}

const TOWER = SIZE_DEFAULTS.tower;
const PLATFORM = SIZE_DEFAULTS.platform;
const LADDER = SIZE_DEFAULTS.ladder;
const STAIRS = SIZE_DEFAULTS.stairs;
const POLE = SIZE_DEFAULTS.pole;
const MAIN_GATE = SIZE_DEFAULTS['main-gate'];
const SIDE_GATE = SIZE_DEFAULTS['side-gate'];
const BUILDINGS = {
  toilet: SIZE_DEFAULTS.toilet,
  kitchen: SIZE_DEFAULTS.kitchen,
  'meeting-room': SIZE_DEFAULTS['meeting-room'],
} as const;

// ------------------------------------------------------------ lines --

const v3 = (p: { x: number; y: number; z: number }) =>
  new Vector3(p.x, p.z, -p.y);

/** A cable between two points, sagging a little in the middle. */
function cable(
  kit: MeshKit,
  a: Vector3,
  b: Vector3,
  radius = 0.025,
  sag = 0.02,
): Mesh {
  const mid = a.clone().lerp(b, 0.5);
  mid.y -= a.distanceTo(b) * sag;
  const curve = new CatmullRomCurve3([a, mid, b]);
  return kit.mesh(
    new TubeGeometry(curve, 16, radius, 6, false),
    kit.m('cable'),
  );
}

/** Walks along a segment, placing a shape every `step` metres. */
function along(
  a: Vector3,
  b: Vector3,
  step: number,
  place: (p: Vector3, angle: number, i: number) => void,
): void {
  const len = a.distanceTo(b);
  const n = Math.max(1, Math.floor(len / step));
  const angle = Math.atan2(-(b.z - a.z), b.x - a.x);
  for (let i = 0; i <= n; i++) {
    const p = a.clone().lerp(b, i / n);
    const d = Math.min(i / n, 1 - i / n) * 2;
    p.y -= len * 0.02 * d;
    place(p, angle, i);
  }
}

export function lineShape(kit: MeshKit, l: LineItem): Object3D {
  const g = new Group();
  const pts = l.points.map(v3);
  if (pts.length === 1) {
    g.add(
      at(
        kit.mesh(new SphereGeometry(0.3, 12, 8), kit.m('cable')),
        pts[0].x,
        pts[0].y,
        pts[0].z,
      ),
    );
    return g;
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (l.kind === 'zipline' || l.kind === 'cable-span') {
      g.add(cable(kit, a, b, 0.03, l.kind === 'zipline' ? 0.03 : 0.015));
      if (l.kind === 'cable-span') {
        const up = new Vector3(0, 1.6, 0);
        g.add(cable(kit, a.clone().add(up), b.clone().add(up), 0.015));
      }
      continue;
    }
    // Games walked across: what's underfoot, then hand and safety lines.
    const up1 = new Vector3(0, 1.1, 0);
    const up2 = new Vector3(0, 1.8, 0);
    g.add(cable(kit, a, b, 0.02));
    g.add(cable(kit, a.clone().add(up1), b.clone().add(up1), 0.015));
    g.add(cable(kit, a.clone().add(up2), b.clone().add(up2), 0.02));
    switch (l.kind) {
      case 'bridge':
        along(a, b, 0.35, (p, angle) => {
          const plank = kit.box(0.12, 0.04, 0.7, 'wood');
          plank.position.copy(p);
          plank.rotation.y = angle;
          g.add(plank);
        });
        break;
      case 'plank-steps':
        along(a, b, 0.8, (p, angle) => {
          const plank = kit.box(0.35, 0.05, 0.5, 'wood');
          plank.position.copy(p);
          plank.rotation.y = angle;
          g.add(plank);
        });
        break;
      case 'hanging-logs':
        along(a, b, 0.9, (p, angle) => {
          const log = kit.mesh(
            new CylinderGeometry(0.12, 0.12, 0.8, 8),
            kit.m('trunk'),
          );
          log.position.copy(p);
          log.rotation.set(Math.PI / 2, angle, 0, 'YXZ');
          g.add(log);
        });
        break;
      case 'hanging-beams':
        along(a, b, 1, (p) => {
          const beam = kit.box(0.12, 1.4, 0.12, 'wood');
          beam.position.copy(p).add(new Vector3(0, 0.2, 0));
          g.add(beam);
        });
        break;
      case 'barrel': {
        const mid = a.clone().lerp(b, 0.5);
        const barrel = kit.mesh(
          new CylinderGeometry(0.5, 0.5, 1.6, 12, 1, true),
          kit.m('wood'),
        );
        barrel.position.copy(mid).add(new Vector3(0, 0.5, 0));
        barrel.rotation.set(
          0,
          Math.atan2(-(b.z - a.z), b.x - a.x),
          Math.PI / 2,
          'YXZ',
        );
        g.add(barrel);
        break;
      }
      case 'net': {
        const len = a.distanceTo(b);
        const net = kit.mesh(new PlaneGeometry(len, 0.9, 12, 3), kit.m('net'));
        net.position.copy(a.clone().lerp(b, 0.5));
        net.rotation.set(-Math.PI / 2, 0, Math.atan2(-(b.z - a.z), b.x - a.x));
        g.add(net);
        break;
      }
    }
  }
  return g;
}

export function fenceShape(kit: MeshKit, f: FenceItem): Object3D {
  const g = new Group();
  const pts = f.points.map((p) => new Vector3(p.x, 0, -p.y));
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = a.distanceTo(b);
    const angle = Math.atan2(-(b.z - a.z), b.x - a.x);
    const mid = a.clone().lerp(b, 0.5);
    for (const y of [0.35, f.heightM - 0.1]) {
      const rail = kit.box(len, 0.08, 0.04, 'wood');
      rail.position.set(mid.x, y, mid.z);
      rail.rotation.y = angle;
      g.add(rail);
    }
    const n = Math.max(1, Math.ceil(len / 2.5));
    for (let k = 0; k <= n; k++) {
      const p = a.clone().lerp(b, k / n);
      g.add(
        at(kit.box(0.1, f.heightM, 0.1, 'darkWood'), p.x, f.heightM / 2, p.z),
      );
    }
  }
  return g;
}

export function climbWallShape(kit: MeshKit, w: WallItem): Object3D {
  const g = new Group();
  const face = new Group();
  const board = kit.box(w.widthM, w.heightM, 0.12, 'climb');
  board.position.set(0, w.heightM / 2, -0.06);
  face.add(board);
  for (const h of w.holds) {
    const hold = kit.mesh(new SphereGeometry(h.r, 10, 6), kit.hex(h.colour));
    hold.scale.z = 0.5;
    hold.position.set(h.u - w.widthM / 2, h.v, 0);
    face.add(hold);
  }
  // Leaning out over the climber, from its foot.
  face.rotation.x = w.angleDeg * RAD;
  g.add(face);
  if (!w.onTower) {
    for (const x of [-w.widthM / 2, w.widthM / 2]) {
      const leg = kit.box(0.12, w.heightM, 0.12, 'darkWood');
      leg.position.set(x, w.heightM / 2, -0.8);
      leg.rotation.x = -0.25;
      g.add(leg);
    }
  }
  // The face looks along +z locally; turn it to look where it looks.
  g.rotation.y = (w.faceDeg - 270) * RAD;
  return g;
}

// ---------------------------------------------------------- paintball --

/** The playing area, its lines, the buffer and the netting round it. */
export function fieldGround(kit: MeshKit, f: PaintballField): Object3D {
  if (f.use === 'house') return houseGround(kit, f);
  const g = new Group();
  const ow = f.widthM + 2 * f.bufferM;
  const ol = f.lengthM + 2 * f.bufferM;
  const area = kit.mesh(new PlaneGeometry(f.widthM, f.lengthM), kit.m('sand'));
  area.rotation.x = -Math.PI / 2;
  area.position.y = 0.02;
  area.castShadow = false;
  g.add(area);
  const lines: [number, number, number, number][] = [
    [0, f.lengthM / 2, f.widthM, 0.1],
    [0, -f.lengthM / 2, f.widthM, 0.1],
    [f.widthM / 2, 0, 0.1, f.lengthM],
    [-f.widthM / 2, 0, 0.1, f.lengthM],
    [0, 0, f.widthM, 0.06],
  ];
  for (const [x, y, w, l] of lines) {
    const line = kit.mesh(new PlaneGeometry(w, l), kit.m('line'));
    line.rotation.x = -Math.PI / 2;
    line.position.set(x, 0.03, -y);
    line.castShadow = false;
    g.add(line);
  }
  if (f.netHeightM > 0) {
    const sides: [number, number, number, number][] = [
      [0, ol / 2, ow, 0],
      [0, -ol / 2, ow, 0],
      [ow / 2, 0, ol, 90],
      [-ow / 2, 0, ol, 90],
    ];
    for (const [x, y, len, turn] of sides) {
      const net = kit.mesh(
        new PlaneGeometry(len, f.netHeightM, 1, 1),
        kit.m('net'),
      );
      net.position.set(x, f.netHeightM / 2, -y);
      net.rotation.y = turn * RAD;
      g.add(net);
      const n = Math.ceil(len / 4);
      for (let k = 0; k <= n; k++) {
        const t = -len / 2 + (k * len) / n;
        const px = turn ? x : x + t;
        const pz = turn ? -(y + t) : -y;
        g.add(
          at(
            kit.mesh(
              new CylinderGeometry(0.06, 0.06, f.netHeightM, 6),
              kit.m('steel'),
            ),
            px,
            f.netHeightM / 2,
            pz,
          ),
        );
      }
    }
  }
  return g;
}

/** A house's plot, its edge, and the floor slab inside its walls. */
function houseGround(kit: MeshKit, f: PaintballField): Object3D {
  const g = new Group();
  const plot = kit.mesh(new PlaneGeometry(f.widthM, f.lengthM), kit.m('plot'));
  plot.rotation.x = -Math.PI / 2;
  plot.position.y = 0.02;
  plot.castShadow = false;
  g.add(plot);
  const edges: [number, number, number, number][] = [
    [0, f.lengthM / 2, f.widthM, 0.06],
    [0, -f.lengthM / 2, f.widthM, 0.06],
    [f.widthM / 2, 0, 0.06, f.lengthM],
    [-f.widthM / 2, 0, 0.06, f.lengthM],
  ];
  for (const [x, y, w, l] of edges) {
    const edge = kit.mesh(new PlaneGeometry(w, l), kit.m('line'));
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(x, 0.03, -y);
    edge.castShadow = false;
    g.add(edge);
  }
  const b = wallsBox(f);
  if (b) {
    const slab = kit.box(b.maxX - b.minX, 0.1, b.maxY - b.minY, 'concrete');
    slab.position.set((b.minX + b.maxX) / 2, 0.05, -(b.minY + b.maxY) / 2);
    g.add(slab);
  }
  return g;
}

/**
 * A house's roof over its walls: two slopes and gables along the longer
 * side, or a flat slab. `ghost` draws it see-through, for the designer.
 */
export function houseRoofShape(
  kit: MeshKit,
  f: PaintballField,
  ghost = false,
): Object3D | null {
  const r = houseRoof(f);
  if (!r) return null;
  const mat = kit.m(ghost ? 'roofGhost' : 'roof');
  const w = r.maxX - r.minX;
  const l = r.maxY - r.minY;
  const cx = (r.minX + r.maxX) / 2;
  const cy = (r.minY + r.maxY) / 2;
  if (r.kind === 'flat') {
    const slab = kit.box(w, 0.2, l, mat);
    slab.position.set(cx, r.eavesM + 0.1, -cy);
    return slab;
  }
  const span = r.alongX ? l : w;
  const shape = new Shape();
  shape.moveTo(-span / 2, 0);
  shape.lineTo(span / 2, 0);
  shape.lineTo(0, r.riseM);
  shape.closePath();
  const roof = kit.mesh(
    new ExtrudeGeometry(shape, {
      depth: r.alongX ? w : l,
      bevelEnabled: false,
    }),
    mat,
  );
  if (r.alongX) {
    // Its length along x: the extrusion (local z) turned onto x.
    roof.rotation.y = Math.PI / 2;
    roof.position.set(r.minX, r.eavesM, -cy);
  } else {
    roof.position.set(cx, r.eavesM, -r.maxY);
  }
  return roof;
}

/** One wall's solid parts round its holes, along x, y up, z through it. */
function wallParts(
  kit: MeshKit,
  p: FieldPiece,
  g: Group,
  doors: boolean,
): void {
  const mat = kit.m(p.material);
  const L = p.lengthM;
  const H = p.heightM;
  const D = p.depthM;
  const holes = [...p.openings].sort((a, b) => a.offsetM - b.offsetM);
  let cursor = -L / 2;
  const block = (x0: number, x1: number, y0: number, y1: number) => {
    if (x1 - x0 < 0.005 || y1 - y0 < 0.005) return;
    const m = kit.box(x1 - x0, y1 - y0, D, mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
    g.add(m);
  };
  for (const o of holes) {
    const x0 = Math.max(cursor, o.offsetM - o.widthM / 2);
    const x1 = Math.max(x0, o.offsetM + o.widthM / 2);
    block(cursor, x0, 0, H);
    block(x0, x1, 0, o.sillM);
    block(x0, x1, o.sillM + o.heightM, H);
    // A frame round the hole.
    const t = 0.04;
    const fr = kit.m('post');
    const top = kit.box(x1 - x0 + 2 * t, t, D + 0.02, fr);
    top.position.set((x0 + x1) / 2, o.sillM + o.heightM + t / 2, 0);
    g.add(top);
    if (o.sillM > 0) {
      const sill = kit.box(x1 - x0 + 2 * t, t, D + 0.02, fr);
      sill.position.set((x0 + x1) / 2, o.sillM - t / 2, 0);
      g.add(sill);
    }
    if (doors && isDoorway(o)) g.add(doorLeaf(kit, o, x0, x1, D));
    cursor = x1;
  }
  block(cursor, L / 2, 0, H);
  // Posts at the ends hide the joins at corners.
  for (const x of [-L / 2, L / 2]) {
    g.add(
      at(kit.box(D + 0.04, H + 0.04, D + 0.04, 'post'), x, (H + 0.04) / 2, 0),
    );
  }
}

function barrels(kit: MeshKit, p: FieldPiece, g: Group): void {
  const nx = Math.max(1, Math.round(p.lengthM / 0.6));
  const nz = Math.max(1, Math.round(p.depthM / 0.6));
  const ny = Math.max(1, Math.round(p.heightM / 0.9));
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++)
      for (let k = 0; k < ny; k++) {
        const drum = kit.mesh(
          new CylinderGeometry(0.28, 0.28, 0.86, 14),
          kit.m((i + j + k) % 2 ? 'drumAlt' : 'drum'),
        );
        drum.position.set(
          -p.lengthM / 2 + (i + 0.5) * (p.lengthM / nx),
          0.44 + k * 0.88,
          -p.depthM / 2 + (j + 0.5) * (p.depthM / nz),
        );
        g.add(drum);
      }
}

function tyres(kit: MeshKit, p: FieldPiece, g: Group): void {
  const nx = Math.max(1, Math.round(p.lengthM / 0.7));
  const nz = Math.max(1, Math.round(p.depthM / 0.7));
  const ny = Math.max(1, Math.round(p.heightM / 0.25));
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++)
      for (let k = 0; k < ny; k++) {
        const t = kit.mesh(
          new TorusGeometry(0.26, 0.1, 8, 18),
          kit.m('rubber'),
        );
        t.rotation.x = Math.PI / 2;
        t.position.set(
          -p.lengthM / 2 + (i + 0.5) * (p.lengthM / nx),
          0.1 + k * 0.22,
          -p.depthM / 2 + (j + 0.5) * (p.depthM / nz),
        );
        g.add(t);
      }
}

function lookout(kit: MeshKit, p: FieldPiece, g: Group): void {
  const deck = Math.max(1.2, p.heightM - 1.1);
  const hx = p.lengthM / 2 - 0.1;
  const hz = p.depthM / 2 - 0.1;
  for (const [x, z] of [
    [-hx, -hz],
    [hx, -hz],
    [hx, hz],
    [-hx, hz],
  ]) {
    g.add(at(kit.box(0.14, p.heightM, 0.14, 'darkWood'), x, p.heightM / 2, z));
  }
  g.add(at(kit.box(p.lengthM, 0.1, p.depthM, 'wood'), 0, deck, 0));
  // Boards round the deck, chest high, to shoot over.
  for (const [x, z, w, d] of [
    [0, -hz, p.lengthM, 0.04],
    [0, hz, p.lengthM, 0.04],
    [-hx, 0, 0.04, p.depthM],
    [hx, 0, 0.04, p.depthM],
  ]) {
    g.add(at(kit.box(w, 0.9, d, 'plywood'), x, deck + 0.5, z));
  }
  const l = ladder(kit, deck);
  l.position.set(0, 0, hz + 0.25);
  g.add(l);
}

/** A piece on the field: built along x, then turned and placed. */
/**
 * A door standing ajar in its doorway, hung from its hinge side and open
 * towards the face it swings to, so which way it opens can be seen. The
 * wall's front is its +z face; its start is its -x end.
 */
function doorLeaf(
  kit: MeshKit,
  o: Opening,
  x0: number,
  x1: number,
  depth: number,
): Group {
  const w = Math.max(0.1, x1 - x0 - 0.02);
  const h = Math.max(0.1, o.heightM - 0.02);
  const fromStart = o.hinge !== 'end';
  const sx = fromStart ? 1 : -1;
  const sz = o.swing === 'front' ? 1 : -1;
  const pivot = new Group();
  pivot.position.set(fromStart ? x0 : x1, 0, (sz * depth) / 2);
  const leaf = kit.box(w, h, 0.04, 'door');
  leaf.position.set((sx * w) / 2, h / 2 + 0.01, sz * 0.02);
  pivot.add(leaf);
  pivot.rotation.y = -sx * sz * DOOR_AJAR;
  return pivot;
}

/** How far a drawn door stands open. */
const DOOR_AJAR = (70 * Math.PI) / 180;

export function pieceShape(
  kit: MeshKit,
  p: FieldPiece,
  doors = false,
): Object3D {
  const g = new Group();
  if (isWall(p.kind)) {
    wallParts(kit, p, g, doors);
  } else {
    switch (p.kind) {
      case 'barrels':
        barrels(kit, p, g);
        break;
      case 'tyres':
        tyres(kit, p, g);
        break;
      case 'pallets': {
        const n = Math.max(1, Math.round(p.heightM / 0.15));
        for (let k = 0; k < n; k++) {
          g.add(
            at(
              kit.box(p.lengthM, 0.13, p.depthM, k % 2 ? 'pallet' : 'wood'),
              0,
              0.07 + k * 0.15,
              0,
            ),
          );
        }
        break;
      }
      case 'spool': {
        const r = p.heightM / 2;
        for (const x of [-p.lengthM / 2 + 0.04, p.lengthM / 2 - 0.04]) {
          const disc = kit.mesh(
            new CylinderGeometry(r, r, 0.08, 20),
            kit.m('wood'),
          );
          disc.rotation.z = Math.PI / 2;
          disc.position.set(x, r, 0);
          g.add(disc);
        }
        const core = kit.mesh(
          new CylinderGeometry(r * 0.45, r * 0.45, p.lengthM, 14),
          kit.m('darkWood'),
        );
        core.rotation.z = Math.PI / 2;
        core.position.y = r;
        g.add(core);
        break;
      }
      case 'can': {
        const r = Math.min(p.lengthM, p.depthM) / 2;
        g.add(
          at(
            kit.mesh(
              new CapsuleGeometry(r, Math.max(0.01, p.heightM - 2 * r), 6, 16),
              kit.m('red'),
            ),
            0,
            p.heightM / 2,
            0,
          ),
        );
        break;
      }
      case 'dorito': {
        const shape = new Shape();
        shape.moveTo(-p.depthM / 2, 0);
        shape.lineTo(p.depthM / 2, 0);
        shape.lineTo(0, p.heightM);
        shape.closePath();
        const tri = kit.mesh(
          new ExtrudeGeometry(shape, {
            depth: p.lengthM,
            bevelEnabled: true,
            bevelSize: 0.06,
            bevelThickness: 0.06,
            bevelSegments: 2,
          }),
          kit.m('yellow'),
        );
        tri.rotation.y = Math.PI / 2;
        tri.position.x = -p.lengthM / 2;
        g.add(tri);
        break;
      }
      case 'snake': {
        const r = p.heightM / 2;
        const body = kit.mesh(
          new CapsuleGeometry(r, Math.max(0.01, p.lengthM - 2 * r), 6, 14),
          kit.m('blue'),
        );
        body.rotation.z = Math.PI / 2;
        body.scale.z = p.depthM / p.heightM;
        body.position.y = r;
        g.add(body);
        break;
      }
      case 'tower':
        lookout(kit, p, g);
        break;
      case 'flag': {
        g.add(
          at(
            kit.mesh(
              new CylinderGeometry(0.03, 0.03, p.heightM, 8),
              kit.m('steel'),
            ),
            0,
            p.heightM / 2,
            0,
          ),
        );
        const cloth = kit.mesh(new PlaneGeometry(0.8, 0.5), kit.team(p.team));
        cloth.position.set(0.42, p.heightM - 0.3, 0);
        g.add(cloth);
        g.add(
          at(
            kit.mesh(
              new CylinderGeometry(0.3, 0.35, 0.1, 12),
              kit.m('concrete'),
            ),
            0,
            0.05,
            0,
          ),
        );
        break;
      }
      case 'start-box': {
        const pad = kit.mesh(
          new PlaneGeometry(p.lengthM, p.depthM),
          kit.team(p.team),
        );
        pad.rotation.x = -Math.PI / 2;
        pad.position.y = 0.035;
        pad.castShadow = false;
        g.add(pad);
        g.add(
          at(
            kit.box(p.lengthM, p.heightM, 0.06, 'plywood'),
            0,
            p.heightM / 2,
            p.depthM / 2,
          ),
        );
        for (const x of [-p.lengthM / 2, p.lengthM / 2]) {
          g.add(
            at(
              kit.box(0.08, p.heightM + 0.3, 0.08, 'post'),
              x,
              (p.heightM + 0.3) / 2,
              p.depthM / 2,
            ),
          );
        }
        break;
      }
    }
  }
  return g;
}

/** Places a shape built along x at a piece's place and turn. */
export function placePiece(
  o: Object3D,
  p: Pick<FieldPiece, 'x' | 'y' | 'turnDeg'>,
): Object3D {
  o.position.set(p.x, 0, -p.y);
  o.rotation.y = p.turnDeg * RAD;
  return o;
}

/** A whole field on the park: its ground, netting and pieces, turned. */
export function fieldShape(kit: MeshKit, item: FieldItem): Object3D {
  const g = new Group();
  g.add(fieldGround(kit, item.field));
  for (const p of item.field.pieces) {
    g.add(placePiece(pieceShape(kit, p, item.field.use === 'house'), p));
  }
  const roof = houseRoofShape(kit, item.field);
  if (roof) g.add(roof);
  g.position.set(item.at.x, 0, -item.at.y);
  g.rotation.y = item.field.turnDeg * RAD;
  return g;
}
