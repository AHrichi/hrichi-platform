"""The pages that show how the vest goes together, one small picture a step."""

from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm

import shapes as s
from draw import (
    BOLD,
    CLOTH,
    CYAN,
    GLOW,
    GREY,
    INK,
    PALE,
    PLAIN,
    RED,
    YELLOW,
    Pen,
    dot,
    paragraph,
    turned,
)

# The cloth's two sides, so nobody sews a piece on the wrong way round.
MATT, SHINY = CLOTH, HexColor("#a9b1ba")
PATCH, MESH, SOFT = HexColor("#d5dae0"), HexColor("#dff5f9"), HexColor("#9fdcea")
WEB, FOAM, STEP_WIDE = HexColor("#15181b"), HexColor("#f2e3b3"), 84


def whole(panel):
    return s.whole(s.outline(panel))


def both(places):
    """Strips on one half of a panel, and the same on the other."""
    return places + [((-x, y), -angle) for (x, y), angle in places]


def hint(pen, p, words, colour=GREY, where="left", size=6.6, font=PLAIN):
    pen.text(p, words, size, font, colour, 0, where)


# ----------------------------------------------------- one picture for a step


def flip(places):
    """The front from its inside: the wearer's left is on the left."""
    return [((-x, y), -angle) for (x, y), angle in places]


def inside_of(pen, panel, style):
    """A panel from its inside, with all that is sewn there."""
    if panel is s.FRONT:
        pods = [((0, s.CHEST), 0)] + both([(s.SHOULDER_POD, s.SLOPE)])
        tabs, places = s.FRONT_TABS, flip([s.CHEST_LOOP]) + both(s.SIDE_LOOPS)
        x, y = s.OPENING_AT
        openings = [(x, y), (-x, y)]
    else:
        pods, tabs = [((0, s.BACK), 0)], s.BACK_TABS
        places, openings = s.BACK_LOOPS, []
    pen.path(whole(panel), "cut", True, SHINY, 0.8)
    for middle, angle in pods:
        pen.strip(middle, (s.PATCH, s.PATCH), angle, style, PATCH)
    for middle, angle in both(tabs):
        pen.strip(middle, s.TAB, angle, "lining", SOFT)
    for middle in openings:
        pen.strip(middle, s.OPENING_PATCH, 0, style, PATCH)
        pen.strip(middle, s.OPENING, 0, None, INK)
    return places


def strips(c, left, top):
    for x, panel, letter, y in ((19, s.FRONT, "A", 11), (61, s.BACK_PANEL, "B", 31)):
        pen = Pen(c, left + x, top + 3.8, 0.08)
        for middle, angle in inside_of(pen, panel, "now"):
            pen.strip(middle, s.LOOP_ELASTIC, angle, None, WEB)
        hint(Pen(c, left, top), (x, y), letter, INK, "centre", 11, BOLD)


def bolt(c, left, top):
    pen = Pen(c, left + 40, top - 18, 0.155)
    with pen.window(-220, 125, 440, 275):
        pen.path(whole(s.FRONT), "cut", True, MATT, 0.8)
        pen.path(s.BOLT, "now", True, YELLOW)
        pen.circle((0, s.CHEST), 5, None, INK)


def pocket(c, left, top):
    pen = Pen(c, left + 20, top + 9, 0.165)
    pen.path(s.pocket(), "cut", True, MATT, 0.8)
    half, deep = s.POCKET_W / 2, s.POCKET_D
    for y in (-13, -3):
        pen.path([(-half - deep - 8, y), (half + deep + 8, y)], "now")
    for row in range(2):
        pen.rect(-60, s.CLOSER_POCKET + row * 20, *s.CLOSER, "now", SOFT)
    # The two edges of a cut-out corner meet.
    low = s.POCKET_H + deep + s.POCKET_SEAM
    for side in (-1, 1):
        a = (side * (half + 24), low - deep - 3)
        b = (side * (half - deep + 21), low - 14)
        pen.arrow(a, b, True, RED, 1, 9)
    Pen(c, left, top).arrow((41.5, 20), (47.5, 20), False, GREY, 1.2, 2.4)
    # The finished box, seen from its lower right.
    pen = Pen(c, left + 50, top + 10, 0.165)
    w, h, k = s.POCKET_W, s.POCKET_H, 22
    pen.path([(w, 0), (w + k, -k), (w + k, h - k), (w, h)], "mark", True, HexColor("#59616c"))
    pen.path([(0, h), (w, h), (w + k, h - k), (k, h - k)], "mark", True, HexColor("#59616c"))
    pen.rect(0, 0, w, h, "mark", MATT)
    pen.path([(0, 0), (k, -k), (w + k, -k), (w, 0)], "mark", True, HexColor("#2b3037"))
    pen.rect(15, 5, 120, 40, "mark", SOFT)
    pen.path([(w, h), (w + k, h - k)], "now", width=2)
    hint(Pen(c, left, top), (62, 32), "25 mm deep", GREY, "centre")


def flap(c, left, top):
    k = 0.122
    half, tall = s.FLAP_W / 2, s.FLAP_H
    pen = Pen(c, left + 13, top + 18, k)
    pen.path(s.flap(), "cut", True, MATT, 0.8)
    pen.path([(-half - 10, 0), (half + 10, 0)], "middle", colour=white)
    pen.rect(-60, s.CLOSER_FLAP + 5, *s.CLOSER, "now", SOFT)
    Pen(c, left, top).arrow((25, 18), (29.5, 18), False, GREY, 1.2, 2.2)
    pen = Pen(c, left + 42, top + 13, k)
    pen.path([(-half - 10, 0), (half + 10, 0), (half + 10, tall + 10), (-half - 10, tall + 10)], "cut", True, SHINY, 0.8)
    for side in (-1, 1):
        pen.path([(side * half, 0), (side * half, tall + 10)], "now", width=1.8)
    Pen(c, left, top).arrow((54, 18), (58.5, 18), False, GREY, 1.2, 2.2)
    pen = Pen(c, left + 71, top + 13, k)
    pen.rect(-half, 0, s.FLAP_W, tall + 10, "cut", MATT, 0.8)
    pen.path([(-half + 7, 0), (-half + 7, tall + 3), (half - 7, tall + 3), (half - 7, 0)], "now")
    note = Pen(c, left, top)
    hint(note, (13, 35), "hook tape on\nthe matt side", GREY, "centre")
    hint(note, (42, 35), "matt sides\ntogether", GREY, "centre")
    hint(note, (71, 35), "turned,\nsewn round", GREY, "centre")


def on_front(c, left, top):
    pen = Pen(c, left + 25, top - 38, 0.135)
    with pen.window(-190, 318, 380, 200):
        pen.path(whole(s.FRONT), "cut", True, MATT, 0.8)
    for side in (-1, 1):
        x = s.POCKET_IN if side > 0 else -s.POCKET_IN - s.POCKET_W
        pen.rect(x, s.POCKET_FROM, s.POCKET_W, s.POCKET_H, None, HexColor("#59616c"))
        for by in (0, 6):
            pen.path(
                [
                    (x + by, s.POCKET_FROM),
                    (x + by, s.POCKET_FROM + s.POCKET_H - by),
                    (x + s.POCKET_W - by, s.POCKET_FROM + s.POCKET_H - by),
                    (x + s.POCKET_W - by, s.POCKET_FROM),
                ],
                "now",
                width=0.9,
            )
        pen.path([(x - 3, s.FLAP_AT), (x + s.POCKET_W + 3, s.FLAP_AT)], "now")
    # The flap from the side: sewn upside down, then folded over its seam.
    for x, words in ((58, "sew"), (74, "fold down,\nsew again")):
        side = Pen(c, left + x, top - 66, 0.25)
        side.path([(0, 288), (0, 445)], "cut", colour=MATT, width=2.4)
        side.path([(0, 380), (22, 380), (22, 445)], "cut", colour=HexColor("#59616c"), width=1.6)
        if words == "sew":
            side.path([(3, 372), (3, 300)], "cut", colour=GREY, width=2.2)
            side.path([(-6, 367), (10, 367)], "now", width=1.8)
        else:
            side.path([(3, 372), (3, 361), (8, 360), (27, 374), (27, 436)], "cut", colour=GREY, width=2.2)
            side.path([(-6, 370), (14, 370)], "now", width=1.8)
        hint(Pen(c, left, top), (x + 1, 2.4), words, GREY, "centre")


def shoulder(c, left, top):
    """The front lies on the back, matt sides together, and meets it at one
    shoulder; beside it, the finished seam from its cut end."""
    a, b = s.BACK_PANEL["seam"]
    way = s.unit((b[0] - a[0], b[1] - a[1]))

    def over(p):
        """Turned over the seam: from the vest as worn to lying on the back."""
        d = (p[0] - a[0], p[1] - a[1])
        k = 2 * (d[0] * way[0] + d[1] * way[1])
        return (a[0] + way[0] * k - d[0], a[1] + way[1] * k - d[1])

    lower = whole(s.BACK_PANEL)
    upper = [over(s.mirror(p)) for p in whole(s.FRONT)]
    x0, y0, _, y1 = s.box(lower + upper)
    scale = 44 / (y1 - y0)
    pen = Pen(c, left + 1.5 - x0 * scale, top - y0 * scale, scale)
    pen.path(lower, "cut", True, MATT, 0.8)
    pen.path(upper, "cut", True, SHINY, 0.8)
    pen.path([a, b], "now", width=2)
    hint(pen, (70, 420), "B", white, "centre", 11, BOLD)
    middle = over(s.mirror((0, 330)))
    hint(pen, middle, "A", INK, "centre", 11, BOLD)

    pen = Pen(c, left + 63, top + 17, 0.62)
    ink = HexColor("#7b8591")
    pen.path([(-26, 0), (-1.5, 0), (0, 1.5), (0, 5), (13, 5)], "cut", colour=ink, width=2.6)
    pen.path([(27, 0), (2, 0), (1.4, 1.2), (2, 2.5), (13, 2.5)], "cut", colour=MATT, width=2.6)
    pen.path([(8, -5), (8, 10)], "now", width=1.8)
    hint(pen, (-14, -4), "A", INK, "centre", 9, BOLD)
    hint(pen, (20, -4), "B", INK, "centre", 9, BOLD)
    hint(pen, (0, -14), "opened, seen from the cut end", INK, "centre", 7, BOLD)
    hint(pen, (0, 18), "the extra cloth lies under\nthe back and is sewn flat", GREY, "centre")


def tape(c, left, top):
    k = 1.05
    gold = HexColor("#e0a800")
    for x, folded in ((5, False), (46, True)):
        pen = Pen(c, left + x, top + 20, k)
        pen.path([(-3, 0), (24, 0)], "cut", colour=MATT, width=4)
        if folded:
            pen.path(
                [(24, 2.1), (14, 2.1), (14, 3.6), (26.6, 3.6), (26.6, -3.6), (14, -3.6), (14, -2.1), (24, -2.1)],
                "cut", colour=gold, width=2,
            )
            pen.path([(16.5, -7), (16.5, 7)], "now", width=1.8)
        else:
            pen.path([(24, 2.1), (-3, 2.1)], "cut", colour=gold, width=2)
            pen.path([(14, -5), (14, 6)], "now", width=1.8)
        hint(pen, (-3, -3), "outside, matt", GREY)
        hint(pen, (-3, 7.4 if folded else 6), "inside", GREY)
        words = "over the edge, sewn from outside" if folded else "tape lies on the inside"
        hint(pen, (11, -11), words, INK, "centre", 7, BOLD)
    Pen(c, left, top).arrow((35, 20), (40, 20), False, GREY, 1.2, 2.4)
    hint(Pen(c, left, top), (42, 36), "seen from the cut end; 10 mm of tape shows on each side", GREY, "centre")


def straps(c, left, top):
    k = 0.42
    # The back's edge, from outside.
    pen = Pen(c, left + 1.5, top + 5, k)
    pen.rect(0, 0, 62, 78, None, MATT)
    pen.rect(62, 0, 5, 78, None, YELLOW)
    pen.rect(12, 26, 84, 25, "mark", WEB)
    pen.rect(16, 29, 20, 19, "now")
    pen.path([(16, 29), (36, 48)], "now")
    pen.path([(36, 29), (16, 48)], "now")
    hint(pen, (0, 90), "back, outside", GREY)
    # The front's edge from inside, with a loop and half a buckle.
    pen = Pen(c, left + 44, top + 5, k)
    pen.rect(0, 0, 46, 78, None, SHINY)
    pen.rect(46, 0, 5, 78, None, YELLOW)
    pen.rect(22, 26, 40, 25, "mark", WEB)
    pen.rect(25, 29, 18, 19, "now")
    pen.path([(25, 29), (43, 48)], "now")
    pen.path([(43, 29), (25, 48)], "now")
    pen.rect(58, 20, 26, 37, "mark", HexColor("#4a515b"))
    pen.rect(62, 25, 5, 27, None, white)
    pen.path([(84, 28), (92, 28), (92, 49), (84, 49)], "mark", True, HexColor("#4a515b"))
    hint(pen, (0, 90), "front, inside", GREY)


def pods(c, left, top):
    """Cut through a pod, the cloth and everything behind it."""
    pen = Pen(c, left + 31, top + 15.5, 0.72)
    far = 38
    pen.path([(-34, 0), (-34, -2.5), (-24.8, -18), (24.8, -18), (34, -2.5), (34, 0)], "mark", True, HexColor("#c9f3fd"))
    pen.rect(-31, -3.4, 62, 3, None, white)
    for side in (-1, 1):
        pen.rect(side * 22 - 1.5, -11, 3, 7, None, YELLOW)
        pen.strip((side * 13.8, -10), (6, 7), side * 38, None, INK)
    pen.rect(-far, 0.4, 2 * far, 1.4, None, MATT)
    pen.rect(-far + 4, 2, 2 * far - 8, 1.4, None, GREY)
    for x in (-33, 7):
        pen.rect(x, 3.8, 26, 4.5, "mark", white)
    for x in (-40, 18):
        pen.rect(x, 8.6, 22, 9, None, FOAM)
    pen.rect(-far - 2, 18, 2 * far + 4, 4, None, MESH)
    for side in (-1, 1):
        pen.path([(side * 10, 8), (side * 10, -8)], "cut", colour=RED, width=1.8)
        pen.path([(side * 10 - 3, 8.3), (side * 10 + 3, 8.3)], "cut", colour=RED, width=2.4)
    pen.path([(0, -3), (0, 13), (3, 16)], "cut", colour=INK, width=2.2)
    for y, to, words in (
        (-13, (27, -13), "pod, outside"),
        (-4.5, (37, 1), "cloth"),
        (1.5, (34, 2.7), "patch E"),
        (7.5, (33, 6), "printed ring"),
        (13.5, (40, 13), "foam"),
        (20.5, (40, 20), "lining"),
    ):
        pen.path([(46, y - 1), to], "mark")
        hint(pen, (47, y), words, INK)
    pen.path([(-10, 9), (-22, 25.5)], "mark", colour=RED)
    hint(pen, (-22, 28.5), "screw, from the inside", RED, "centre")


def lining(c, left, top):
    pen = Pen(c, left + 42, top + 3.8, 0.08)
    pen.path(whole(s.FRONT), "cut", True, SHINY, 0.8)
    for middle, angle in both(s.FRONT_TABS):
        pen.strip(middle, s.TAB, angle, "lining", SOFT)
    half = s.lining(s.FRONT)
    shape = [(-x, y) for x, y in half]
    pen.path(shape, "lining", True, MESH, 1)
    with pen.window(-180, -50, 180, 560):
        for i in range(-9, 1):
            for j in range(0, 26):
                p = (i * 20 + (j % 2) * 10, j * 20)
                if inside(p, shape):
                    pen.circle(p, 5, None, HexColor("#a9dfeb"))
    note = Pen(c, left, top)
    note.arrow((20, 24), (29, 24), False, RED, 1.4, 2.6)
    hint(note, (19, 21), "press on,\npeel off", INK, "right")
    hint(note, (60, 21), "hook strips\non the vest", CYAN)


def inside(p, shape):
    odd = False
    for (x0, y0), (x1, y1) in zip(shape, shape[1:] + shape[:1]):
        if (y0 > p[1]) != (y1 > p[1]):
            if p[0] < x0 + (p[1] - y0) * (x1 - x0) / (y1 - y0):
                odd = not odd
    return odd


STEPS = [
    (strips, "Strips and patches",
     "Work on the inside of A and B, the shiny side. Sew the 26 hook strips on the blue boxes, each all round. Sew a patch E behind each pod's place and a patch G behind each pocket. At the shoulders, cut the patch level with the cloth's edge. Sew the elastic loops, only at both ends: the last page shows what they hold."),
    (bolt, "The yellow bolt, F",
     "Cut it from yellow cloth that doesn't fray. Lay its cross on the chest pod's cross, on the outside of A. Hold it with a glue stick and sew round it with a close zigzag."),
    (pocket, "Two pockets, C",
     "Fold the top strip in twice and sew it. Sew two rows of soft tape under it. At each lower corner, bring the two cut edges together and sew them, 10 mm from the edge. The flat piece is now a box."),
    (flap, "Two flaps, D",
     "Sew the hook tape on. Fold the flap in the middle and sew both short sides. Turn it, push the corners out and sew round the three closed sides."),
    (on_front, "Pockets and flaps on the front",
     "Fold 10 mm of the pocket's edge under and sew it on along three sides, twice. Lay the flap upside down with its raw edge on the line above the pocket. Sew it, fold it down and sew again, 12 mm from the fold."),
    (shoulder, "The shoulders",
     "One shoulder at a time. Lay A on B, matt sides together, so the two notches meet. Sew 12 mm from the edge, twice. Open the vest, fold the extra cloth towards the back and sew it flat."),
    (tape, "Yellow tape round every edge",
     "Open the tape and sew it along the edge on the inside. Fold it over the edge to the outside and sew again, close to its fold. Pull it a little round the neck and the arms, and not at all round the lower corners."),
    (straps, "The straps",
     "Back: sew the end of each long strap on with a box and a cross. Front: pull each short loop through its buckle or slider and sew it the same way, over the tape. Buckles go on the wearer's left, sliders on the right. Fold each strap's loose end twice and sew it, so it can't slip out."),
    (pods, "The four pods",
     "Lay the printed ring on its mark, inside, and draw its five holes. Take it away. Melt the holes through cloth and patch with a hot tip, by an open window. Push the pod's cable through from outside and thread the ring on it. Turn the four screws, with washers, until the cloth can't move. On the shoulders, the foam's gap runs from front to back."),
    (lining, "The lining",
     "Join its two shoulders and sew a zigzag round its edge. Press a soft strip on each hook strip, put a dot of cloth glue on it and press the lining on. When it's dry, peel it off and sew the strips."),
]


def sewing_pages(c):
    for page, first in enumerate((0, 5)):
        c.setPageSize(A4)
        c.setFillColor(INK)
        c.setFont(BOLD, 14)
        words = "Sew it, in this order" if not page else "Sew it, the second half"
        c.drawString(15 * mm, 277 * mm, words)
        paragraph(
            c, 15, 26.5,
            "Red is what you sew in that step. Dark cloth is the matt outside, light grey is the shiny inside.",
            178, 9, PLAIN, GREY,
        )
        for i, (picture, title, text) in enumerate(STEPS[first : first + 5]):
            top = 33 + i * 51
            pen = Pen(c, 0, 0)
            pen.rect(15, top, STEP_WIDE, 47, "mark", HexColor("#fafbfc"), colour=PALE)
            picture(c, 15, top + 1.5)
            x, y = 109, top + 7
            dot(c, (x - 1.5) * mm, (297 - y + 1.2) * mm, str(first + i + 1))
            pen.text((x + 4, y), title, 11.5, BOLD)
            paragraph(c, x - 4, y + 7, text, 90, 9.3)
        c.showPage()


# --------------------------------------------------------------- the cables

WIRES = [
    ("chest", "Chest pod", ("chest",), RED),
    ("left", "Wearer's left shoulder", ("left",), HexColor("#0a7f45")),
    ("right", "Wearer's right shoulder", ("right",), HexColor("#6a42c8")),
    ("over", "Back pod, over the left shoulder", ("over", "back"), HexColor("#c56a00")),
    ("power", "Power bank, with its own USB cable", (), INK),
]


def cable_page(c):
    """The way of every cable, with the vest opened like a book."""
    c.setPageSize(A4)
    c.setFillColor(INK)
    c.setFont(BOLD, 14)
    c.drawString(15 * mm, 277 * mm, "Where the cables run")
    paragraph(
        c, 15, 26.5,
        "The vest from the inside, opened like a book, without its lining. Every cable starts at the box in the wearer's left pocket.",
        178, 9, PLAIN, GREY,
    )
    k, top = 0.2, 48
    back, front = Pen(c, 53, top, k), Pen(c, 149, top, k)
    held = [(pen, inside_of(pen, panel, "mark")) for pen, panel in ((back, s.BACK_PANEL), (front, s.FRONT))]
    for middle, across in (((0, s.CHEST), s.POD), ((0, s.BACK), s.POD)):
        (front if middle[1] == s.CHEST else back).circle(middle, across, "mark", GLOW)
    for side in (-1, 1):
        front.circle((side * s.SHOULDER_POD[0], s.SHOULDER_POD[1]), s.POD, "mark", GLOW)
    # What lies in the pockets, on the other side of the cloth.
    low = s.POCKET_FROM + s.POCKET_H
    for x, wide, high, words in ((-150, 100, 66, "box"), (40, 110, 70, "power\nbank")):
        front.path([(x, low - high), (x + wide, low - high), (x + wide, low), (x, low)], "sew", True)
        front.text((x + wide / 2 + (8 if words == "box" else 12), low - high / 2), words, 7.5, BOLD, INK, 0, "centre")

    def mirrored(points):
        return [(-x, y) for x, y in points]

    for name, _, _, colour in WIRES:
        front.path(mirrored(s.smooth(s.CABLES[name])), "cut", colour=colour, width=1.9)
    orange = WIRES[3][3]
    back.path(s.smooth(s.CABLES["back"]), "cut", colour=orange, width=1.9)
    for pen, places in held:
        for middle, angle in places:
            pen.strip(middle, s.LOOP_ELASTIC, angle, None, WEB)
    # From the front's seam to the back's.
    a, b = front.at(mirrored(s.CABLES["over"])[-1]), back.at(s.CABLES["back"][0])
    c.saveState()
    c.setStrokeColor(orange)
    c.setLineWidth(1.4)
    c.setDash([3, 2.4])
    c.bezier(a[0], a[1], a[0] - 14 * mm, a[1] + 7 * mm, b[0] + 12 * mm, b[1] + 16 * mm, b[0], b[1])
    c.restoreState()
    for i, p in enumerate(((0, s.CHEST), (-s.SHOULDER_POD[0], s.SHOULDER_POD[1]), s.SHOULDER_POD)):
        dot(c, *front.at(p), str(i + 1))
    dot(c, *back.at((0, s.BACK)), "4")
    dot(c, *front.at((0, 437)), "5")
    hint(back, (0, 330), "B  back", INK, "centre", 11, BOLD)
    hint(front, (0, 60), "A  front", INK, "centre", 11, BOLD)
    page = Pen(c, 0, 0)
    hint(page, (102, 104), "wearer's\nleft side", GREY, "centre", 7.5, BOLD)

    # How long each cable is.
    y = 164
    page.text((15, y), "Cut them this long", 11.5, BOLD)
    for i, (_, words, names, colour) in enumerate(WIRES):
        y += 7.2
        dot(c, 18 * mm, (297 - y + 1.2) * mm, str(i + 1))
        page.path([(23, y - 1.2), (31, y - 1.2)], "cut", colour=colour, width=2.4)
        page.text((34, y), words, 9.3)
        if names:
            page.text((104, y), f"{s.cable_to_cut(*names)} mm", 9.3, BOLD, INK, 0, "right")
    paragraph(c, 15, y + 7, "20 cm of each is for the pod, a loose bend and the plug in the box.", 92, 8.5, PLAIN, GREY)

    # The opening and a loop, close up.
    pen = Pen(c, 135, 184, 0.72)
    page.text((113, 164), "An opening, from the inside", 11.5, BOLD)
    pen.strip((0, 0), s.OPENING_PATCH, 0, "cut", PATCH)
    for more in (4, 8):
        pen.strip((0, 0), (s.OPENING[0] + more, s.OPENING[1] + more), 0, "now")
    pen.strip((0, 0), s.OPENING, 0, None, INK)
    page.text((157, 176), "Patch G. Sew round the\nopening twice, cut it out\ninside the stitches and\nseal its edge with the\nhot tip.", 8.5)
    page.text((113, 208), "A loop, from its side", 11.5, BOLD)
    pen = Pen(c, 135, 217, 0.72)
    pen.path([(-32, 5), (32, 5)], "cut", colour=MATT, width=3)
    pen.path([(-25, 2.6), (-14, 2.6), (-9, -4.6), (9, -4.6), (14, 2.6), (25, 2.6)], "cut", colour=GREY, width=2)
    for x, colour in ((-4, WIRES[1][3]), (4, orange)):
        pen.circle((x, -0.4), 6, None, colour)
    for x in (-20, 20):
        pen.path([(x, -2), (x, 8)], "now")
    page.text((162, 215), "50 mm of elastic,\nsewn at both ends", 8.5)

    y = 236
    for i, words in enumerate((
        "The openings and the loops belong to step 1 of the sewing, while the cloth is still flat.",
        "Each pod comes with its cable soldered on. Lead the free end through the loops and the left opening into the pocket.",
        "Tie each cable to its pod's light core, inside the pod, with a cable tie, and leave a loose bend of 3 cm below each shoulder. Then a pull never reaches the solder.",
        "Write 1 to 4 on the plugs: they look the same, and they sit side by side in the box.",
        "Switch on and test all four pods before you press the lining on.",
    ), 1):
        page.text((15, y), str(i), 9.5, BOLD)
        y = paragraph(c, 20, y, words, 172) + 1.6
    page.text((15, y + 4), "To change a pod later", 9.5, BOLD)
    paragraph(
        c, 15, y + 9,
        "Press the lining off. Open the box and pull that pod's plug. Undo the pod's four screws and pull its cable out: the plug passes through every hole on the way.",
        178,
    )
    c.showPage()
