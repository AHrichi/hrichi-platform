"""The movable arena: its pieces, and the app's own Starter plan standing.

`starter-arena.json` is written by the app's tests, so the drawing on the
Arena page and this one are the same. Sizes in metres here, z up; the plan's
y runs south, so it is turned over.
"""

import json
from math import ceil, pi, radians, sin
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

import kit as k

POLE, BAY, BRACE = 0.024, 2.5, 1.5
CANS_PER_POST = 3
CLOTH, INNER = "#2f3850", "#6b4bd1"


def pole(a, b, r=POLE, color="#c3c8cf"):
    a, b = Vector(a), Vector(b)
    made = k.revolve("pole", [(0, 0), (r, 0), (r, (b - a).length), (0, (b - a).length)], steps=16)
    k.move(made, Matrix.Translation(a) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4())
    return k.smooth(k.paint(made, k.look("Tube", color, rough=0.35, metal=0.9)))


def cloth(a, b, low, high, color=CLOTH, sag=0.018):
    """A tight sheet between two uprights, a little hollow in the middle."""
    a, b = Vector((*a, 0)), Vector((*b, 0))
    side = (b - a).cross(Vector((0, 0, 1))).normalized()
    nx, nz = max(4, round((b - a).length * 6)), 10
    points, faces = [], []
    for j in range(nz + 1):
        for i in range(nx + 1):
            u, w = i / nx, j / nz
            wave = sin(pi * u) * sin(pi * w) * sag + 0.004 * sin(23 * u + 5 * w) * sin(pi * w)
            points.append(a + (b - a) * u + Vector((0, 0, low + (high - low) * w)) + side * wave)
    for j in range(nz):
        for i in range(nx):
            n = j * (nx + 1) + i
            faces.append((n, n + 1, n + nx + 2, n + nx + 1))
    mesh = bpy.data.meshes.new("cloth")
    mesh.from_pydata(points, [], faces)
    made = k.obj("cloth", mesh)
    return k.smooth(k.paint(made, k.look("Cloth " + color, color, rough=0.95, grain=60)), 80)


def can(x, y, z=0.0, color="#2f7bff"):
    """20 litres of water: 20 kg, carried by its handle."""
    body = k.pillow("can", k.rect(x - 0.12, y - 0.15, x + 0.12, y + 0.15, 0.05), z, z + 0.36, 0.03)
    grip = k.pillow("grip", k.rect(x - 0.02, y - 0.09, x + 0.02, y + 0.07, 0.018), z + 0.35, z + 0.41, 0.012)
    cap = k.rod("cap", 0.025, z + 0.35, z + 0.40, centre=(x, y + 0.115), steps=24)
    return [k.smooth(k.paint(p, look)) for p, look in ((body, k.plastic(color)), (grip, k.plastic(color)), (cap, k.dark()))]


def base(x, y, turn=0.0, side=1):
    """A flat foot across a wall, held by a can."""
    flat = k.pillow("foot", k.rect(-0.05, -0.55, 0.05, 0.55, 0.02), 0, 0.012, 0)
    spin = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(turn, 4, "Z")
    parts = [k.paint(flat, k.look("Tube", "#c3c8cf"))]
    parts += can(0.0, 0.38 * side)
    for made in parts:
        k.move(made, spin)
    return parts


def wall(x, y, across, tall, color=INNER):
    """2 m of cloth on a frame, on its own feet; `across` runs along x."""
    end = (x + 2, y) if across else (x, y - 2)
    a, b = Vector((x, y, 0)), Vector((*end, 0))
    up = Vector((0, 0, tall))
    line = (b - a).normalized()
    a, b = a + line * 0.05, b - line * 0.05
    parts = [pole(a, a + up), pole(b, b + up), pole(a + up, b + up), pole(a + up * 0.03, b + up * 0.03)]
    parts.append(cloth(a.xy, b.xy, 0.06, tall, color))
    turn = 0 if across else pi / 2
    for way in (1, -1):
        mark = k.prism("mark", k.bolt(0.02), -0.003, 0.003)
        face = Matrix.Translation(((a + b) / 2 + Vector((0, 0, tall * 0.58)))) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(way * pi / 2, 4, "X")
        parts.append(k.paint(k.move(mark, face @ Matrix.Translation((0, 0, 0.026))), k.look("Mark", k.YELLOW, rough=0.7, glow=0.5)))
    return parts + base(*a.xy, turn, 1) + base(*b.xy, turn, -1)


def tower(x, y, tall, color=k.ORANGE):
    """A square metre as high as the walls, dark inside."""
    x0, y0, x1, y1 = x + 0.06, y - 0.94, x + 0.94, y - 0.06
    ring = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    parts = [pole((*p, 0), (*p, tall)) for p in ring]
    for p, q in zip(ring, ring[1:] + ring[:1]):
        parts += [pole((*p, tall), (*q, tall)), pole((*p, 0.07), (*q, 0.07)), cloth(p, q, 0.06, tall, CLOTH, 0.012)]
        middle, turn = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), k.atan2(q[1] - p[1], q[0] - p[0])
        mark = k.prism("mark", k.bolt(0.017), -0.003, 0.003)
        # On the cloth's outside, whose middle is a little hollow.
        out = Matrix.Translation((*middle, tall * 0.62)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(pi / 2, 4, "X")
        parts.append(k.paint(k.move(mark, out @ Matrix.Translation((0, 0, 0.022))), k.look("Mark " + color, color, rough=0.7, glow=0.5)))
    return parts + can(x + 0.5, y - 0.36) + can(x + 0.5, y - 0.66)


def low(x, y, colors=(k.ORANGE, k.YELLOW)):
    """Two drums to crouch behind."""
    parts = []
    for i, color in enumerate(colors):
        cx, cy = x + 0.29 + 0.42 * i, y - 0.32 - 0.36 * i
        shape = [(0, 0), (0.27, 0), (0.285, 0.02)]
        for z in (0.29, 0.58):
            shape += [(0.285, z - 0.03), (0.297, z), (0.285, z + 0.03)]
        shape += [(0.285, 0.86), (0.27, 0.88), (0.262, 0.865), (0, 0.865)]
        parts.append(k.smooth(k.paint(k.move(k.revolve("drum", shape), k.at(cx, cy, 0)), k.plastic(color)), 25))
    return parts


def bay(a, b, tall, color=CLOTH):
    """One stretch of fence between two posts: rails and cloth."""
    a, b, up = Vector((*a, 0)), Vector((*b, 0)), Vector((0, 0, tall))
    return [pole(a + up, b + up), pole(a + up * 0.03, b + up * 0.03), cloth(a.xy, b.xy, 0.06, tall, color)]


def post(at, out, tall, cans=CANS_PER_POST):
    """A post, the brace behind it and the water that holds them."""
    at, out = Vector((*at, 0)), Vector((*out, 0)).normalized()
    foot, up = at + out * BRACE, Vector((0, 0, tall))
    parts = [pole(at, at + up), pole(at + up * 0.94, foot + Vector((0, 0, 0.05))), pole(at + Vector((0, 0, 0.03)), foot + Vector((0, 0, 0.03)))]
    line = out.cross(Vector((0, 0, 1)))
    for i in range(cans):
        spot = foot - out * 0.18 + line * (0.26 * (i - (cans - 1) / 2))
        turn = Matrix.Translation(spot) @ Matrix.Rotation(k.atan2(out.y, out.x) + pi / 2, 4, "Z")
        parts += [k.move(made, turn) for made in can(0, 0)]
    return parts


def starter():
    return json.loads((Path(__file__).parent / "starter-arena.json").read_text(encoding="utf-8"))


def fence(plan):
    """Round the plan, its doors left open."""
    wide, long, tall = plan["widthM"], plan["lengthM"], plan["wallM"]
    sides = {
        "n": ((0, 0), (wide, 0), (0, 1), wide), "s": ((0, -long), (wide, -long), (0, -1), wide),
        "w": ((0, 0), (0, -long), (-1, 0), long), "e": ((wide, 0), (wide, -long), (1, 0), long),
    }  # fmt: skip
    parts, posts = [], {}
    for name, (start, end, out, length) in sides.items():
        gaps = sorted((d["at"], d["at"] + 2) for d in plan["doors"] if d["side"] == name)
        runs, begin = [], 0
        for low_end, high_end in gaps:
            runs.append((begin, low_end))
            begin = high_end
        runs.append((begin, length))
        a, line = Vector(start), (Vector(end) - Vector(start)) / length
        for low_end, high_end in runs:
            if high_end - low_end < 0.1:
                continue
            count = ceil((high_end - low_end) / BAY)
            places = [a + line * (low_end + (high_end - low_end) * i / count) for i in range(count + 1)]
            for p, q in zip(places, places[1:]):
                parts += bay(p, q, tall)
            for p in places:
                key = (round(p.x, 2), round(p.y, 2))
                # A corner's one post leans both ways out.
                posts[key] = posts.get(key, Vector((0, 0))) + Vector(out)
    for place, out in posts.items():
        parts += post(place, out, tall)
    print(f"ARENA {len(posts)} posts")
    return parts


def floor_square(corner, color):
    x, y = corner["x"], -corner["y"]
    ring = [(x + 0.06, y - 1.94), (x + 1.94, y - 1.94), (x + 1.94, y - 0.06), (x + 0.06, y - 0.06)]
    tape = k.look("Tape " + color, color, rough=0.6, glow=0.6)
    parts = []
    for p, q in zip(ring, ring[1:] + ring[:1]):
        strip = k.prism("tape", k.rect_path(min(p[0], q[0]) - 0.03, min(p[1], q[1]) - 0.03, max(p[0], q[0]) + 0.03, max(p[1], q[1]) + 0.03), 0.001, 0.004)
        parts.append(k.paint(strip, tape))
    mark = k.prism("tape", k.bolt(0.022, (x + 1, y - 1)), 0.001, 0.004)
    return [*parts, k.paint(mark, tape)]


def standing(plan):
    """The whole plan. Returns its parts; its middle is not at zero."""
    parts = fence(plan)
    for piece in plan["pieces"]:
        x, y = piece["x"], -piece["y"]
        if piece["kind"] == "wall":
            parts += wall(x, y, piece["turn"] == "h", plan["wallM"])
        elif piece["kind"] == "tower":
            parts += tower(x, y, plan["wallM"])
        else:
            parts += low(x, y)
    return parts + floor_square(plan["red"], k.RED) + floor_square(plan["blue"], k.BLUE)


def ground(color="#b4aea2"):
    mesh = bpy.data.meshes.new("Ground")
    mesh.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)])
    return k.paint(k.obj("Ground", mesh), k.look("Ground", color, rough=0.95, grain=8))


def build(out, quality):
    import figure

    k.start("METERS")
    k.studio(3.6, back="#e3e6ea", watts=1.0)
    skin, trousers = k.look("Dummy", "#c9ced6", rough=0.75), k.look("Trousers", "#565e6c", rough=0.9)
    line_up = [
        ("Fence, 2.5 m", bay((-5.2, 0.4), (-2.7, 0.4), 2.2) + post((-5.2, 0.4), (0, 1), 2.2) + post((-2.7, 0.4), (0, 1), 2.2), -3.95),
        ("Wall, 2 m", wall(-1.75, 0.1, True, 2.2), -0.75),
        ("Tower, 1 m", tower(1.15, 0.5, 2.2), 1.65),
        ("Low cover", low(2.95, 0.4), 3.4),
    ]
    for text, parts, x in line_up:
        k.root(text, parts, scale=1)
        k.label(text, 0.26, Matrix.Translation((x * 0.84, -2.4, 0.13)) @ Matrix.Rotation(pi / 2, 4, "X"))
    k.root("1.75 m", figure.person(skin, trousers, right=(80, 800, 260), left=(80, 800, -260), feet=((20, 95), (-20, -95))), k.spot(4.75, -0.1, 0, turn=-75))
    k.label("1.75 m", 0.26, Matrix.Translation((4.75 * 0.84, -2.4, 0.13)) @ Matrix.Rotation(pi / 2, 4, "X"))
    k.camera((-0.05, -14.5, 3.4), (-0.05, 0, 0.95), lens=44)
    k.render(out / "arena-pieces.png", *quality)

    # The Starter plan, by day.
    k.start("METERS")
    plan = starter()
    counted = standing(plan)
    cans = sum(1 for p in counted if k.plain(p) == "can")
    print(f"ARENA {plan['widthM']} x {plan['lengthM']} m, {cans} cans of 20 kg, {sum(1 for p in counted if p.name.startswith('cloth'))} sheets")
    k.root("Starter", counted, Matrix.Translation((-5, 5, 0)), scale=1)
    ground()
    k.sky("#bcd4f0", 0.75)
    sun = bpy.data.lights.new("Sun", "SUN")
    sun.energy, sun.angle, sun.color = 4.2, radians(2), k.linear("#fff0d8")
    k.obj("Sun", sun).rotation_euler = (radians(48), radians(8), radians(38))
    k.camera((-9.8, -15.4, 13.8), (0.0, -0.95, 0.0), lens=36)
    k.render(out / "arena.png", *quality)
    k.keep(out / "6-arena.blend")
