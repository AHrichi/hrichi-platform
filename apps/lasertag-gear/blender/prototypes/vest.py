"""The vest: a bib over the head, five light pods with seven sensors, a box.

Sensors as in parts.ts: front 2, back 2, shoulders 2, head 1. Two sensors
share a pod at the front and the back, each looking 38 degrees aside, so
there are five things to sew on and not seven. Lights: 3 + 3 + 1 + 1 = 8.
"""

from math import cos, pi, radians, sin

from mathutils import Matrix, Vector

import figure
import kit as k
from kit import at, block, minus, plus, rod

AIM = 38


def pod_base():
    """Sewn on through its twelve holes."""
    ring = k.revolve(
        "pod-base",
        [(26.5, 0), (40, 0), (40, 1.6), (32, 1.6), (32, 11), (30.5, 12.5), (28.8, 12.5), (28.8, 9), (26.5, 9)],
        ring=True, steps=96,
    )  # fmt: skip
    for i in range(12):
        a = 2 * pi * i / 12
        minus(ring, rod("stitch", 1.3, -1, 3, centre=(36.3 * cos(a), 36.3 * sin(a)), steps=20))
    return ring


def pod_light():
    return k.revolve("pod-light", [(20.5, 9.1), (28.5, 9.1), (28.5, 12.5), (25, 15.6), (20.5, 15.6)], ring=True, steps=96)


def pod_cap(sensors):
    name = "pod-cap-two" if sensors == 2 else "pod-cap-one"
    cap = k.revolve(
        name,
        [(0, 22.5), (10, 22), (17, 19.5), (20.2, 15), (20.2, 9), (22.8, 9), (22.8, 7), (18.2, 7), (18.2, 14.4), (15.5, 17.8), (9.4, 20), (0, 20.5)],
        steps=96,
    )  # fmt: skip
    for turn in turns(sensors):
        minus(cap, k.move(rod("window", 3.3, 6, 30, steps=32), turn))
    return cap


def turns(sensors):
    angles = (AIM, -AIM) if sensors == 2 else (0,)
    return [at(0, 0, 4) @ Matrix.Rotation(radians(a), 4, "Y") for a in angles]


def pod(sensors, light, glow):
    """One pod with its sensors, the cloth at z = 0."""
    base, shine, cap = pod_base(), pod_light(), pod_cap(sensors)
    k.paint(base, k.plastic())
    k.paint(shine, k.clear(light, glow))
    k.paint(cap, k.plastic("#f4f6f8"))
    eyes = []
    for turn in turns(sensors):
        eye = k.revolve("sensor", [(0, 5), (2.95, 5), (2.95, 14), (2.6, 15.6), (1.5, 16.7), (0, 17)], steps=32)
        eyes.append(k.paint(k.move(eye, turn), k.look("Sensor", "#17161c", rough=0.08, coat=1)))
    return [k.smooth(p) for p in (base, shine, cap, *eyes)]


def box():
    """Battery, board and charger on the lower back: (tray, lid)."""
    plan = k.rect(-57, -37, 57, 37, 13)
    tray = k.pillow("box-tray", plan, 0, 17, 0)
    minus(tray, k.pillow("room", plan, 2, 20, 0, inset=2.4))
    lid = k.pillow("box-lid", plan, 0, 13, 6)
    lid = k.both(lid, block("upper", (0, 0, 27), (400, 400, 40.6)))
    lid.name = lid.data.name = "box-lid"
    k.move(lid, at(0, 0, 17 - 6.7))
    low = 17.0
    minus(lid, k.pillow("room", plan, low - 6, low + 4.0, 3, inset=2.4))
    for x in (-47, 47):
        for y in (-27, 27):
            plus(tray, rod("post", 4.5, 1, 17, centre=(x, y)))
            minus(tray, rod("bite", 1.25, 5, 18, centre=(x, y), steps=24))
            plus(lid, rod("post", 4.5, low, low + 5, centre=(x, y)))
            minus(lid, rod("screw", 1.7, low - 1, low + 9, centre=(x, y), steps=24))
            minus(lid, rod("head", 3.2, low + 3.4, low + 9, centre=(x, y), steps=32))
    minus(tray, block("usb", (57, 8, 8), (12, 11, 5), r=1), block("switch", (57, -12, 8), (12, 9, 5), r=1))
    minus(tray, block("cables", (0, 37, 10), (26, 12, 6), r=1))
    minus(lid, k.prism("light", k.bolt(0.58), low - 1, low + 10))
    window = k.prism("box-light", k.shift(k.bolt(0.58), 0.25), low + 3.6, low + 6.6)
    plus(window, k.prism("lip", k.shift(k.bolt(0.58), -2), low + 2.6, low + 3.9))
    return tray, lid, window


def box_filling():
    cell = k.paint(rod("battery", 9.2, -34, 35, "x", (-22, 11.4), edge=1), k.look("Battery", "#2b74d6", rough=0.35, coat=0.4))
    pcb = k.paint(block("board", (3, 6, 12.4), (63, 28, 1.6), r=0.6), k.look("Board", "#15181d", rough=0.5))
    pins = k.paint(block("pins", (3, 6, 7.4), (56, 27, 8.4), r=0.6), k.dark())
    return [cell, pcb, pins]


def cloth():
    """A bib: over the head, open at the sides, two bands to close it."""
    bib = figure.trunk("bib", 8, 95, 632, step=8)
    minus(bib, figure.trunk("room", 5, 60, 680, step=8))
    wide = Matrix.Diagonal((0.82, 1, 1, 1))
    minus(bib, k.move(rod("arms", 118, -400, 400, "z"), at(0, 462, 0) @ wide))
    minus(bib, k.move(rod("neck", 92, 520, 720, "y"), Matrix.Diagonal((0.98, 1, 1, 1))))
    minus(bib, k.move(rod("throat", 92, 0, 300, "x"), at(0, 590, 0) @ Matrix.Diagonal((1, 0.95, 1, 1))))
    minus(bib, block("sides", (0, 215, 0), (92, 300, 800), r=30))
    k.smooth(k.paint(bib, k.look("Bib", "#2a3240", rough=0.95, grain=900)), 50)
    bands = []
    for y in (140, 235):
        band = figure.trunk("band", 9.5, y - 15, y + 15, step=6)
        minus(band, figure.trunk("room", 7.6, y - 30, y + 30, step=6))
        k.both(band, block("sides", (0, y, 0), (150, 80, 800), r=1))
        bands.append(k.smooth(k.paint(band, k.look("Band", "#ffd400", rough=0.8, grain=900)), 50))
    return [bib, *bands]


def frame(x, y, z, towards):
    """Sets something flat (z outwards, y up) on the bib."""
    out = Vector(towards).normalized()
    side = Vector((0, 1, 0)).cross(out).normalized() if abs(out.y) < 0.95 else Vector((0, 0, -1))
    up = out.cross(side)
    turn = Matrix((side, up, out)).transposed().to_4x4()
    return at(x, y, z) @ turn


def worn(light=k.CYAN, glow=2.2):
    """Everything on a dummy's trunk whose hip is at y = 0."""
    parts = cloth()
    front, back = figure.surface(395, 0, 8), figure.surface(395, 0, 8)
    places = [
        (2, frame(front - 1, 395, 0, (1, 0.02, 0)), glow),
        (2, frame(-back + 1, 395, 0, (-1, 0.02, 0)), glow),
        (1, frame(0, 566, 128, (0, 1, 0.62)), glow),
        (1, frame(0, 566, -128, (0, 1, -0.62)), glow),
    ]
    for sensors, place, shine in places:
        parts += [k.move(p, place) for p in pod(sensors, light, shine)]
    # The seventh sensor, on the forehead: no light of its own.
    band = k.loft("headband", [(k.circle(82.5, 96), -17), (k.circle(82.5, 96), 17)])
    minus(band, rod("room", 79.5, -30, 30, steps=96))
    k.move(band, at(12, 838, 0) @ k.AXES["y"] @ Matrix.Diagonal((1.16, 1, 1, 1)))
    parts.append(k.smooth(k.paint(band, k.look("Bib", "#2a3240")), 50))
    parts += [k.move(p, frame(105, 838, 0, (1, 0.08, 0)) @ Matrix.Scale(0.8, 4)) for p in pod(1, "#dfe6ee", 0.0)]
    tray, lid, window = box()
    k.paint(tray, k.dark())
    k.paint(lid, k.plastic())
    k.paint(window, k.clear(light, glow))
    place = frame(-figure.surface(190, 0, 8) - 1, 190, 0, (-1, 0, 0))
    parts += [k.smooth(k.move(p, place)) for p in (tray, lid, window)]
    cable = [(-figure.surface(y, 0, 11), y, 0) for y in (232, 270, 310, 352)]
    parts.append(k.wire("cable", cable, 2.6, k.dark()))
    name = figure.drape(k.logo("name", 46, 0.8, at(0, 295, 0)), 8.6)
    parts.append(k.paint(name, k.look("Print", "#ffd400", rough=0.8)))
    return parts


def build(out, quality):
    k.start()
    folder = out / "print" / "vest"
    over = Matrix.Rotation(pi, 4, "X")
    tray, lid, window = box()
    for thing in box_filling():
        for made in (tray, lid, window):
            shared = k.clash(thing, made)
            if shared > 1:
                print(f"CLASH {thing.name} and {made.name}: {shared:.0f} mm3")
    for made, turn in ((pod_base(), None), (pod_light(), None), (pod_cap(2), over), (pod_cap(1), over), (tray, None), (lid, over), (window, None)):
        k.printable(made, folder, turn)
        if made not in (tray, lid, window):
            k.drop(made)
    k.drop(tray, lid, window, *[o for o in list(k.bpy.context.scene.objects) if o.name in ("battery", "board", "pins")])

    # A pod, whole and taken apart.
    k.studio(0.2, watts=1.1)
    k.root("Pod", pod(2, k.CYAN, 0.9), k.spot(-0.068) @ Matrix.Rotation(-pi / 2, 4, "X"))
    apart = pod(2, k.CYAN, 0.9)
    lift = {"pod-base": 0, "pod-light": 24, "pod-cap-two": 56, "sensor": 38}
    for made in apart:
        k.move(made, at(0, 0, lift[k.plain(made)]))
    k.root("Pod apart", apart, k.spot(0.056) @ Matrix.Rotation(-pi / 2, 4, "X"))
    k.camera((0.0, -0.46, 0.27), (0.0, 0, 0.031), lens=72)
    k.render(out / "vest-pod.png", *quality)

    # Front and back, side by side.
    k.start()
    skin = k.look("Dummy", "#c9ced6", rough=0.75)
    k.studio(1.25)
    first = k.root("Vest", worn() + figure.bust(skin), k.spot(-0.30, 0, 0.434, turn=-62))
    k.twin(first, k.spot(0.34, 0.06, 0.434, turn=112))
    k.camera((0.0, -3.7, 1.25), (0.02, 0, 0.90), lens=70)
    k.render(out / "vest.png", *quality)
    k.keep(out / "3-vest.blend")
