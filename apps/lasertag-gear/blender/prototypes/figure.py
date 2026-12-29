"""A shop dummy to dress: 1.75 m, front to +x, its right hand at +z (mm)."""

from math import copysign, cos, pi, sin, sqrt

import bmesh
from mathutils import Matrix, Vector

import kit as k

HIP = 880
POWER = 2.3
# Height above the hip, half the width, half the depth.
SHAPE = [
    (0, 160, 108), (80, 160, 106), (170, 150, 100), (300, 170, 114), (400, 184, 121), (470, 190, 116),
    (520, 186, 102), (560, 160, 84), (590, 116, 70), (615, 70, 60), (640, 55, 56), (720, 51, 53),
]  # fmt: skip


def girth(y):
    """(half width, half depth) at a height above the hip, without corners."""
    rows = SHAPE
    y = min(max(y, rows[0][0]), rows[-1][0])
    i = max(j for j in range(len(rows) - 1) if rows[j][0] <= y)
    a, b = rows[i], rows[i + 1]
    before, after = rows[max(i - 1, 0)], rows[min(i + 2, len(rows) - 1)]
    span = b[0] - a[0]
    t = (y - a[0]) / span

    def bend(c):
        m0 = (b[c] - before[c]) / ((b[0] - before[0]) or 1) * span
        m1 = (after[c] - a[c]) / ((after[0] - a[0]) or 1) * span
        return (
            (2 * t**3 - 3 * t**2 + 1) * a[c] + (t**3 - 2 * t**2 + t) * m0
            + (3 * t**2 - 2 * t**3) * b[c] + (t**3 - t**2) * m1
        )  # fmt: skip

    return bend(1), bend(2)


def ring(a, b, steps=96):
    path = []
    for i in range(steps):
        t = 2 * pi * i / steps
        c, s = cos(t), sin(t)
        path.append((copysign(b * abs(c) ** (2 / POWER), c), copysign(a * abs(s) ** (2 / POWER), s)))
    return path


def trunk(name, grow, low, high, step=12):
    """The body between two heights, `grow` mm fatter all round."""
    n = max(2, round((high - low) / step))
    rows = []
    for i in range(n + 1):
        y = low + (high - low) * i / n
        a, b = girth(y)
        rows.append((ring(a + grow, b + grow), y))
    return k.move(k.loft(name, rows), k.AXES["y"])


def surface(y, z, grow=0.0):
    """How far forward the chest is at a height and a sideways place."""
    a, b = girth(y)
    a, b = a + grow, b + grow
    return b * max(0.0, 1 - (abs(z) / a) ** POWER) ** (1 / POWER)


def drape(made, grow, back=False):
    """Lays a flat shape (x sideways, y up, z its thickness) on the chest."""
    work = bmesh.new()
    work.from_mesh(made.data)
    bmesh.ops.triangulate(work, faces=work.faces)
    for _ in range(6):
        long = [e for e in work.edges if e.calc_length() > 9]
        if not long:
            break
        bmesh.ops.subdivide_edges(work, edges=long, cuts=1)
        bmesh.ops.triangulate(work, faces=work.faces)
    side = -1 if back else 1
    for vert in work.verts:
        x, y, z = vert.co
        vert.co = (side * (surface(y, x, grow) + z), y, -side * x)
    bmesh.ops.recalc_face_normals(work, faces=work.faces)
    work.to_mesh(made.data)
    work.free()
    return made


def limb(name, a, b, r0, r1):
    """A tapered arm or leg with round ends."""
    a, b = Vector(a), Vector(b)
    length = (b - a).length
    arc = [pi / 2 * i / 8 for i in range(9)]
    profile = [(r0 * sin(t), -r0 * cos(t)) for t in arc] + [(r1 * cos(t), length + r1 * sin(t)) for t in arc]
    profile[0], profile[-1] = (0, -r0), (0, length + r1)
    made = k.revolve(name, profile, steps=32)
    turn = (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()
    return k.move(made, Matrix.Translation(a) @ turn)


def bend(a, c, first, second, towards):
    """Where an elbow or a knee is, between two ends."""
    a, c = Vector(a), Vector(c)
    line = c - a
    d = min(line.length, first + second - 1)
    along = (first**2 - second**2 + d**2) / (2 * d)
    out = sqrt(max(0.0, first**2 - along**2))
    axis = line.normalized()
    side = Vector(towards) - axis * Vector(towards).dot(axis)
    return a + axis * along + side.normalized() * out


def head(hip):
    ball = k.revolve("head", [(0, -118)] + [(80 * cos(t), 118 * sin(t)) for t in (-pi / 2 + pi * i / 24 for i in range(1, 24))] + [(0, 118)])
    return k.move(ball, k.at(12, hip + 798, 0) @ k.AXES["y"] @ Matrix.Diagonal((1.18, 1, 1, 1)))


def bust(skin):
    """Trunk and head only, on a shop's pole."""
    parts = [trunk("body", 0, 0, 720), head(0)]
    k.minus(parts[0], k.rod("pole hole", 14, -5, 40, "y"))
    pole = k.paint(k.rod("pole", 13, -420, 38, "y"), k.steel())
    foot = k.paint(k.rod("foot", 150, -434, -420, "y", edge=5), k.dark())
    return [*(k.smooth(k.paint(p, skin), 50) for p in parts), k.smooth(pole), k.smooth(foot)]


def person(skin, trousers, hip=HIP, shirt=None, right=(330, 1190, 95), left=(430, 1130, -20), feet=((60, 105), (-90, -95))):
    """A whole one. Hands and feet are where they should end, in mm."""
    drop = hip - HIP
    right, left = (Vector((x, y + drop, z)) for x, y, z in (right, left))
    parts = [k.move(trunk("body", 0, -40, 720), k.at(0, hip, 0)), head(hip)]
    legs = []
    for side, hand, (fx, fz) in ((1, right, feet[0]), (-1, left, feet[1])):
        shoulder = Vector((0, hip + 525, side * 172))
        elbow = bend(shoulder, hand, 285, 265, (-0.3, -1, side * 0.75))
        parts += [limb("arm", shoulder, elbow, 50, 40), limb("forearm", elbow, hand, 40, 29), limb("hand", hand, hand + Vector((26, -4, 0)), 36, 32)]
        top, ankle = Vector((0, hip - 10, side * 82)), Vector((fx, 85, fz))
        knee = bend(top, ankle, 425, 400, (1, 0.1, side * 0.25))
        legs += [limb("thigh", top, knee, 82, 58), limb("shin", knee, ankle, 56, 40)]
        shoe = k.pillow("shoe", k.rect(-75, -46, 185, 46, 42), 0, 84, 26)
        legs.append(k.move(shoe, k.at(fx, 0, fz) @ k.AXES["y"]))
    for made in parts:
        dressed = shirt and k.plain(made) in ("body", "arm")
        k.smooth(k.paint(made, shirt if dressed else skin), 50)
    for made in legs:
        k.smooth(k.paint(made, trousers), 50)
    return parts + legs
