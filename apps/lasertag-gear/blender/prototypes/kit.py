"""What every prototype is built with: closed shapes, looks, light, checks.

Shapes are in millimetres (x to the front, y up, z through the thickness, as
in the app's shell.ts) and hang on a root that brings them to metres with z
up, as Blender and glTF want. The arena's shapes are in metres already.
"""

from math import acos, atan2, cos, hypot, pi, radians, sin, tan
from pathlib import Path

import bpy
import bmesh  # isort: skip
from mathutils import Matrix, Vector

STEPS = 8
YELLOW, ORANGE, CYAN = "#ffd400", "#ff7a00", "#00c8e8"
RED, BLUE = "#ff3b30", "#2f7bff"


# --- Outlines ---------------------------------------------------------------


def _unit(x, y):
    length = hypot(x, y) or 1
    return x / length, y / length


def outline(corners, inset=0.0, steps=STEPS):
    """Convex corners (x, y, radius), counter-clockwise, moved in and rounded.

    Every inset gives the same number of points, so two of them can be lofted.
    """
    n, moved = len(corners), []
    for i, (x, y, r) in enumerate(corners):
        px, py, _ = corners[i - 1]
        nx, ny, _ = corners[(i + 1) % n]
        ax, ay = _unit(x - px, y - py)
        bx, by = _unit(nx - x, ny - y)
        k = inset / (1 + ax * bx + ay * by)
        moved.append((x + (-ay - by) * k, y + (ax + bx) * k, r - inset))
    path = []
    for i, (x, y, r) in enumerate(moved):
        if r <= 0:
            raise ValueError(f"corner {i} has no radius left: {r:.2f}")
        ax, ay = _unit(moved[i - 1][0] - x, moved[i - 1][1] - y)
        bx, by = _unit(moved[(i + 1) % n][0] - x, moved[(i + 1) % n][1] - y)
        half = acos(max(-1, min(1, ax * bx + ay * by))) / 2
        reach = r / tan(half)
        mx, my = _unit(ax + bx, ay + by)
        cx, cy = x + mx * r / sin(half), y + my * r / sin(half)
        start = atan2(y + ay * reach - cy, x + ax * reach - cx)
        turn = atan2(y + by * reach - cy, x + bx * reach - cx) - start
        turn += 2 * pi if turn < 0 else 0
        path += [
            (cx + r * cos(start + turn * s / steps), cy + r * sin(start + turn * s / steps))
            for s in range(steps + 1)
        ]
    return path


def shift(points, inset):
    """Any outline moved in (or out, below 0) by the same distance all round."""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1]))
    points, moved = points if area > 0 else points[::-1], []
    for i, (x, y) in enumerate(points):
        ax, ay = _unit(x - points[i - 1][0], y - points[i - 1][1])
        after = points[(i + 1) % len(points)]
        bx, by = _unit(after[0] - x, after[1] - y)
        k = inset / (1 + ax * bx + ay * by)
        moved.append((x + (-ay - by) * k, y + (ax + bx) * k))
    return moved


def rect(x0, y0, x1, y1, r):
    return [(x0, y0, r), (x1, y0, r), (x1, y1, r), (x0, y1, r)]


def rect_path(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def circle(r, steps=64, at=(0, 0)):
    return [(at[0] + r * cos(2 * pi * i / steps), at[1] + r * sin(2 * pi * i / steps)) for i in range(steps)]


BOLT = [(4, 24), (-11, -3), (-2, -3), (-5, -24), (11, 5), (2, 5), (8, 24)]


def bolt(size=1.0, at=(0, 0)):
    """BARQ's lightning, 48 mm high at size 1."""
    return [(at[0] + x * size, at[1] + y * size) for x, y in BOLT]


# --- Solids -----------------------------------------------------------------


def obj(name, mesh):
    made = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(made)
    return made


def _mesh(name, work):
    bmesh.ops.recalc_face_normals(work, faces=work.faces)
    if work.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(work, faces=work.faces)
    mesh = bpy.data.meshes.new(name)
    work.to_mesh(mesh)
    work.free()
    return obj(name, mesh)


def loft(name, sections):
    """One closed body through outlines of as many points: [(points, z)]."""
    work = bmesh.new()
    rings = [[work.verts.new((x, y, z)) for x, y in points] for points, z in sections]
    for low, high in zip(rings, rings[1:]):
        for i in range(len(low)):
            j = (i + 1) % len(low)
            work.faces.new((low[i], low[j], high[j], high[i]))
    work.faces.new(reversed(rings[0]))
    work.faces.new(rings[-1])
    return _mesh(name, work)


def prism(name, points, z0, z1):
    return loft(name, [(points, z0), (points, z1)])


def pillow(name, corners, z0, z1, edge, inset=0.0, steps=STEPS):
    """An outline with height, its rims rounded by `edge`."""
    if edge <= 0:
        path = outline(corners, inset)
        return loft(name, [(path, z0), (path, z1)])
    arc = [(edge * (1 - sin(a)), edge * (1 - cos(a))) for a in (pi / 2 * s / steps for s in range(steps + 1))]
    low = [(outline(corners, inset + i), z0 + h) for i, h in arc]
    high = [(outline(corners, inset + i), z1 - h) for i, h in reversed(arc)]
    return loft(name, low + high)


def block(name, at, size, r=1.0, edge=0.0):
    """A box around `at`, its upright corners rounded by `r`."""
    (x, y, z), (w, h, d) = at, size
    return pillow(name, rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2, r), z - d / 2, z + d / 2, edge)


def revolve(name, profile, ring=False, steps=64):
    """Turns (r, z) points round the z axis; `ring` closes them into a tube."""
    work = bmesh.new()
    rows = []
    for r, z in profile:
        if r <= 1e-9:
            rows.append([work.verts.new((0, 0, z))])
        else:
            rows.append([work.verts.new((x, y, z)) for x, y in circle(r, steps)])
    pairs = list(zip(rows, rows[1:])) + ([(rows[-1], rows[0])] if ring else [])
    for a, b in pairs:
        for i in range(steps):
            j = (i + 1) % steps
            corners = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            face = list(dict.fromkeys(corners))
            if len(face) > 2:
                work.faces.new(face)
    return _mesh(name, work)


AXES = {
    "z": Matrix.Identity(4),
    "x": Matrix.Rotation(pi / 2, 4, "Y"),
    "y": Matrix.Rotation(-pi / 2, 4, "X"),
}


def move(made, matrix):
    made.data.transform(matrix)
    if matrix.determinant() < 0:
        made.data.flip_normals()
    return made


def at(x=0.0, y=0.0, z=0.0):
    return Matrix.Translation((x, y, z))


def rod(name, r, start, end, axis="z", centre=(0, 0), edge=0.0, steps=64):
    """A cylinder from `start` to `end` along an axis.

    `centre` is where the axis passes: (y, z) for x, (x, z) for y, (x, y) for z.
    """
    if edge:
        arc = [(r - edge * (1 - sin(a)), edge * (1 - cos(a))) for a in (pi / 2 * s / 6 for s in range(7))]
        profile = [(0, start)] + [(q, start + h) for q, h in arc]
        profile += [(q, end - h) for q, h in reversed(arc)] + [(0, end)]
    else:
        profile = [(0, start), (r, start), (r, end), (0, end)]
    made = move(revolve(name, profile, steps=steps), AXES[axis])
    a, b = centre
    return move(made, at(*{"x": (0, a, b), "y": (a, 0, b), "z": (a, b, 0)}[axis]))


def tube(name, outer, inner, start, end, axis="z", centre=(0, 0), steps=64):
    made = revolve(name, [(inner, start), (outer, start), (outer, end), (inner, end)], ring=True, steps=steps)
    a, b = centre
    move(made, AXES[axis])
    return move(made, at(*{"x": (0, a, b), "y": (a, 0, b), "z": (a, b, 0)}[axis]))


def rim(points, wide, z0, z1):
    """A hidden edge `wide` mm round a shape. A sharp corner would grow into a
    long spike, so the edge ends where the shape's own box plus `wide` ends.
    """
    xs, ys = [p[0] for p in points], [p[1] for p in points]
    box = rect_path(min(xs) - wide, min(ys) - wide, max(xs) + wide, max(ys) + wide)
    return both(prism("rim", shift(points, -wide), z0, z1), prism("box", box, z0 - 1, z1 + 1))


def plain(made):
    """A part's own name, without the number Blender adds to a second one."""
    return made.name.split(".")[0]


def copy(made, name=None):
    twin = made.copy()
    twin.data = made.data.copy()
    twin.name = twin.data.name = name or made.name
    bpy.context.scene.collection.objects.link(twin)
    return twin


def drop(*gone):
    for made in gone:
        bpy.data.objects.remove(made)


def volume(made):
    work = bmesh.new()
    work.from_mesh(made.data)
    found = work.calc_volume()
    work.free()
    return found


def _cut(first, others, how, keep=False):
    before = volume(first)
    for other in others:
        change = first.modifiers.new("cut", "BOOLEAN")
        change.operation, change.object = how, other
        change.solver = "MANIFOLD"
    mesh = bpy.data.meshes.new_from_object(first.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    mesh.name = first.name
    first.modifiers.clear()
    first.data = mesh
    if not len(mesh.polygons):
        raise SystemExit(f"{first.name}: nothing left after {how}")
    if how != "INTERSECT" and abs(volume(first) - before) < 1e-6:
        # Blender leaves the part as it was when a cut fails, and says nothing.
        raise SystemExit(f"{first.name}: {how} with {others[0].name} changed nothing")
    if not keep:
        drop(*others)
    return first


def minus(first, *others, keep=False):
    return _cut(first, others, "DIFFERENCE", keep)


def plus(first, *others, keep=False):
    return _cut(first, others, "UNION", keep)


def both(first, *others, keep=False):
    return _cut(first, others, "INTERSECT", keep)


def logo(name, height, depth, matrix):
    """BARQ as one solid, centred, facing +z before `matrix`.

    Drawn here: Blender's own letters aren't closed bodies.
    """

    def slab(corners, tall=1.0):
        return prism("letter", outline(corners), -tall, tall)

    def gone(letter, *corner_lists):
        return minus(letter, *[slab(corners, 2) for corners in corner_lists])

    b = slab([(0, 0, 0.03), (0.66, 0, 0.2), (0.66, 1, 0.2), (0, 1, 0.03)])
    gone(b, rect(0.23, 0.2, 0.44, 0.4, 0.05), rect(0.23, 0.6, 0.44, 0.8, 0.05))
    minus(b, prism("waist", [(0.58, 0.5), (0.8, 0.36), (0.8, 0.64)], -2, 2))
    a = slab([(0, 0, 0.03), (0.68, 0, 0.03), (0.68, 1, 0.3), (0, 1, 0.3)])
    gone(a, rect(0.23, 0.5, 0.45, 0.79, 0.09), rect(0.23, -0.2, 0.45, 0.29, 0.02))
    r = slab([(0, 0, 0.03), (0.68, 0, 0.03), (0.68, 1, 0.24), (0, 1, 0.03)])
    gone(r, rect(0.23, 0.58, 0.45, 0.79, 0.07), rect(0.23, -0.2, 0.45, 0.34, 0.02))
    minus(r, prism("waist", [(0.56, 0.42), (0.8, 0.3), (0.8, 0.54)], -2, 2))
    q = slab(rect(0, 0, 0.7, 1, 0.26))
    gone(q, rect(0.23, 0.22, 0.47, 0.78, 0.1))
    plus(q, prism("tail", [(0.36, 0.3), (0.72, -0.12), (0.88, 0.0), (0.52, 0.42)], -0.9, 0.9))
    x = 0.0
    for letter, wide in ((b, 0.66), (a, 0.68), (r, 0.68), (q, 0.7)):
        move(letter, at(x, 0, 0))
        x += wide + 0.13
    whole = plus(b, a, r, q)
    whole.name = whole.data.name = name
    fit = Matrix.Diagonal((height, height, depth / 2, 1)) @ at(-(x - 0.13) / 2, -0.5, 0)
    return move(whole, matrix @ fit)


def wire(name, points, r, look, tight=False):
    """A cable through the points, bending softly."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = "3D", r, 3
    line = curve.splines.new("BEZIER")
    line.bezier_points.add(len(points) - 1)
    for knot, point in zip(line.bezier_points, points):
        knot.co = point
        knot.handle_left_type = knot.handle_right_type = "VECTOR" if tight else "AUTO"
    curve.use_fill_caps = True
    made = obj(name, curve)
    made.data.materials.append(look)
    return made


# --- Looks ------------------------------------------------------------------


def linear(color):
    value = color.lstrip("#")
    parts = [int(value[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts]


def look(name, color, rough=0.45, metal=0.0, glass=0.0, glow=0.0, coat=0.0, grain=0.0):
    """A material, made once per name."""
    made = bpy.data.materials.get(name)
    if made:
        return made
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    made.diffuse_color = (*linear(color), 1)
    nodes, links = made.node_tree.nodes, made.node_tree.links
    skin = nodes["Principled BSDF"]
    skin.inputs["Base Color"].default_value = (*linear(color), 1)
    skin.inputs["Roughness"].default_value = rough
    skin.inputs["Metallic"].default_value = metal
    skin.inputs["Transmission Weight"].default_value = glass
    skin.inputs["Coat Weight"].default_value = coat
    if glow:
        skin.inputs["Emission Color"].default_value = (*linear(color), 1)
        skin.inputs["Emission Strength"].default_value = glow
    if grain:
        noise, bump = nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeBump")
        noise.inputs["Scale"].default_value = grain
        noise.inputs["Detail"].default_value = 4
        bump.inputs["Strength"].default_value = 0.25
        bump.inputs["Distance"].default_value = 0.002
        links.new(noise.outputs["Fac"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], skin.inputs["Normal"])
    return made


def plastic(color=YELLOW):
    return look("Plastic " + color, color, rough=0.42, coat=0.15)


def clear(color=CYAN, glow=1.5):
    return look(f"Clear {color} {glow}", color, rough=0.35, glass=0.35, glow=glow)


def dark():
    return look("Dark plastic", "#22252b", rough=0.6)


def steel():
    return look("Steel", "#b9bec6", rough=0.3, metal=1.0)


def paint(made, *looks):
    made.data.materials.clear()
    for one in looks:
        made.data.materials.append(one)
    return made


def smooth(made, angle=32):
    if made.type == "MESH":
        made.data.shade_smooth()
        made.data.set_sharp_from_angle(angle=radians(angle))
    return made


def label(text, size, matrix, color="#22252b"):
    """Words to look at in a picture. Never cut or print them."""
    curve = bpy.data.curves.new("label", "FONT")
    curve.body, curve.size = text, size
    curve.align_x, curve.align_y = "CENTER", "CENTER"
    made = obj("label", curve)
    made.matrix_world = matrix
    made.data.materials.append(look("Label " + color, color, rough=0.8))
    return made


# --- Assemblies -------------------------------------------------------------


def root(name, parts, place=None, scale=0.001):
    """Hangs parts on an empty that turns millimetres, y up, into metres."""
    hook = bpy.data.objects.new(name, None)
    hook.empty_display_size = 0.05 / scale if scale < 1 else 0.3
    bpy.context.scene.collection.objects.link(hook)
    up = Matrix.Rotation(pi / 2, 4, "X") if scale < 1 else Matrix.Identity(4)
    hook.matrix_world = (place or Matrix.Identity(4)) @ up @ Matrix.Scale(scale, 4)
    for made in parts:
        made.parent = hook
    return hook


def twin(hook, place, scale=0.001):
    """The same assembly somewhere else, sharing its shapes."""
    parts = []
    for made in hook.children:
        other = made.copy()
        bpy.context.scene.collection.objects.link(other)
        parts.append(other)
    return root(hook.name, parts, place, scale)


def spot(x=0.0, y=0.0, z=0.0, turn=0.0, tilt=0.0, roll=0.0):
    """Where an assembly stands, in metres and degrees."""
    return (
        Matrix.Translation((x, y, z))
        @ Matrix.Rotation(radians(turn), 4, "Z")
        @ Matrix.Rotation(radians(tilt), 4, "Y")
        @ Matrix.Rotation(radians(roll), 4, "X")
    )


# --- Checks and files -------------------------------------------------------


def body(made):
    """(open edges, cm3, size in mm) of a part."""
    work = bmesh.new()
    work.from_mesh(made.data)
    open_edges = sum(1 for edge in work.edges if not edge.is_manifold)
    cm3 = work.calc_volume() / 1000
    size = [max(v.co[i] for v in work.verts) - min(v.co[i] for v in work.verts) for i in range(3)]
    work.free()
    return open_edges, cm3, size


BED = (220, 220, 250)


def printable(made, folder, turn=None):
    """Writes a part as STL, lying as it prints, after checking it."""
    flat = copy(made, made.name)
    if turn is not None:
        move(flat, turn)
    low = [min(v.co[i] for v in flat.data.vertices) for i in range(3)]
    move(flat, at(*(-v for v in low)))
    open_edges, cm3, size = body(flat)
    ok = open_edges == 0 and cm3 > 0 and all(a <= b for a, b in zip(size, BED))
    print(
        f"PART {made.name}: {cm3:.1f} cm3, {size[0]:.0f} x {size[1]:.0f} x {size[2]:.0f} mm, "
        f"{open_edges} open edges{'' if ok else '  <-- NOT PRINTABLE'}"
    )
    if ok and folder:
        for other in bpy.context.selected_objects:
            other.select_set(False)
        flat.select_set(True)
        bpy.context.view_layer.objects.active = flat
        path = Path(folder) / f"{made.name}.stl"
        path.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.stl_export(filepath=str(path), export_selected_objects=True, use_scene_unit=False)
    drop(flat)
    if not ok:
        raise SystemExit(f"{made.name} can't be printed")
    return cm3


def clash(a, b):
    """How many mm3 two parts share: 0 when one fits beside the other."""
    trial = copy(a, "trial")
    change = trial.modifiers.new("cut", "BOOLEAN")
    change.operation, change.solver, change.object = "INTERSECT", "MANIFOLD", b
    mesh = bpy.data.meshes.new_from_object(trial.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    work = bmesh.new()
    work.from_mesh(mesh)
    shared = abs(work.calc_volume()) if work.faces else 0.0
    work.free()
    drop(trial)
    return shared


# --- Pictures ---------------------------------------------------------------


def start(units="MILLIMETERS"):
    bpy.ops.wm.read_homefile(use_empty=True, use_factory_startup=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.length_unit = units
    return scene


def lamp(name, place, target, size, watts, color="#ffffff"):
    data = bpy.data.lights.new(name, "AREA")
    data.shape, data.size, data.energy = "DISK", size, watts
    data.color = linear(color)
    made = obj(name, data)
    made.location = place
    made.rotation_euler = (Vector(target) - Vector(place)).to_track_quat("-Z", "Y").to_euler()
    return made


def camera(place, target, lens=60, sharp=None, stop=5.6, name="Camera"):
    data = bpy.data.cameras.new(name)
    data.lens, data.clip_start, data.clip_end = lens, 0.01, 200
    if sharp is not None:
        data.dof.use_dof, data.dof.focus_distance, data.dof.aperture_fstop = True, sharp, stop
    made = obj(name, data)
    made.location = place
    made.rotation_euler = (Vector(target) - Vector(place)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = made
    return made


def sky(color, strength):
    world = bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    back = world.node_tree.nodes["Background"]
    back.inputs["Color"].default_value = (*linear(color), 1)
    back.inputs["Strength"].default_value = strength


def studio(size=1.0, back="#e3e6ea", watts=1.0):
    """A paper sweep and three soft lamps, for something `size` metres wide."""
    work = bmesh.new()
    path = [(-6, 0)] + [(2.2 + 1.2 * sin(a), 1.2 - 1.2 * cos(a)) for a in (pi / 2 * i / 16 for i in range(17))] + [(3.4, 7)]
    rows = [[work.verts.new((x * size, y * size, z * size)) for y, z in path] for x in (-9, 9)]
    for i in range(len(path) - 1):
        work.faces.new((rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]))
    mesh = bpy.data.meshes.new("Backdrop")
    work.to_mesh(mesh)
    work.free()
    smooth(paint(obj("Backdrop", mesh), look("Paper " + back, back, rough=0.9)), 80)
    power = watts * size * size
    lamp("Key", (-1.6 * size, -1.8 * size, 2.4 * size), (0, 0, 0.2 * size), 1.3 * size, 72 * power, "#fff4e2")
    lamp("Fill", (2.4 * size, -1.6 * size, 1.4 * size), (0, 0, 0.2 * size), 2.0 * size, 34 * power, "#dfeaff")
    lamp("Rim", (0.8 * size, 1.7 * size, 2.2 * size), (0, 0, 0.2 * size), 1.0 * size, 60 * power)
    sky("#ffffff", 0.25)


def render(path, width=1600, height=1000, samples=96):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "NONE"):
        try:
            prefs.compute_device_type = kind
        except TypeError:
            continue
        prefs.get_devices()
        cards = [d for d in prefs.devices if d.type == kind]
        for device in prefs.devices:
            device.use = device.type == kind
        if cards:
            scene.cycles.device = "GPU"
            break
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    # Colours as they are: the default view greys a bright yellow.
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def keep(path):
    """Saves the file so that it opens on the prototype, seen by the camera."""
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                view = area.spaces.active
                view.clip_start = 0.005
                view.shading.type = "MATERIAL"
                view.region_3d.view_perspective = "CAMERA"
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(path).resolve()), compress=True)
