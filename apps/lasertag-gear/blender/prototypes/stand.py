"""The charging stand: a blaster stands in it, a USB-C plug comes from below.

One printed part. The pocket is the blaster's own outline with 0.7 mm of air,
so the socket always meets the plug. Sizes in millimetres, blaster's axes.
"""

from math import pi

import blaster
import kit as k
from kit import at, block, minus

AIR = 0.7
SOCKET_X = 15.5


def printed():
    # Drawn from above (x, sideways) and turned: z becomes the height.
    foot = k.pillow("stand", k.rect(-46, -50, 134, 50, 24), -126, -70, 7)
    minus(foot, k.pillow("hollow", k.rect(-46, -50, 134, 50, 24), -140, -123.2, 0, inset=4))
    k.move(foot, k.AXES["y"])
    pocket = k.pillow("pocket", blaster.CASE, -blaster.HALF - AIR, blaster.HALF + AIR, blaster.EDGE, inset=-AIR)
    minus(foot, pocket)
    # The plug: 12 x 7 mm, pushed up from below, its cable out at the back.
    minus(foot, block("plug", (SOCKET_X, -115, 0), (12.6, 40, 7.2), r=1.5))
    minus(foot, block("cable", (-20, -121, 0), (74, 8, 7), r=1.5))
    # The thumb's place, to lift the blaster out.
    minus(foot, k.rod("thumb", 17, -80, 80, "z", centre=(60, -66)))
    face = at(98, -97, 50)
    minus(foot, k.logo("name", 13, 1.2, face))
    ink = k.paint(k.logo("ink", 13, 0.3, at(98, -97, 49.6)), k.dark())
    return foot, ink


def build(out, quality):
    k.start()
    foot, ink = printed()
    k.printable(foot, out / "print" / "stand", k.Matrix.Rotation(pi / 2, 4, "X"))
    k.paint(k.smooth(foot), k.plastic("#f4f6f8"))
    parts = blaster.closed()
    for name in ("left", "right"):
        shared = k.clash(next(p for p in parts if p.name == name), foot)
        if shared > 1:
            print(f"CLASH {name} and stand: {shared:.0f} mm3")
    plug = k.paint(block("usb-c plug", (SOCKET_X, -110, 0), (11.6, 14, 6.4), r=2, edge=1), k.dark())
    cable = k.wire("cable", [(SOCKET_X, -116, 0), (SOCKET_X - 2, -120, 0), (0, -121.5, 0), (-60, -123.5, 0), (-140, -124, -40), (-260, -124, -160)], 1.9, k.dark())
    k.studio(0.5)
    first = k.root("Charging stand", [foot, ink, plug, cable, *parts], k.spot(-0.13, 0.03, 0.126, turn=-30))
    k.camera((0.05, -1.15, 0.42), (0.035, 0, 0.115), lens=66, sharp=1.18, stop=8)
    empty = [k.copy(foot, "stand empty"), k.copy(ink, "ink empty"), k.copy(plug, "plug empty")]
    k.root("Empty stand", empty, k.spot(0.185, 0.07, 0.126, turn=-30))
    k.render(out / "stand.png", *quality)
    k.keep(out / "5-stand.blend")
