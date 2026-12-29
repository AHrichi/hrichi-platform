"""The vest's cloth pieces: every size in one place, in millimetres.

x runs out from the vest's middle line, y down from the top of the shoulder.
Only one half is drawn: the other is its mirror image.
"""

from itertools import combinations
from math import atan2, ceil, cos, degrees, hypot, pi, sin

# The body panels. The 3D model of the vest uses the same numbers.
NECK = (105, 0)  # the neck's edge at the top of the shoulder
TIP = (190, 28)  # the arm's edge at the top of the shoulder
NECK_FRONT, NECK_BACK = 170, 40  # how deep the neck goes at the middle
ARM = (160, 170)  # the armhole's narrowest point
SIDE, SIDE_FROM = 180, 260
HEM, CORNER = 500, 40
# The shoulder seam lies behind the top, so no pod sits on it. It is slanted:
# a parallel seam would meet the neck's edge in a sharp point.
SEAM_NECK, SEAM_ARM = 28, 66
SEAM = 12  # cloth beyond a seam
POCKET_SEAM = 10
BINDING = 10  # as folded over an edge
LINING_IN = 12  # the lining stops this far inside the cut edge

# Where things go on the panels.
POD, PATCH = 68, 80  # a pod's width, and the square of cloth behind it
CHEST, BACK, SHOULDER_OUT = 235, 200, 148
STRAPS, WEBBING = (290, 430), 25
STRAP_IN = 60  # the straps start this far in from the back's edge
STRAP, LOOP, KEEPER = 500, 80, 70  # lengths to cut
TAB = (50, 20)  # hook-and-loop that holds the lining

# A pod is clamped through the cloth. The printed ring is the stencil for the
# holes; places are from the pod's middle.
CABLE_HOLE, SCREW_HOLE = 14, 3.5
SCREWS = [(x, y) for x in (-7, 7) for y in (-10, 10)]

# The yellow bolt, seen from the front: x > 0 is the wearer's left.
BOLT = [
    (128, 166.5),
    (84, 166.5),
    (50, 206.5),
    (-60, 206.5),
    (-116, 356.5),
    (-50, 264.5),
    (60, 264.5),
]

# The pockets: a box of cloth, 25 mm deep, with a flap.
POCKET_W, POCKET_H, POCKET_D = 150, 95, 25
POCKET_FROM, POCKET_IN = 375, 5
POCKET_HEM = 25
# A full pocket stands 25 mm off the vest and an empty one lies flat, so the
# flap is long and the pocket has two rows of soft tape for its one hook strip.
FLAP_W, FLAP_H = 156, 70
FLAP_AT = POCKET_FROM - 10
CLOSER = (120, 20)
CLOSER_FLAP, CLOSER_POCKET = 5, 15  # from the flap's lower edge, the mouth

# The electronics box lies in the wearer's left pocket and the power bank in
# the right one. Behind each, the cables pass through an opening in the cloth.
OPENING, OPENING_AT, OPENING_PATCH = (30, 15), (30, 425), (50, 35)


def add(p, d, k=1.0):
    return (p[0] + d[0] * k, p[1] + d[1] * k)


def unit(d):
    size = hypot(*d)
    return (d[0] / size, d[1] / size)


ALONG = unit((TIP[0] - NECK[0], TIP[1] - NECK[1]))  # the top of the shoulder
DOWN = (-ALONG[1], ALONG[0])  # square to it, down the body
SLOPE = degrees(atan2(ALONG[1], ALONG[0]))


def bezier(a, b, c, d, steps=80):
    points = []
    for i in range(steps + 1):
        t = i / steps
        s = 1 - t
        k = (s**3, 3 * s * s * t, 3 * s * t * t, t**3)
        points.append(
            tuple(sum(w * p[axis] for w, p in zip(k, (a, b, c, d))) for axis in (0, 1))
        )
    return points


def length(path):
    return sum(hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(path, path[1:]))


def at(path, distance):
    """The point that far along a path, and the way the path goes there."""
    for a, b in zip(path, path[1:]):
        step = hypot(b[0] - a[0], b[1] - a[1])
        if step and distance <= step:
            way = ((b[0] - a[0]) / step, (b[1] - a[1]) / step)
            return add(a, way, distance), way
        distance -= step
    a, b = path[-2:]
    return b, unit((b[0] - a[0], b[1] - a[1]))


def cut(path, distance):
    """The path up to a distance, and the rest."""
    done, before = 0.0, [path[0]]
    for i, (a, b) in enumerate(zip(path, path[1:])):
        step = hypot(b[0] - a[0], b[1] - a[1])
        if done + step >= distance:
            point = add(a, unit((b[0] - a[0], b[1] - a[1])), distance - done)
            return before + [point], [point] + path[i + 1 :]
        done += step
        before.append(b)
    return before, [path[-1]]


def mirror(p):
    """Over the top of the shoulder: from the back's panel to the front's."""
    d = (p[0] - NECK[0], p[1] - NECK[1])
    k = 2 * (d[0] * ALONG[0] + d[1] * ALONG[1])
    return (NECK[0] + ALONG[0] * k - d[0], NECK[1] + ALONG[1] * k - d[1])


def inset(path, by):
    """The same path, moved to its right-hand side as it is walked."""
    moved = []
    for i, p in enumerate(path):
        a, b = path[max(i - 1, 0)], path[min(i + 1, len(path) - 1)]
        way = unit((b[0] - a[0], b[1] - a[1]))
        # y points down, so the right-hand side is (-y, x).
        moved.append((p[0] - way[1] * by, p[1] + way[0] * by))
    return moved


def neck_edge(depth):
    """From the shoulder's top to the middle line."""
    reach = 0.62 * depth if depth > 100 else 0.55 * depth
    return bezier(
        NECK, add(NECK, DOWN, reach), (0.6 * NECK[0], depth), (0, depth), 160
    )


def arm_edge():
    """From the shoulder's top round the armhole, down the side, to the hem."""
    path = bezier(TIP, add(TIP, DOWN, 50), (ARM[0], 120), ARM)
    path += bezier(ARM, (ARM[0], 205), (SIDE, 225), (SIDE, SIDE_FROM))[1:]
    path += [(SIDE, HEM - CORNER)]
    for i in range(1, 25):
        turn = i / 24 * pi / 2
        path.append(
            (SIDE - CORNER * (1 - cos(turn)), HEM - CORNER + CORNER * sin(turn))
        )
    return path + [(0, HEM)]


def panels():
    """Each panel's neck edge, seam and outer edge, walked from the middle of
    the neck round to the middle of the hem."""
    back_neck, back_arm = neck_edge(NECK_BACK), arm_edge()
    neck_top, neck_rest = cut(back_neck, SEAM_NECK)
    arm_top, arm_rest = cut(back_arm, SEAM_ARM)
    back = {
        "neck": neck_rest[::-1],
        "seam": [neck_rest[0], arm_rest[0]],
        "outer": arm_rest,
    }
    front = {
        "neck": neck_edge(NECK_FRONT)[::-1] + [mirror(p) for p in neck_top][1:],
        "seam": [mirror(neck_top[-1]), mirror(arm_top[-1])],
        "outer": [mirror(p) for p in arm_top][::-1] + arm_edge()[1:],
    }
    return front, back


def beyond(seam, by):
    """The seam's cut edge: the seam moved away from the panel."""
    way = unit((seam[1][0] - seam[0][0], seam[1][1] - seam[0][1]))
    out = (way[1], -way[0])
    return [add(seam[0], out, by), add(seam[1], out, by)]


def outline(panel):
    """The line to cut the strong cloth along."""
    return panel["neck"] + beyond(panel["seam"], SEAM) + panel["outer"]


def whole(half):
    """Both halves of a panel or its lining, in one line."""
    return half + [(-x, y) for x, y in half[::-1]]


def lining(panel):
    """The line to cut the lining along: inside the binding, whole at the seam."""
    neck, outer = inset(panel["neck"], LINING_IN), inset(panel["outer"], LINING_IN)
    neck[0], outer[-1] = (0, neck[0][1]), (0, outer[-1][1])
    seam = beyond(panel["seam"], SEAM)
    way = unit((seam[1][0] - seam[0][0], seam[1][1] - seam[0][1]))
    ends = [add(seam[0], way, LINING_IN), add(seam[1], way, -LINING_IN)]
    return neck + ends + outer


def edge_at(path, y):
    """How far out an edge is at a height, below the shoulder."""
    for a, b in reversed(list(zip(path, path[1:]))):
        if a[1] <= y <= b[1] and b[1] > a[1]:
            return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])
    raise ValueError(f"the edge never passes {y} mm")


def tabs(panel, neck, sides, hem):
    """Centres and directions of the strips that hold the lining: along the
    neck (shares of it, from the middle), down the side (y) and the hem (x)."""
    found = []
    round_neck = inset(panel["neck"], LINING_IN + TAB[1] / 2)
    for share in neck:
        point, way = at(round_neck, length(round_neck) * share)
        found.append((point, degrees(atan2(way[1], way[0]))))
    down = inset(panel["outer"], LINING_IN + TAB[1] / 2)
    half = TAB[0] / 2
    for y in sides:
        # A straight strip takes the way of the edge over its whole length.
        lean = edge_at(down, y + half) - edge_at(down, y - half)
        found.append(((edge_at(down, y), y), degrees(atan2(TAB[0], lean))))
    found += [((x, HEM - LINING_IN - TAB[1] / 2), 0) for x in hem]
    return found


FRONT, BACK_PANEL = panels()
# Clear of the pods, of the straps at 290 and 430, and of the hem's corner.
FRONT_TABS = tabs(FRONT, (0.3, 0.62), (95, 215, 350), (110, 40))
BACK_TABS = tabs(BACK_PANEL, (0.32,), (125, 215, 350), (110, 40))
SHOULDER_POD = add(NECK, ALONG, (SHOULDER_OUT - NECK[0]) / ALONG[0])

# The cables, between cloth and lining and clear of the hook strips: from the
# box's opening to each pod. x > 0 is the wearer's left. The back pod's cable
# crosses the left shoulder, through the gap in that pod's foam. Each needs more
# than its way: for the pod, a loose bend, and the plug inside the box.
CABLE_MORE = 200
CABLES = {
    "chest": [(30, 425), (34, 370), (33, 330), (22, 290), (0, CHEST)],
    "left": [
        (30, 425), (52, 365), (78, 300), (91, 250), (102, 205), (120, 140), (126, 95),
        (134, 55), SHOULDER_POD,
    ],
    "right": [
        (30, 425), (10, 372), (-34, 336), (-72, 300), (-88, 250), (-102, 205),
        (-120, 140), (-126, 95), (-134, 55), (-SHOULDER_POD[0], SHOULDER_POD[1]),
    ],
    "over": [
        (30, 425), (43, 365), (68, 300), (81, 250), (92, 205), (111, 140), (117, 95),
        (127, 55), add(SHOULDER_POD, ALONG, -6), (157, -31),
    ],
    "power": [(-30, 425), (0, 437), (30, 425)],
}
CABLES["back"] = [
    mirror(CABLES["over"][-1]), (120, 98), (84, 130), (36, 146), (8, 166), (0, BACK),
]


def smooth(points, steps=12):
    """A soft curve through every point."""
    ends = [points[0], *points, points[-1]]
    path = [points[0]]
    for a, b, c, d in zip(ends, ends[1:], ends[2:], ends[3:]):
        for i in range(1, steps + 1):
            t = i / steps
            path.append(
                tuple(
                    0.5
                    * (
                        2 * b[k]
                        + (c[k] - a[k]) * t
                        + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t
                        + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t**3
                    )
                    for k in (0, 1)
                )
            )
    return path


def loop(cable, y, beside=0):
    """A loop's middle and the way its elastic runs: across the cable at that
    height, or beside it when the loop holds two."""
    path = smooth(CABLES[cable])
    a, b = next((a, b) for a, b in zip(path, path[1:]) if (a[1] - y) * (b[1] - y) <= 0)
    share = (y - a[1]) / (b[1] - a[1])
    middle = (a[0] + (b[0] - a[0]) * share + beside, y)
    return middle, degrees(atan2(b[1] - a[1], b[0] - a[0])) + 90


def cable_to_cut(*names):
    """Its way, and what it needs at both ends."""
    way = sum(length(smooth(CABLES[name])) for name in names)
    return ceil((way + CABLE_MORE) / 50) * 50


# Loops of elastic hold the cables: some on both sides of the front, the others
# only where the wearer's left is.
LOOP_ELASTIC = (50, 25)
SIDE_LOOPS = [loop("left", 300, -5), loop("left", 250, -5), loop("left", 170, -2)]
CHEST_LOOP = loop("chest", 332)
BACK_LOOPS = [loop("back", 122), loop("back", 140)]
LOOPS = 2 * len(SIDE_LOOPS) + 1 + len(BACK_LOOPS)



def corners(middle, size, angle):
    """The four corners of a turned rectangle."""
    a = angle * pi / 180
    wide, high = size[0] / 2, size[1] / 2
    return [
        (middle[0] + x * cos(a) - y * sin(a), middle[1] + x * sin(a) + y * cos(a))
        for x, y in ((-wide, -high), (wide, -high), (wide, high), (-wide, high))
    ]


def free(one, other):
    """The free room between two rectangles. Below 0, they overlap."""
    room = []
    for shape in (one, other):
        for a, b in zip(shape, shape[1:] + shape[:1]):
            way = unit((b[1] - a[1], a[0] - b[0]))
            p, q = ([x * way[0] + y * way[1] for x, y in each] for each in (one, other))
            room.append(max(min(q) - max(p), min(p) - max(q)))
    return max(room)


def sewn_inside():
    """All that is sewn on the inside of each panel, by name."""
    patch, opening = (PATCH, PATCH), (OPENING_AT, OPENING_PATCH, 0)
    front = {"chest patch": ((0, CHEST), patch, 0), "opening": opening}
    front["shoulder patch"] = (SHOULDER_POD, patch, SLOPE)
    front["chest loop"] = (CHEST_LOOP[0], LOOP_ELASTIC, CHEST_LOOP[1])
    back = {"back patch": ((0, BACK), patch, 0)}
    for panel, strips, held in ((front, FRONT_TABS, SIDE_LOOPS), (back, BACK_TABS, BACK_LOOPS)):
        panel.update({f"hook strip {i}": (p, TAB, a) for i, (p, a) in enumerate(strips, 1)})
        panel.update({f"cable loop {i}": (p, LOOP_ELASTIC, a) for i, (p, a) in enumerate(held, 1)})
    return {"front": front, "back": back}


# What the edges take, for a whole vest.
NECK_ROUND = 2 * (length(FRONT["neck"]) + length(BACK_PANEL["neck"]))
OUTER_ROUND = 2 * (length(FRONT["outer"]) + length(BACK_PANEL["outer"]))


def pocket():
    """Flat, before folding: a square is cut out of both lower corners."""
    half = POCKET_W / 2 + POCKET_D + POCKET_SEAM
    low = POCKET_H + POCKET_D + POCKET_SEAM
    return [
        (-half, -POCKET_HEM),
        (half, -POCKET_HEM),
        (half, low - POCKET_D),
        (half - POCKET_D, low - POCKET_D),
        (half - POCKET_D, low),
        (-half + POCKET_D, low),
        (-half + POCKET_D, low - POCKET_D),
        (-half, low - POCKET_D),
    ]


def flap():
    """Folded in half along its middle: the fold is the flap's lower edge."""
    half = FLAP_W / 2 + POCKET_SEAM
    tall = FLAP_H + POCKET_SEAM
    return [(-half, -tall), (half, -tall), (half, tall), (-half, tall)]


def box(path):
    xs, ys = [p[0] for p in path], [p[1] for p in path]
    return min(xs), min(ys), max(xs), max(ys)


if __name__ == "__main__":
    for name, panel in (("front", FRONT), ("back", BACK_PANEL)):
        x0, y0, x1, y1 = box(outline(panel))
        print(f"{name}: {2 * x1:.0f} x {y1 - y0:.0f} mm, seam {length(panel['seam']):.1f}")
    middle = [(a + b) / 2 for a, b in zip(*FRONT["seam"])]
    way = unit([b - a for a, b in zip(*FRONT["seam"])])
    off = (SHOULDER_POD[0] - middle[0], SHOULDER_POD[1] - middle[1])
    print(f"shoulder pod's middle to the seam: {abs(off[0] * way[1] - off[1] * way[0]):.1f} mm")
    print(f"strap at the top: {hypot(TIP[0] - NECK[0], TIP[1] - NECK[1]):.1f} mm wide")
    print(f"neck {NECK_ROUND:.0f} mm round, outer edge {OUTER_ROUND:.0f} mm")
    for names in (("chest",), ("left",), ("right",), ("over", "back")):
        print(f"cable {names[-1]}: cut {cable_to_cut(*names)} mm")
    for name, pieces in sewn_inside().items():
        rooms = [
            (free(corners(*pieces[a]), corners(*pieces[b])), a, b)
            for a, b in combinations(pieces, 2)
        ]
        room, a, b = min(rooms)
        state = "OVERLAP" if room < -0.05 else "nothing overlaps"
        print(f"{name}, inside: {state}, least room {room:.1f} mm between {a} and {b}")
