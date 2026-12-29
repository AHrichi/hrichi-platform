"""The receiver: a small box for the bare board that hears every vest.

It stays plugged into the counter's computer. Three printed parts, no screws:
the lid presses into the base. Sizes in millimetres, the board's own middle
at x = 0, its sockets towards +x.
"""

from math import pi

import blaster
import kit as k
from kit import at, block, minus, plus

LONG, WIDE, TALL, WALL = 74, 36, 23, 2.0
FLOOR = 11.4


def printed():
    # Drawn flat (x, z) and turned up, so the base prints as it stands.
    plan = k.rect(-LONG / 2, -WIDE / 2, LONG / 2, WIDE / 2, 7)
    base = k.pillow("receiver-base", plan, 0, TALL, 0)
    minus(base, k.pillow("room", plan, WALL, TALL + 1, 0, inset=WALL))
    # Two steps the board's ends rest on, above its pins.
    room = k.pillow("room", plan, 0, TALL, 0, inset=WALL - 0.4)
    for x, wide in ((-33.5, 6), (33.5, 6)):
        step = k.both(block("step", (x, 0, (WALL + FLOOR) / 2 - 0.2), (wide, 60, FLOOR - WALL + 0.4), r=0.5), room, keep=True)
        plus(base, step)
    k.drop(room)
    for y in (-5.5, 5.5):
        minus(base, block("socket", (LONG / 2, y, FLOOR + 3.2), (12, 10.4, 5.6), r=1))
    for i in range(5):
        for side in (-1, 1):
            minus(base, block("air", (-16 + 8 * i, side * WIDE / 2, 13), (3, 8, 11), r=1.4))
    lip = k.pillow("lip", plan, TALL - 3, TALL + 1, 0, inset=WALL + 0.2)
    minus(lip, k.pillow("room", plan, TALL - 4, TALL + 2, 0, inset=WALL + 1.6))
    top = k.pillow("receiver-lid", plan, TALL - 6, TALL + 5, 4.5)
    top = k.both(top, block("upper", (0, 0, TALL + 20), (300, 300, 40)))
    top.name = top.data.name = "receiver-lid"
    minus(top, k.pillow("room", plan, TALL - 2, TALL + 2.8, 0, inset=WALL + 1.6))
    plus(top, lip)
    hole = k.bolt(0.42, (-14, 0))
    minus(top, k.prism("light", hole, TALL, TALL + 8))
    light = k.prism("receiver-light", k.shift(hole, 0.25), TALL + 2.4, TALL + 5)
    plus(light, k.prism("lip", k.shift(hole, -1.8), TALL + 1.4, TALL + 2.7))
    face = at(20, 0, TALL + 5)
    minus(top, k.logo("name", 7, 1.0, face))
    ink = k.paint(k.logo("ink", 7, 0.2, at(20, 0, TALL + 4.62)), k.dark())
    return [base, top, light], ink


def board():
    parts = blaster.board(0, 0)
    for made in parts:
        k.move(made, at(0, 0, FLOOR + 0.8) @ k.Matrix.Rotation(pi / 2, 4, "X"))
    return parts


def dressed():
    (base, top, light), ink = printed()
    k.paint(base, k.dark())
    k.paint(top, k.plastic())
    k.paint(light, k.clear(k.CYAN, 1.5))
    return [k.smooth(p) for p in (base, top, light, ink)]


def cable(points):
    """A USB cable from the socket at the right, with its plug."""
    plug = k.paint(block("plug", (48, -5.5, FLOOR + 3.2), (24, 11, 7), r=2, edge=1.5), k.dark())
    return [k.smooth(plug), k.wire("usb cable", [(58, -5.5, FLOOR + 3.2), *points], 1.9, k.dark())]


UP = k.Matrix.Rotation(-pi / 2, 4, "X")


def build(out, quality):
    k.start()
    (base, top, light), ink = printed()
    for made, turn in ((base, None), (top, k.Matrix.Rotation(pi, 4, "X")), (light, None)):
        k.printable(made, out / "print" / "receiver", turn)
    inside = board()
    for thing in inside:
        for made in (base, top, light):
            shared = k.clash(thing, made)
            if shared > 1:
                print(f"CLASH {thing.name} and {made.name}: {shared:.0f} mm3")
    k.drop(base, top, light, ink)

    k.studio(0.26, watts=1.0)
    whole = dressed() + cable([(75, -5.5, 12), (95, -18, 2.2), (150, -10, 2), (260, 60, 2)])
    k.root("Receiver", whole, k.spot(-0.052, 0.012, 0, turn=-24) @ UP)
    base, top, light, ink = dressed()
    apart = [base, *inside]
    for made in inside:
        k.smooth(made)
    for made in (top, light, ink):
        k.move(made, at(0, 0, 34))
    k.root("Receiver open", [*apart, top, light, ink], k.spot(0.066, 0.008, 0, turn=-24) @ UP)
    k.camera((0.0, -0.52, 0.30), (0.006, 0, 0.026), lens=68)
    k.render(out / "receiver.png", *quality)
    k.keep(out / "4-receiver.blend")
