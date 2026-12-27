"""Checks the Blender file that barq_shell.py saves, the one a person opens.

    blender --background --python check_shell.py -- barq-shell.json out
    python check_shell.py barq-shell.json out       (with `pip install bpy`)

It holds the shell's parts and nothing else, and opens looking at all of them.
"""

import json
import sys
from pathlib import Path

import bpy  # isort: skip
from mathutils import Matrix, Vector


def problems(file, out):
    parts = json.loads(Path(file).read_text(encoding="utf-8"))["parts"]
    bpy.ops.wm.open_mainfile(filepath=str(Path(out).resolve() / "barq-shell.blend"))

    wanted = sorted(spec["id"] for spec in parts)
    found = sorted(thing.name for thing in bpy.data.objects)
    if found != wanted:
        yield f"holds {found}, not {wanted}"

    corners = [
        thing.matrix_world @ Vector(corner)
        for thing in bpy.data.objects
        if thing.name in wanted
        for corner in thing.bound_box
    ]
    views = [
        (screen.name, area.spaces.active)
        for screen in bpy.data.screens
        for area in screen.areas
        if area.type == "VIEW_3D"
    ]
    if not views:
        yield "has no 3D view to open on"
    for name, view in views:
        # Blender works out its own view matrix when it draws, and nothing is
        # drawn here. From the eye, a point in front has a negative z. The view
        # is 72 mm wide behind its lens; a wide window is half as high.
        region = view.region_3d
        eye = (
            Matrix.Translation(region.view_location)
            @ region.view_rotation.to_matrix().to_4x4()
            @ Matrix.Translation((0, 0, region.view_distance))
        ).inverted()
        for corner in corners:
            x, y, z = eye @ corner
            wide = -z * 36 / view.lens
            near, far = view.clip_start < -z, -z < view.clip_end
            if not (near and far and abs(x) < wide and abs(y) < wide / 2):
                yield f"{name}: doesn't show every part"
                break


if __name__ == "__main__":
    given = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    wrong = list(problems(given[0], given[1]))
    for line in wrong:
        print("barq-shell.blend", line)
    if wrong:
        # Blender itself would end with 0 after an error in a script.
        sys.exit(1)
    print("barq-shell.blend holds the parts and opens on them")
