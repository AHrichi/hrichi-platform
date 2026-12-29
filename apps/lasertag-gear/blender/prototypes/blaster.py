"""The blaster, second version: soft, chunky, held through a closed loop.

The rule of shell.ts holds: bright colours, tall for its length, a loop for
the hand, never the shape of a real weapon. Sizes in millimetres.
"""

from math import cos, pi, sin, sqrt

import kit as k
from kit import at, block, minus, plus, rod, tube

HALF, WALL, EDGE = 21.0, 2.4, 9.0
CASE = [(-8, -104, 20), (84, -104, 26), (190, 2, 24), (190, 78, 28), (6, 90, 22)]
HAND = [(27, -88, 12), (74, -88, 12), (104, -6, 12), (33, -6, 12)]
RIM = 5.0
LENS_Y = 44.0
POSTS = [(17, 76.5), (160, 72.5), (127, -52), (50, -96)]
BOLT_AT = (124, 39)
PANEL = [(26, 14, 8), (172, 14, 14), (172, 62, 14), (26, 70, 8)]
SUNK, RAISED = 1.0, 0.8
IN = HALF - WALL


def hand_hole(grow, reach):
    """The opening for the fingers, its rims rounded; `grow` adds the wall."""
    flat = HALF - RIM
    small = RIM - grow
    arc = [(RIM - small * cos(a), flat + small * sin(a)) for a in (pi / 2 * s / 6 for s in range(7))]
    side = [(-out, z) for out, z in arc] + [(-RIM, reach)]
    rings = [(k.outline(HAND, i), -z) for i, z in reversed(side)]
    rings += [(k.outline(HAND, i), z) for i, z in side]
    return k.loft("hand", rings)


def shell():
    """Both halves in one piece, before they are cut apart."""
    case = k.pillow("case", CASE, -HALF, HALF, EDGE)
    inside = k.pillow("inside", CASE, -IN, IN, EDGE - WALL, inset=WALL)
    minus(inside, hand_hole(WALL, HALF + 2))
    ribs = [block("rib", (x, 44, 0), (2, 40, 60)) for x in (150, 172)]
    ribs.append(block("shelf", (67, 54.2, 0), (76, 1.6, 60), r=0.5))
    outer = k.copy(case)
    ribs = [k.both(rib, outer, keep=True) for rib in ribs]
    k.drop(outer)
    minus(case, inside)
    minus(case, hand_hole(0, HALF + 3))
    plus(case, *ribs)
    posts = [rod("post", 4.5, -IN - 0.5, IN + 0.5, centre=p) for p in POSTS]
    plus(case, *posts)

    holes = [
        rod("nose hole", 17.25, 184, 205, "x", (LENS_Y, 0)),
        rod("tube hole", 14.4, 145, 186, "x", (LENS_Y, 0)),
        block("trigger slot", (30, -36, 0), (12, 28, 16), r=1),
        rod("reload hole", 8.2, -8, 9, "x", (56, 0)),
        block("usb slot", (15.5, -103.5, 0), (10, 8, 4), r=0.5),
        block("switch slot", (36, -103.5, 0), (9, 8, 4), r=0.5),
    ]
    for x, y in POSTS:
        holes.append(rod("screw", 1.7, 0, HALF + 2, centre=(x, y)))
        holes.append(rod("head", 3.2, 16.5, HALF + 2, centre=(x, y)))
        holes.append(rod("bite", 1.25, -15, 0.01, centre=(x, y)))
    for i in range(7):
        a = 2 * pi * i / 6
        x, y = (58, 30) if i == 6 else (58 + 6 * cos(a), 30 + 6 * sin(a))
        holes.append(rod("sound", 1.6, -HALF - 2, HALF + 2, centre=(x, y), steps=24))
    holes.append(k.prism("light", k.bolt(0.8, BOLT_AT), -HALF - 2, HALF + 2))
    for z in (HALF, -HALF):
        holes.append(k.pillow("seat", PANEL, z - SUNK, z + SUNK, 0))
    # Ridges for the palm, down the back of the grip.
    for i in range(8):
        y = -82 + 8 * i
        holes.append(rod("ridge", 3, -HALF - 1, HALF + 1, centre=(6 + (y - 90) * 14 / 194 - 2.1, y), steps=32))
    for hole in holes:
        minus(case, hole)
    return case


def panels():
    """The white plates: second colour, the name, holes for sound and light."""
    made, ink = [], []
    for side, name in ((1, "panel-left"), (-1, "panel-right")):
        low, high = sorted((side * (HALF - SUNK), side * (HALF + RAISED)))
        plate = k.pillow(name, PANEL, low, high, 0, inset=0.25)
        minus(plate, k.prism("light", k.bolt(0.8, BOLT_AT), low - 1, high + 1))
        for i in range(7):
            a = 2 * pi * i / 6
            x, y = (58, 30) if i == 6 else (58 + 6 * cos(a), 30 + 6 * sin(a))
            minus(plate, rod("sound", 1.6, low - 1, high + 1, centre=(x, y), steps=24))
        face = k.Matrix.Rotation(pi, 4, "Y") if side < 0 else k.Matrix.Identity(4)
        minus(plate, k.logo("name", 13, 1.2, at(62, 52, side * (HALF + RAISED)) @ face))
        made.append(plate)
        # The letters are filled with a marker pen: this is only its ink.
        letters = k.logo(f"ink {name}", 13, 0.3, at(62, 52, side * (HALF + RAISED - 0.42)) @ face)
        ink.append(k.paint(letters, k.dark()))
    return made, ink


def lights():
    """The lightning windows: one for each side, clear plastic."""
    made, shape = [], k.bolt(0.8, BOLT_AT)
    for side, name in ((1, "bolt-left"), (-1, "bolt-right")):
        front = k.prism(name, k.shift(shape, 0.25), side * (IN - 0.5), side * (HALF + RAISED))
        lip = k.prism("lip", k.shift(shape, -2), side * (IN - 1.4), side * (IN - 0.1))
        made.append(plus(front, lip))
    return made


def printed():
    whole = shell()
    big = 400
    left = k.both(k.copy(whole, "left"), block("cut", (0, 0, big / 2), (900, 900, big)))
    right = k.both(whole, block("cut", (0, 0, -big / 2), (900, 900, big)))
    right.name = right.data.name = "right"

    # 2 mm of the lens' own edge rest on the step at the front.
    lens_tube = tube("lens-tube", 14.2, 12.65, 140, 187.5, "x", (LENS_Y, 0))
    plus(lens_tube, tube("step", 13.4, 11.2, 185.8, 187.5, "x", (LENS_Y, 0)))
    nose = k.revolve(
        "nose",
        [(14.5, 181), (18, 181), (18, 183.6), (17, 183.6), (17, 195), (16.4, 196.6), (15, 197.2), (13.4, 196.6), (13, 195), (13, 188), (14.5, 188)],
        ring=True,
    )
    k.move(nose, at(0, LENS_Y, 0) @ k.AXES["x"])
    cap = rod("led-cap", 14.2, 136.6, 139.8, "x", (LENS_Y, 0))
    plus(cap, rod("plug", 12.4, 139, 143, "x", (LENS_Y, 0)))
    minus(cap, rod("led", 2.6, 130, 150, "x", (LENS_Y, 0)))

    trigger = k.pillow("trigger", k.rect(20, -49.6, 41, -22.4, 5), -7.6, 7.6, 3)
    minus(trigger, rod("finger", 22, -20, 20, centre=(59, -36)))
    plus(trigger, block("stop", (23, -36, 0), (5, 34, 15), r=1))

    button = rod("reload", 7.8, -4, 7.5, "x", (56, 0), edge=2.4)
    plus(button, rod("stop", 10, 6.6, 8.4, "x", (56, 0)))
    plates, ink = panels()
    parts = [left, right, lens_tube, nose, cap, trigger, button, *lights(), *plates]
    return {k.plain(p): p for p in parts}, ink


def board(x=70, y=9, name="board", wide=28):
    """An ESP32-S3-DevKitC-1 lying on its pins. Copies are up to 28 mm wide."""
    base = block(f"{name} pcb", (x, y, 0), (63, 1.6, wide), r=0.6)
    k.paint(base, k.look("Board", "#15181d", rough=0.5))
    chip = block(f"{name} module", (x - 17, y + 2.4, 0), (25, 3.2, 18), r=0.4)
    k.paint(chip, k.steel())
    parts = [base, chip]
    for dz in (-5.5, 5.5):
        parts.append(k.paint(block(f"{name} usb", (x + 29, y + 2.4, dz), (7.5, 3.2, 8.5), r=0.4), k.steel()))
    for dz in (1.27 - wide / 2, wide / 2 - 1.27):
        parts.append(k.paint(block(f"{name} pins", (x, y - 2.1, dz), (56, 2.6, 2.5), r=0.3), k.dark()))
    return parts


def inside():
    """What goes in, at its real size."""
    cell = rod("battery", 9.2, 28, 97, "x", (67.5, 0), edge=1)
    k.paint(cell, k.look("Battery", "#2b74d6", rough=0.35, coat=0.4))
    tray = block("battery tray", (62.5, 60.2, 0), (77, 9, 21), r=1)
    minus(tray, rod("room", 9.5, 26, 99, "x", (67.5, 0)))
    k.paint(tray, k.dark())
    # Lies flat against the grip's side, its socket at the bottom.
    charger = k.paint(block("charger", (15, -86.5, 0), (18, 26, 1.6), r=1), k.look("Charger", "#1c4fa0", rough=0.5))
    socket = k.paint(block("usb-c", (15.5, -98, 0), (9, 6, 3.2), r=1), k.steel())
    click = k.paint(block("micro switch", (12.5, -36, 0), (10, 20, 6.4), r=0.6), k.dark())
    push = k.paint(block("push button", (15, 56, 0), (9, 12, 12), r=1), k.dark())
    motor = k.paint(rod("motor", 5, -1.5, 1.5, centre=(10, -62)), k.steel())
    buzzer = k.paint(rod("buzzer", 6, 8, 16, centre=(58, 30)), k.dark())
    pixel = k.paint(block("colour light", (124, 39, 0), (10, 10, 2), r=0.5), k.clear("#ffffff", 6))
    led = k.revolve("ir led", [(0, 0), (2.9, 0), (2.9, 1), (2.45, 1), (2.45, 6.2), (1.7, 8), (0, 8.7)])
    k.move(led, at(135.4, LENS_Y, 0) @ k.AXES["x"])
    k.paint(led, k.look("Infrared LED", "#6a5cff", rough=0.1, glass=0.7))
    # Flat towards the LED, a cap of a 21 mm ball towards the front.
    ball = 21.0
    rim = 12.45
    drop = ball - sqrt(ball * ball - rim * rim)
    cap = [(rim * i / 12, 180.2 + 1.2 + drop - (ball - sqrt(ball * ball - (rim * i / 12) ** 2))) for i in range(12, -1, -1)]
    lens = k.revolve("lens", [(0, 180.2), (rim, 180.2), *cap])
    k.move(lens, at(0, LENS_Y, 0) @ k.AXES["x"])
    k.paint(lens, k.look("Lens", "#eef8ff", rough=0.0, glass=1.0))
    return [cell, tray, charger, socket, click, push, motor, buzzer, pixel, led, lens, *board()]


def dress(parts, color=k.YELLOW, light=k.CYAN, glow=1.5):
    looks = {
        "left": k.plastic(color),
        "right": k.plastic(color),
        "lens-tube": k.dark(),
        "led-cap": k.dark(),
        "nose": k.plastic(k.ORANGE),
        "trigger": k.plastic(k.ORANGE),
        "reload": k.plastic(k.ORANGE),
        "bolt-left": k.clear(light, glow),
        "bolt-right": k.clear(light, glow),
        "panel-left": k.plastic("#f4f6f8"),
        "panel-right": k.plastic("#f4f6f8"),
    }
    for name, made in parts.items():
        k.smooth(k.paint(made, looks[name]))


def closed(color=k.YELLOW, light=k.CYAN, glow=1.5):
    """The blaster as someone holds it: (parts with a lens)."""
    parts, ink = printed()
    dress(parts, color, light, glow)
    filling = [k.smooth(p) for p in inside()]
    keep = [p for p in filling if k.plain(p) in ("lens", "ir led")]
    k.drop(*[p for p in filling if p not in keep])
    return [*parts.values(), *ink, *keep]


FLAT = {
    "left": k.Matrix.Rotation(pi, 4, "X"),
    "right": None,
    "lens-tube": k.Matrix.Rotation(-pi / 2, 4, "Y"),
    "nose": k.Matrix.Rotation(-pi / 2, 4, "Y"),
    "led-cap": k.Matrix.Rotation(-pi / 2, 4, "Y"),
    "trigger": None,
    "reload": k.Matrix.Rotation(-pi / 2, 4, "Y"),
    "bolt-left": None,
    "bolt-right": k.Matrix.Rotation(pi, 4, "X"),
    "panel-left": None,
    "panel-right": k.Matrix.Rotation(pi, 4, "X"),
}


def build(out, quality):
    k.start()
    parts, ink = printed()
    filling = inside()
    total = sum(k.printable(made, out / "print" / "blaster", FLAT[name]) for name, made in parts.items())
    print(f"BLASTER {total:.0f} cm3 of plastic, about {total * 1.27:.0f} g if solid")
    for thing in filling:
        for name, made in parts.items():
            shared = k.clash(thing, made)
            if shared > 1:
                print(f"CLASH {thing.name} and {name}: {shared:.0f} mm3")
    names = list(parts)
    for i, a in enumerate(names):
        for b in names[i + 1 :]:
            shared = k.clash(parts[a], parts[b])
            if shared > 1:
                print(f"CLASH {a} and {b}: {shared:.0f} mm3")

    dress(parts)
    for thing in filling:
        k.smooth(thing)
    k.studio(0.42)
    whole = [*parts.values(), *ink, *[p for p in filling if k.plain(p) in ("lens", "ir led")]]
    k.root("Blaster", whole, k.spot(-0.10, -0.02, 0.1045, turn=-28))
    target = (0.0, 0, 0.098)
    k.camera((0.10, -0.92, 0.27), target, lens=78, sharp=0.93, stop=9)
    k.render(out / "blaster.png", *quality)

    # Open like a book: the right half with everything in its place, the left
    # half beside it, seen from above.
    for made in whole:
        made.parent = None
    away = [parts["left"], parts["bolt-left"], parts["panel-left"], ink[0]]
    rest = [p for p in [*parts.values(), *ink, *filling] if p not in away] + wires()
    down = 0.0218
    k.root("Open", rest, k.spot(0.02, -0.01, down, turn=8) @ k.Matrix.Rotation(-pi / 2, 4, "X"))
    k.root("Left half", away, k.spot(-0.05, 0.02, down, turn=-6) @ k.Matrix.Rotation(-pi / 2, 4, "X") @ k.Matrix.Rotation(pi, 4, "Z"))
    k.camera((0.0, -0.46, 0.76), (0.003, 0.0, 0.0), lens=74, name="Open")
    k.render(out / "blaster-open.png", *quality)
    k.keep(out / "2-blaster.blend")


def wires():
    """The colours of parts.ts, so the picture and the guide agree."""
    paths = {
        "#d92d20": [(24, 60, 6), (20, 40, 8), (12, 0, 6), (6, -50, 8), (10, -74, 3)],
        "#1a1a1a": [(24, 57, 9), (23, 36, 10), (16, 0, 9), (10, -50, 10), (18, -74, 3)],
        "#8b3fd9": [(86, 12, 12), (110, 14, 12), (126, 26, 10), (134, 44, 3)],
        "#f2c200": [(52, 12, 12), (30, 8, 12), (20, -10, 8), (12, -26, 3)],
        "#1e9e4a": [(46, 12, 13), (26, 18, 14), (18, 38, 10), (19, 50, 3)],
        "#f07800": [(58, 12, -12), (34, 2, 3), (24, -20, 8), (16, -50, 8), (11, -58, 3)],
        "#2563eb": [(64, 12, 13), (62, 22, 14), (59, 28, 16)],
    }
    return [k.wire(f"wire {color}", path, 0.7, k.look(f"Wire {color}", color, rough=0.5)) for color, path in paths.items()]
