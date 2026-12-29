"""The first set, as loose parts on a table: what to have before any shell.

The wires go to the pins of parts.ts, so this is also a wiring picture. The
resistor is 22 ohms because the set runs from USB's 5 volts. Sizes in mm.
"""

from math import pi, sin

import blaster
import kit as k
from kit import at, block, minus, rod

STEP = 2.54
TOP = 8.5
# The DevKitC-1 seen from above, antenna end first: the row at +z.
ROW = ["3V3", "3V3", "RST", 4, 5, 6, 7, 15, 16, 17, 18, 8, 3, 46, 9, 10, 11, 12, 13, 14, "5V", "GND"]
RED, BLACK, YELLOW, GREEN, PURPLE, ORANGE = "#d92d20", "#1a1a1a", "#f2c200", "#1e9e4a", "#8b3fd9", "#f07800"


def breadboard(x, z, name):
    """165 x 55 mm, its holes as they are."""
    base = k.move(k.pillow(f"{name} breadboard", k.rect(-82.5, -27.5, 82.5, 27.5, 2), 0, TOP, 0.8), k.AXES["y"])
    k.paint(base, k.look("Breadboard", "#f3f2ec", rough=0.6))
    groove = k.move(k.pillow("groove", k.rect(-81, -1.6, 81, 1.6, 0.5), TOP - 3, TOP + 1, 0), k.AXES["y"])
    minus(base, groove)
    corners, faces = [], []
    lines = [z0 * STEP for z0 in (1.5, 2.5, 3.5, 4.5, 5.5, -1.5, -2.5, -3.5, -4.5, -5.5, 8.4, 9.4, -8.4, -9.4)]
    for row, dz in enumerate(lines):
        for i in range(63):
            if row > 9 and i % 6 == 5:
                continue
            cx, n = (i - 31) * STEP, len(corners)
            corners += [(cx - 0.55, TOP + 0.03, dz - 0.55), (cx - 0.55, TOP + 0.03, dz + 0.55), (cx + 0.55, TOP + 0.03, dz + 0.55), (cx + 0.55, TOP + 0.03, dz - 0.55)]
            faces.append((n, n + 1, n + 2, n + 3))
    mesh = k.bpy.data.meshes.new("holes")
    mesh.from_pydata(corners, [], faces)
    holes = k.paint(k.obj(f"{name} holes", mesh), k.look("Holes", "#3a3a3a", rough=1))
    parts = [base, holes]
    for dz, color in ((10.6, RED), (-10.6, RED), (7.3, "#2563eb"), (-7.3, "#2563eb")):
        stripe = block("rail", (0, TOP + 0.04, dz * STEP), (158, 0.06, 0.7), r=0.02)
        parts.append(k.paint(stripe, k.look(f"Rail {color}", color)))
    for made in parts:
        k.move(made, at(x, 0, z))
    return parts


class Nets:
    """Which holes are joined, as inside a real breadboard: the five holes of a
    half column, and each long rail. `same` says if two places are one wire.
    """

    def __init__(self):
        self.boards, self.up, self.names = [], {}, {}

    def hole(self, place):
        x, _, z = place
        for i, (bx, bz) in enumerate(self.boards):
            col, row = (x - bx) / STEP, (z - bz) / STEP
            if abs(col) < 31.4 and abs(row) < 10:
                if abs(col - round(col)) > 0.06 or min(abs(abs(row) - w) for w in (1.5, 2.5, 3.5, 4.5, 5.5, 8.4, 9.4)) > 0.06:
                    raise SystemExit(f"no hole at column {col:.2f}, row {row:.2f} of board {i}")
                if abs(row) > 6:
                    if (round(col) + 31) % 6 == 5:
                        raise SystemExit(f"the rail has no hole at column {round(col)}")
                    return i, "rail", round(row, 1)
                return i, round(col), row > 0
        raise SystemExit(f"{place} is on no breadboard")

    def find(self, net):
        while self.up.get(net, net) != net:
            net = self.up[net]
        return net

    def join(self, a, b):
        self.up[self.find(self.hole(a))] = self.find(self.hole(b))

    def name(self, what, place):
        self.names[what] = self.hole(place)

    def check(self, *groups):
        """Each group is one wire, and no two groups touch."""
        seen = {}
        for group in groups:
            found = {self.find(self.names[what]) for what in group}
            if len(found) != 1:
                raise SystemExit(f"not joined: {group}")
            net = found.pop()
            if net in seen:
                raise SystemExit(f"short circuit: {seen[net]} and {group}")
            seen[net] = group
        left = set(self.names) - {what for group in groups for what in group}
        if left:
            raise SystemExit(f"not checked: {left}")
        print(f"WIRING right: {len(groups)} separate wires, {len(self.names)} legs and pins")


NETS = Nets()


class Board:
    """A development board on a breadboard. Its wires go in the row of holes
    beside it, each across from its pin: `pin` says which hole.
    """

    def __init__(self, x, z, name, turned=False):
        self.x, self.z, self.way = x, z, -1 if turned else 1
        self.parts = blaster.board(0, 0, name, wide=25.4)
        self.parts.append(k.paint(block(f"{name} on", (6, 1.2, 6), (2, 1, 2), r=0.2), k.clear("#37e06b", 8)))
        for made in self.parts:
            k.move(made, at(x, TOP + 3.6, z) @ k.Matrix.Rotation(pi if turned else 0, 4, "Y"))

    def pin(self, name):
        along = STEP * (ROW.index(name) - 10.5)
        return (self.x + self.way * along, TOP, self.z + self.way * 5.5 * STEP)


def lead(name, a, b, color, lift=14.0, side=0.0):
    """A jumper wire: up, over and down, with its two black ends."""
    NETS.join(a, b)
    look = k.look(f"Wire {color}", color, rough=0.45)
    (ax, ay, az), (bx, by, bz) = a, b
    mid = ((ax + bx) / 2, max(ay, by) + lift, (az + bz) / 2 + side)
    ends = [k.paint(block("end", (x, y + 5, z), (2.3, 10, 2.3), r=0.3), k.dark()) for x, y, z in (a, b)]
    path = [(ax, ay + 9, az), (ax * 0.85 + mid[0] * 0.15, ay + 13, az), mid, (bx * 0.85 + mid[0] * 0.15, by + 13, bz), (bx, by + 9, bz)]
    return [k.wire(name, path, 0.75, look), *ends]


def resistor(a, b, bands, name):
    """Lying between two holes, its rings in the real colours."""
    NETS.name(f"{name} a", a)
    NETS.name(f"{name} b", b)
    (ax, _, az), (bx, _, bz) = a, b
    turn = at((ax + bx) / 2, TOP + 2.6, (az + bz) / 2) @ k.Matrix.Rotation(-k.atan2(bz - az, bx - ax), 4, "Y")
    long = k.hypot(bx - ax, bz - az)
    body = k.revolve(name, [(0, -3.4), (1.2, -3.4), (1.45, -2.6), (1.15, -1.6), (1.15, 1.6), (1.45, 2.6), (1.2, 3.4), (0, 3.4)], steps=24)
    parts = [k.paint(k.move(body, turn @ k.AXES["x"]), k.look("Resistor", "#5aa9d6", rough=0.4))]
    for i, color in enumerate(bands):
        ring = k.move(rod("ring", 1.24 if 0 < i < 3 else 1.5, -0.3, 0.3, steps=24), turn @ k.AXES["x"] @ at(0, 0, (-2.6, -1, 0.4, 2.6)[i]))
        parts.append(k.paint(ring, k.look(f"Ring {color}", color)))
    foot = [(-long / 2, -2.6, 0), (-long / 2, 0, 0), (long / 2, 0, 0), (long / 2, -2.6, 0)]
    parts.append(k.wire("leg", [turn @ k.Vector(p) for p in foot], 0.3, k.steel(), tight=True))
    return parts


def pusher(x, z, name):
    """A small push button over the middle groove, with a big cap. Its legs
    are a column to the left and one to the right; the two sides are joined.
    """
    for side in (1, -1):
        NETS.name(f"{name} left {side}", (x - STEP, TOP, z + side * 1.5 * STEP))
        NETS.name(f"{name} right {side}", (x + STEP, TOP, z + side * 1.5 * STEP))
    for way in (-STEP, STEP):
        NETS.join((x + way, TOP, z + 1.5 * STEP), (x + way, TOP, z - 1.5 * STEP))
    base = k.paint(block(name, (x, TOP + 2, z), (6.2, 3.8, 6.2), r=0.4), k.dark())
    legs = [k.wire("leg", [(x + a, TOP + 2, z + b * 2.9), (x + a, TOP + 1, z + b * 3.8), (x + a, TOP - 1, z + b * 3.81)], 0.35, k.steel(), tight=True) for a in (-STEP, STEP) for b in (-1, 1)]
    cap = k.paint(rod("cap", 5.2, TOP + 4, TOP + 10, "y", (x, z), edge=1), k.plastic(k.ORANGE))
    return [base, cap, *legs]


def transistor(x, z):
    """An IRLB8721 standing, its writing towards us: gate, drain, source."""
    for what, d in (("gate", -STEP), ("drain", 0), ("source", STEP)):
        NETS.name(what, (x + d, TOP, z))
    body = k.paint(block("transistor", (x, TOP + 13, z), (10, 9, 4.4), r=0.4), k.dark())
    tab = k.paint(minus(block("tab", (x, TOP + 20.5, z - 1.5), (10, 7, 1.3), r=0.4), rod("hole", 1.8, z - 5, z + 5, "z", (x, TOP + 20.8), steps=32)), k.steel())
    legs = [k.wire("leg", [(x + d, TOP + 9, z), (x + d, TOP - 1, z)], 0.45, k.steel(), tight=True) for d in (-STEP, 0, STEP)]
    return [body, tab, *legs]


def eye(x, z):
    """The TSOP4838, looking towards -x. From its round side its legs are
    1, 2, 3 from left to right; each is bent into a column of its own.
    """
    y = TOP + 9
    body = block("sensor", (x, y, z), (5.6, 7, 6), r=0.4)
    lens = k.revolve("sensor lens", [(0, -2.6)] + [(2.6 * sin(pi * i / 16), -2.6 * k.cos(pi * i / 16)) for i in range(1, 16)] + [(0, 2.6)], steps=32)
    skin = k.look("Sensor", "#17161c", rough=0.1, coat=1)
    parts = [k.paint(body, skin), k.paint(k.move(lens, at(x - 2.6, y + 0.4, z)), skin)]
    for leg in (1, 2, 3):
        side, end = z + (leg - 2) * STEP, x + (leg + 0.5) * STEP
        NETS.name(f"sensor {leg}", (end, TOP, side))
        parts.append(k.wire("leg", [(x + 1, y - 3.4, side), (x + 1, TOP + 3 + leg * 0.4, side), (end, TOP + 3 + leg * 0.4, side), (end, TOP - 1, side)], 0.3, k.steel(), tight=True))
    return parts


def bank(x, z, turn):
    """A pocket power bank and the cable to a board's socket."""
    case = k.move(k.pillow("power bank", k.rect(-46, -32, 46, 32, 9), 0, 22, 6), k.AXES["y"])
    k.move(case, at(x, 0, z) @ k.Matrix.Rotation(turn, 4, "Y"))
    return k.paint(case, k.look("Power bank", "#3d4654", rough=0.5))


def usb(name, start, path):
    plug = k.paint(block(f"{name} plug", (start[0] + 13, start[1], start[2]), (24, 7, 11), r=2, edge=1), k.dark())
    return [plug, k.wire(f"{name} cable", [(start[0] + 24, start[1], start[2]), *path], 1.8, k.dark())]


def laptop(x, z, turn):
    base = k.move(k.pillow("laptop", k.rect(-155, -108, 155, 108, 12), 0, 14, 3), k.AXES["y"])
    keys = k.move(k.pillow("keys", k.rect(-135, -20, 135, 85, 4), 14, 14.3, 0), k.AXES["y"])
    pad = k.move(k.pillow("pad", k.rect(-48, -98, 48, -34, 4), 14, 14.2, 0), k.AXES["y"])
    lid = k.pillow("lid", k.rect(-155, 0, 155, 208, 10), -3, 3, 2)
    glass = k.pillow("screen", k.rect(-148, 8, 148, 200, 4), 3, 3.2, 0)
    parts = [k.paint(base, k.look("Laptop", "#aeb4bd", rough=0.35, metal=0.8)), k.paint(keys, k.dark()), k.paint(pad, k.look("Pad", "#969ca6", rough=0.4)),
             k.paint(lid, k.look("Laptop", "#aeb4bd")), k.paint(glass, k.look("Screen", "#101318", rough=0.2, glow=0.0))]  # fmt: skip
    # What the team's app shows on "Gear test": hits out of twenty.
    shown = [(k.pillow("bar", k.rect(-128, 40 + 38 * i, -128 + 200 * part, 58 + 38 * i, 5), 3.2, 3.6, 0), color) for i, (part, color) in enumerate(((0.55, "#ff7a00"), (0.9, "#ffd400"), (1.0, "#37e06b")))]
    shown.append((k.logo("title", 16, 0.4, at(-92, 172, 3.4)), "#ffffff"))
    shown.append((k.prism("mark", k.bolt(0.5, (112, 160)), 3.2, 3.6), "#ffd400"))
    screen = [k.paint(made, k.look(f"Lit {color}", color, glow=1.2)) for made, color in shown]
    hinge = at(0, 12, -106) @ k.Matrix.Rotation(-0.32, 4, "X")
    for made in [lid, glass, *screen]:
        k.move(made, hinge)
    place = at(x, 0, z) @ k.Matrix.Rotation(turn, 4, "Y")
    return [k.move(made, place) for made in [*parts, *screen]]


def build(out, quality):
    k.start()
    parts = []
    # The blaster, on the left, shining towards +x.
    ax, az = -165, 60
    NETS.boards.append((ax, az))
    parts += breadboard(ax, az, "blaster")
    gun = Board(ax - 20.5 * STEP, az, "blaster", turned=True)
    parts += gun.parts

    def hole(col, row, x=ax, z=az):
        """The top of a hole: column from the middle, row 1.5 to 9.4."""
        return (x + col * STEP, TOP, z + row * STEP)

    parts += transistor(ax + 14 * STEP, az - 3.5 * STEP)
    # The LED lies down; its long leg goes in the nearer column.
    led_x, led_z = ax + 30.5 * STEP, az - 2.5 * STEP
    led = k.revolve("ir led", [(0, 0), (2.9, 0), (2.9, 1), (2.45, 1), (2.45, 6.2), (1.7, 8), (0, 8.7)])
    k.move(led, at(led_x, TOP + 8, led_z) @ k.AXES["x"])
    parts.append(k.paint(led, k.look("Infrared LED", "#6a5cff", rough=0.1, glass=0.6, glow=0.4)))
    for what, col, d in (("led long", 28, 1.27), ("led short", 29, -1.27)):
        x, _, z = hole(col, -2.5)
        NETS.name(what, (x, TOP, z))
        parts.append(k.wire("leg", [(led_x, TOP + 8 + d, led_z), (x, TOP + 8 + d, z), (x, TOP - 1, z)], 0.3, k.steel(), tight=True))
    for name in ("5V", "GND", 4, 5, 6):
        NETS.name(f"blaster {name}", gun.pin(name))
    # 5V - 22 ohms - LED - drain; source to ground.
    parts += resistor(hole(20, -5.5), hole(26, -5.5), [RED, RED, BLACK, "#c9a227"], "22 ohm")
    parts += lead("5 volts", gun.pin("5V"), hole(20, -4.5), RED, 34, -10)
    parts += lead("to the led", hole(26, -4.5), hole(28, -4.5), RED, 9)
    parts += lead("drain", hole(29, -1.5), hole(14, -1.5), BLACK, 20, 8)
    parts += lead("source", hole(15, -5.5), hole(15, -8.4), BLACK, 8)
    # Pin 4 - 100 ohms - gate; 100 kilo-ohms from the gate to ground.
    parts += resistor(hole(2, -2.5), hole(9, -2.5), ["#7a4a1e", BLACK, "#7a4a1e", "#c9a227"], "100 ohm")
    parts += lead("pin 4", gun.pin(4), hole(2, -3.5), PURPLE, 16)
    parts += lead("gate", hole(9, -4.5), hole(13, -4.5), PURPLE, 9)
    parts += resistor(hole(9, -5.5), hole(11, -8.4), ["#7a4a1e", BLACK, YELLOW, "#c9a227"], "100 kilo-ohm")
    parts += lead("ground", gun.pin("GND"), hole(-28, -8.4), BLACK, 8)
    # The two buttons, each to ground.
    parts += pusher(ax + 6 * STEP, az, "trigger")
    parts += pusher(ax + 18 * STEP, az, "reload")
    parts += lead("trigger", gun.pin(5), hole(5, 4.5), YELLOW, 26, 6)
    parts += lead("reload", gun.pin(6), hole(17, 4.5), GREEN, 38, 8)
    for col in (7, 19):
        parts += lead("button ground", hole(col, 4.5), hole(col, 8.4), BLACK, 7)
    parts += lead("rails", hole(29, -8.4), hole(29, 8.4), BLACK, 24)

    # The vest, on the right, looking back at it.
    vx, vz = 165, 20
    NETS.boards.append((vx, vz))
    parts += breadboard(vx, vz, "vest")
    vest = Board(vx + 15.5 * STEP, vz, "vest")
    parts += vest.parts

    def spot(col, row):
        return hole(col, row, vx, vz)

    for name in ("3V3", "GND", 5):
        NETS.name(f"vest {name}", vest.pin(name))
    parts += eye(vx - 27.5 * STEP, vz + 2.5 * STEP)
    # Leg 1 out, 2 ground, 3 power through 100 ohms from 3.3 volts.
    parts += lead("signal", vest.pin(5), spot(-26, 4.5), YELLOW, 34, 6)
    parts += lead("sensor ground", spot(-25, 5.5), spot(-24, 8.4), BLACK, 9)
    parts += lead("sensor power", spot(-24, 4.5), spot(-19, 4.5), ORANGE, 9)
    parts += resistor(spot(-19, 2.5), spot(-12, 2.5), ["#7a4a1e", BLACK, "#7a4a1e", "#c9a227"], "100 ohm vest")
    parts += lead("3.3 volts", vest.pin("3V3"), spot(-12, 4.5), ORANGE, 24, 10)
    parts += lead("vest ground", vest.pin("GND"), spot(26, 8.4), BLACK, 8)
    # 4.7 uF beside the sensor's power, its striped leg to ground.
    NETS.name("capacitor plus", spot(-19, 3.5))
    NETS.name("capacitor minus", spot(-18, 3.5))
    cx, _, cz = spot(-18.5, 3.5)
    parts.append(k.paint(rod("capacitor", 2.5, TOP + 1.5, TOP + 12.5, "y", (cx, cz), edge=0.5), k.look("Capacitor", "#24346b", rough=0.4)))
    parts += lead("capacitor ground", spot(-18, 5.5), spot(-18, 8.4), BLACK, 7)
    NETS.check(
        ("blaster 5V", "22 ohm a"), ("22 ohm b", "led long"), ("led short", "drain"),
        ("source", "blaster GND", "100 kilo-ohm b", "trigger right 1", "trigger right -1", "reload right 1", "reload right -1"),
        ("blaster 4", "100 ohm a"), ("100 ohm b", "gate", "100 kilo-ohm a"),
        ("blaster 5", "trigger left 1", "trigger left -1"), ("blaster 6", "reload left 1", "reload left -1"),
        ("vest 5", "sensor 1"), ("vest GND", "sensor 2", "capacitor minus"),
        ("sensor 3", "capacitor plus", "100 ohm vest a"), ("100 ohm vest b", "vest 3V3"),
    )  # fmt: skip

    # The receiver, bare on its cable, in the laptop.
    rx, rz = 20, -92
    ear = blaster.board(0, 0, "receiver")
    for made in ear:
        k.move(made, at(rx, 5.6, rz))
    parts += ear
    parts += usb("receiver", (rx + 32, 8, rz - 5.5), [(rx + 86, 5, rz - 12), (rx + 118, 2, rz - 60), (rx + 112, 5, rz - 118), (rx + 86, 8, rz - 134)])
    parts += laptop(-55, -235, 0.10)
    parts += [bank(-335, -62, 0.3), bank(330, -80, -0.25)]
    left = k.paint(block("blaster power plug", (ax - 97, TOP + 6, az + 5.5), (24, 7, 11), r=2, edge=1), k.dark())
    parts += [left, k.wire("blaster power cable", [(ax - 108, TOP + 6, az + 5.5), (ax - 140, 8, az + 2), (ax - 172, 2, az - 34), (ax - 168, 6, az - 72), (-330, 11, -34)], 1.8, k.dark())]
    parts += usb("vest power", (vx + 72, TOP + 6, vz - 5.5), [(vx + 118, 6, vz - 12), (vx + 136, 3, vz - 40), (300, 9, -62)])

    for made in parts:
        k.smooth(made)
    k.root("First set", parts, k.spot(0, 0, 0))
    top = k.paint(k.obj("Table", k.bpy.data.meshes.new("Table")), k.look("Wood", "#cbb593", rough=0.6))
    top.data.from_pydata([(-3, -2, 0), (3, -2, 0), (3, 3, 0), (-3, 3, 0)], [], [(0, 1, 2, 3)])
    k.lamp("Key", (-0.7, -0.5, 1.2), (0, 0, 0), 0.6, 17, "#fff1dc")
    k.lamp("Window", (1.3, 0.9, 1.1), (0, 0.05, 0), 1.1, 16, "#dfeaff")
    k.sky("#ffffff", 0.28)
    k.camera((0.0, -0.90, 0.60), (0.0, 0.15, 0.045), lens=48)
    k.render(out / "table.png", *quality)
    k.camera((-0.17, -0.36, 0.27), (-0.166, -0.057, 0.012), lens=66, name="Blaster board")
    k.render(out / "table-blaster.png", *quality)
    k.camera((0.17, -0.32, 0.27), (0.172, -0.018, 0.012), lens=66, name="Vest board")
    k.render(out / "table-vest.png", *quality)
    k.bpy.context.scene.camera = k.bpy.data.objects["Camera"]
    k.keep(out / "1-table.blend")
