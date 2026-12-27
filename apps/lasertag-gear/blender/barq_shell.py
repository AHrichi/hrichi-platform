"""Builds the blaster's shell in Blender from the file the app saves.

    blender --background --python barq_shell.py -- barq-shell.json out
    python barq_shell.py barq-shell.json out        (with `pip install bpy`)

or, in Blender's Scripting tab, open this file, set FILE below and run it:
the parts appear in the scene, ready to change by hand or by asking Claude.

It writes one STL per part, lying flat for the printer (millimetres), and
blaster.glb, the assembled blaster (metres), which the app can open. It stops
with an error when a part isn't closed, because a printer needs it closed.
"""

import json
import sys
from math import radians
from pathlib import Path

# bpy first: as a Python package it is what makes the other two importable.
import bpy
import bmesh  # isort: skip
from mathutils import Matrix, Quaternion, Vector

# For the Scripting tab: the file saved by the app, and where to write (or
# None to only build the parts in the scene).
FILE = "barq-shell.json"
OUT = None

LAYOUT_GAP = 30.0


def solid(collection, shape):
    """One flat shape with holes, given its height."""
    curve = bpy.data.curves.new("shape", "CURVE")
    curve.dimensions = "2D"
    curve.fill_mode = "BOTH"
    curve.extrude = (shape["z1"] - shape["z0"]) / 2
    for path in [shape["outline"], *shape["holes"]]:
        spline = curve.splines.new("POLY")
        spline.points.add(len(path) - 1)
        for point, (x, y) in zip(spline.points, path):
            point.co = (x, y, 0, 1)
        spline.use_cyclic_u = True
    flat = bpy.data.objects.new("shape", curve)
    collection.objects.link(flat)
    evaluated = flat.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = bpy.data.meshes.new_from_object(evaluated)
    bpy.data.objects.remove(flat)
    bpy.data.curves.remove(curve)

    # A curve's caps and sides don't share their points: join them.
    work = bmesh.new()
    work.from_mesh(mesh)
    bmesh.ops.remove_doubles(work, verts=work.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(work, faces=work.faces)
    bmesh.ops.translate(
        work, verts=work.verts, vec=(0, 0, (shape["z0"] + shape["z1"]) / 2)
    )
    work.to_mesh(mesh)
    work.free()
    built = bpy.data.objects.new("solid", mesh)
    collection.objects.link(built)
    return built


def part(collection, spec):
    """All of a part's shapes, joined into one closed body."""
    first, *others = [solid(collection, shape) for shape in spec["solids"]]
    first.name = first.data.name = spec["id"]
    for other in others:
        join = first.modifiers.new("join", "BOOLEAN")
        join.operation = "UNION"
        join.solver = "EXACT"
        join.object = other
    evaluated = first.evaluated_get(bpy.context.evaluated_depsgraph_get())
    joined = bpy.data.meshes.new_from_object(evaluated)
    joined.name = spec["id"]
    first.modifiers.clear()
    first.data = joined
    for other in others:
        bpy.data.objects.remove(other)
    tidy(joined)
    return first


def tidy(mesh):
    """Clears what a join leaves where two faces lay on each other.

    Slivers under a thousandth of a millimetre and edges without a face: the
    printer couldn't make them, but they stop the body from being closed.
    """
    work = bmesh.new()
    work.from_mesh(mesh)
    bmesh.ops.remove_doubles(work, verts=work.verts, dist=1e-3)
    bmesh.ops.dissolve_degenerate(work, edges=work.edges, dist=1e-3)
    loose = [edge for edge in work.edges if not edge.link_faces]
    bmesh.ops.delete(work, geom=loose, context="EDGES")
    bmesh.ops.recalc_face_normals(work, faces=work.faces)
    work.to_mesh(mesh)
    work.free()


def open_edges(built):
    work = bmesh.new()
    work.from_mesh(built.data)
    bad = [edge for edge in work.edges if not edge.is_manifold]
    for edge in bad[:5]:
        ends = " to ".join(
            "(" + ", ".join(f"{c:.3f}" for c in vert.co) + ")" for vert in edge.verts
        )
        print(f"  {built.name}: {len(edge.link_faces)} faces on {ends}")
    count = len(bad)
    volume = work.calc_volume()
    work.free()
    return count, volume


def paint(built, color):
    value = color.lstrip("#")
    srgb = [int(value[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    material = bpy.data.materials.get("BARQ") or bpy.data.materials.new("BARQ")
    material.diffuse_color = (*linear, 1)
    material.use_nodes = True
    surface = material.node_tree.nodes.get("Principled BSDF")
    if surface:
        surface.inputs["Base Color"].default_value = (*linear, 1)
        surface.inputs["Roughness"].default_value = 0.55
    built.data.materials.append(material)


def select_only(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for built in objects:
        built.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def look_at(objects):
    """Points every 3D view at the parts: a new one starts inside them."""
    bpy.context.view_layer.update()
    corners = [
        made.matrix_world @ Vector(corner)
        for made in objects
        for corner in made.bound_box
    ]
    low = Vector(min(corner[axis] for corner in corners) for axis in range(3))
    high = Vector(max(corner[axis] for corner in corners) for axis in range(3))
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != "VIEW_3D":
                continue
            view = area.spaces.active
            # In millimetres: Blender's own far limit would cut a part off.
            view.clip_start = 1
            view.clip_end = 20_000
            region = view.region_3d
            region.view_perspective = "PERSP"
            region.view_location = (low + high) / 2
            region.view_rotation = Quaternion((1, 0, 0), radians(35))
            region.view_distance = (high - low).length


def build(file, out):
    data = json.loads(Path(file).read_text(encoding="utf-8"))
    if data.get("kind") != "barq-shell" or data.get("version") != 1:
        raise SystemExit(f"{file} is not a BARQ shell file of version 1")

    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 0.001
    scene.unit_settings.length_unit = "MILLIMETERS"
    old = bpy.data.collections.get("BARQ shell")
    first = old is None
    if old:
        for built in list(old.objects):
            bpy.data.objects.remove(built)
        bpy.data.collections.remove(old)
    collection = bpy.data.collections.new("BARQ shell")
    scene.collection.children.link(collection)

    built = {}
    for spec in data["parts"]:
        made = part(collection, spec)
        paint(made, data["color"])
        count, volume = open_edges(made)
        print(f"{spec['id']}: {volume / 1000:.1f} cm3, {count} open edges")
        if count or volume <= 0:
            raise SystemExit(f"{spec['id']} isn't a closed body: don't print it")
        built[spec["id"]] = made

    if out:
        folder = Path(out)
        folder.mkdir(parents=True, exist_ok=True)
        for name, made in built.items():
            select_only([made])
            bpy.ops.wm.stl_export(
                filepath=str(folder / f"{name}.stl"),
                export_selected_objects=True,
                apply_modifiers=True,
                global_scale=1.0,
                use_scene_unit=False,
            )

        # The assembled blaster, in metres, as glTF wants.
        inside = []
        for spec in data["parts"]:
            if not spec["placement"]:
                continue
            m = spec["placement"]
            rows = [[m[4 * column + row] for column in range(4)] for row in range(4)]
            made = built[spec["id"]]
            made.matrix_world = Matrix.Scale(0.001, 4) @ Matrix(rows)
            inside.append(made)
        select_only(inside)
        bpy.ops.export_scene.gltf(
            filepath=str(folder / "blaster.glb"),
            export_format="GLB",
            use_selection=True,
            export_apply=True,
            # Our y is already up, as in glTF.
            export_yup=False,
        )
        print(f"Written to {folder.resolve()}")

    # Leave them side by side, lying as they print.
    x = 0.0
    for made in built.values():
        made.matrix_world = Matrix.Identity(4)
        left = min(corner[0] for corner in made.bound_box)
        right = max(corner[0] for corner in made.bound_box)
        made.location.x = x - left
        x += right - left + LAYOUT_GAP
    # Built again in the same scene, the view stays where the person left it.
    if first:
        look_at(built.values())
    if out:
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(out).resolve() / "barq-shell.blend"))


if __name__ == "__main__":
    given = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    if bpy.app.background and len(given) >= 1:
        # Without Blender's own cube, lamp and camera. Never in the Scripting
        # tab: that scene is the person's.
        if not bpy.data.filepath:
            bpy.ops.wm.read_homefile(use_empty=True, use_factory_startup=True)
        build(given[0], given[1] if len(given) > 1 else "out")
    else:
        build(FILE, OUT)
