"""Draws the vest's sewing pattern at full size.

    python pattern.py [folder]

Writes `barq-vest-pattern-a4.pdf`, to print at home and glue together, and
`barq-vest-pattern-a1.pdf`, one sheet for a copy shop. Needs reportlab.
"""

import sys
from math import ceil, cos, radians, sin
from pathlib import Path

from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.units import mm
from reportlab.pdfgen.canvas import Canvas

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
    YELLOW,
    Pen,
    dot,
    paragraph,
    turned,
)
from sewing import cable_page, sewing_pages

EDGE = 10  # a printer's blank margin
WIDE, TALL = 297 - 2 * EDGE, 210 - 2 * EDGE  # what a page on its side shows
OVERLAP = 10
STEP = TALL - OVERLAP


# ---------------------------------------------------------------- the pieces


def pod(pen, p, name, angle=0, across=False):
    """A pod's place: the patch behind it, its outline and its holes. Across:
    its screws sit wider than high, because the sensors look along the strap."""
    pen.strip(p, (s.PATCH, s.PATCH), angle, "sew")
    pen.circle(p, s.POD, "mark", HexColor("#e6fbff"))
    pen.circle(p, s.CABLE_HOLE, "mark", white)
    for x, y in s.SCREWS:
        place = (y, x) if across else (x, y)
        pen.circle(turned(place, p, angle), s.SCREW_HOLE, "mark", white)
    if name:
        pen.text(s.add(p, (0, -20)), name, 9, BOLD, CYAN, 0, "centre")
        pen.text(s.add(p, (0, 20)), "lay the printed\nring here", 7, PLAIN, GREY, 0, "centre")


def hooks(pen, places):
    for middle, angle in places:
        pen.strip(middle, s.TAB, angle, "lining", HexColor("#eefbfd"))


def elastic(pen, place, words, only=""):
    """A loop that holds the cables, on the inside."""
    middle, angle = place
    pen.strip(middle, s.LOOP_ELASTIC, angle, "mark", HexColor("#f4f2fb"))
    if words:
        pen.text(s.add(middle, (0, -0.5 if only else 1)), "elastic loop", 7, BOLD, GREY, 0, "centre")
        pen.text(s.add(middle, (0, 3)), only, 6.5, PLAIN, GREY, 0, "centre")


def panel_lines(pen, panel, words):
    """What both panels share."""
    pen.path(s.outline(panel), "cut")
    pen.path(s.lining(panel), "lining")
    pen.path(panel["seam"], "sew")
    top, low = panel["neck"][0][1], s.HEM
    pen.path([(0, top - 6), (0, low + 3)], "middle")
    if words:
        pen.text((-2.5, low - 60), "MIDDLE LINE: turn the paper over here", 7, BOLD, GREY, -90)
        # A notch, so both panels meet at the same place.
        middle = [(a + b) / 2 for a, b in zip(*panel["seam"])]
        edge = s.beyond(panel["seam"], s.SEAM)
        out = [(a + b) / 2 for a, b in zip(*edge)]
        pen.path([middle, out], "cut")


def front(pen, words=True):
    pocket_fill = HexColor("#fff7da")
    pen.rect(s.POCKET_IN, s.POCKET_FROM, s.POCKET_W, s.POCKET_H, "sew", pocket_fill)
    flap = s.POCKET_IN - (s.FLAP_W - s.POCKET_W) / 2
    pen.path([(flap, s.FLAP_AT), (flap + s.FLAP_W, s.FLAP_AT)], "sew")
    pen.strip(s.OPENING_AT, s.OPENING_PATCH, 0, "sew")
    pen.strip(s.OPENING_AT, s.OPENING, 0, "cut", white)
    hooks(pen, s.FRONT_TABS)
    for place in s.SIDE_LOOPS:
        elastic(pen, place, words)
    elastic(pen, s.CHEST_LOOP, words, "wearer's left only")
    pod(pen, (0, s.CHEST), words and "Chest pod")
    pod(pen, s.SHOULDER_POD, words and "Shoulder pod", s.SLOPE, True)
    for y in s.STRAPS:
        pen.rect(s.SIDE - 28, y - s.WEBBING / 2, 28, s.WEBBING, "mark", pocket_fill)
    pen.path([s.add(s.NECK, s.ALONG, -4), s.add(s.TIP, s.ALONG, 4)], "middle")
    panel_lines(pen, s.FRONT, words)
    if not words:
        return
    pen.text((30, 394), "C  Pocket, one on each side", 9, BOLD)
    pen.text((30, 399), "Sew round three sides, twice.", 7, PLAIN, GREY)
    pen.text((60, 420), "Opening for the cables", 7.5, BOLD)
    pen.text((60, 424), "Sew patch G behind it, on the inside.\nSew twice round the opening, then cut it out.", 7, PLAIN, GREY)
    pen.text((20, s.FLAP_AT - 2), "D  Flap: sew its raw edge along this line", 7.5, BOLD)
    for y in s.STRAPS:
        pen.text((s.SIDE - 30, y - 5), "short loop,", 7, BOLD, INK, 0, "right")
        pen.text((s.SIDE - 30, y - 1.6), "on the inside.", 7, PLAIN, GREY, 0, "right")
        pen.text((s.SIDE - 30, y + 1.8), "Wearer's left: buckle", 7, PLAIN, GREY, 0, "right")
        pen.text((s.SIDE - 30, y + 5.2), "Wearer's right: slider", 7, PLAIN, GREY, 0, "right")
    pen.text((8, 292), "A  FRONT", 20, BOLD)
    pen.text((8, 297.5), "Strong cloth: cut 1 whole panel.\nLining: cut 1 along the blue line.", 7, PLAIN, GREY)
    pen.arrow((122, 196), (122, 240))
    pen.text((119, 214), "threads of the cloth\nrun this way", 7, PLAIN, GREY, 0, "right")
    top = s.add(s.TIP, s.ALONG, 6)
    pen.text(top, "top of the\nshoulder", 7, BOLD, GREY)


def back(pen, words=True):
    hooks(pen, s.BACK_TABS)
    for place in s.BACK_LOOPS:
        elastic(pen, place, words, "wearer's left only")
    pod(pen, (0, s.BACK), words and "Back pod")
    fill = HexColor("#fff7da")
    for y in s.STRAPS:
        x = s.SIDE - s.STRAP_IN
        pen.rect(x - 30, y - s.WEBBING / 2, 30, s.WEBBING, "mark", fill)
        pen.path([(x, y - s.WEBBING / 2), (s.SIDE + 6, y - s.WEBBING / 2)], "sew")
        pen.path([(x, y + s.WEBBING / 2), (s.SIDE + 6, y + s.WEBBING / 2)], "sew")
    panel_lines(pen, s.BACK_PANEL, words)
    if not words:
        return
    for y in s.STRAPS:
        pen.text((s.SIDE - s.STRAP_IN - 33, y - 3), "long strap,", 7, BOLD, INK, 0, "right")
        pen.text((s.SIDE - s.STRAP_IN - 33, y + 0.4), "on the outside:", 7, PLAIN, GREY, 0, "right")
        pen.text((s.SIDE - s.STRAP_IN - 33, y + 3.8), "sew a box with a cross", 7, PLAIN, GREY, 0, "right")
    pen.text((40, 355), "B  BACK", 20, BOLD)
    pen.text((40, 361), "Strong cloth: cut 1 whole panel. Lining: cut 1 along the blue line.", 7, PLAIN, GREY)
    pen.arrow((62, 170), (62, 230))
    pen.text((66, 200), "threads of the cloth\nrun this way", 7, PLAIN, GREY)


def pocket(pen, words=True):
    pen.path(s.pocket(), "cut", True)
    half, deep = s.POCKET_W / 2, s.POCKET_D
    low = s.POCKET_H + deep
    pen.path([(-half - deep, 0), (half + deep, 0)], "middle")
    for side in (-1, 1):
        pen.path([(side * (half + deep), 0), (side * (half + deep), s.POCKET_H)], "sew")
        pen.path([(side * half, 0), (side * half, s.POCKET_H)], "middle")
    pen.path([(-half, s.POCKET_H), (half, s.POCKET_H)], "middle")
    pen.path([(-half, low), (half, low)], "sew")
    for row in range(2):
        y = s.CLOSER_POCKET + row * s.CLOSER[1]
        pen.rect(-s.CLOSER[0] / 2, y, *s.CLOSER, "lining", HexColor("#eefbfd"))
        if words:
            pen.text((0, y + 11), "soft tape", 7, PLAIN, CYAN, 0, "centre")
    if not words:
        return
    pen.text((0, 72), "C  POCKET", 20, BOLD, INK, 0, "centre")
    pen.text((0, 78), "Strong cloth: cut 2", 8, PLAIN, GREY, 0, "centre")
    pen.text((0, -10), "hem: fold this strip in twice, sew", 7, PLAIN, GREY, 0, "centre")
    pen.text((-half - deep / 2 + 1, 62), f"side wall, {deep} mm", 7, PLAIN, GREY, -90)
    pen.text((0, s.POCKET_H + 14), f"bottom wall, {deep} mm", 7, PLAIN, GREY, 0, "centre")
    corner = (-half - deep - s.POCKET_SEAM, low + s.POCKET_SEAM)
    pen.text(s.add(corner, (1, -11)), "cut this\nsquare off", 7, BOLD, INK)
    pen.text((half + 11, low + 2), "and this\none", 7, BOLD, INK)


def flap(pen, words=True):
    half, tall = s.FLAP_W / 2, s.FLAP_H
    pen.path(s.flap(), "cut", True)
    pen.path([(-half, -tall), (half, -tall)], "sew")
    pen.path([(-half, tall), (half, tall)], "sew")
    for side in (-1, 1):
        pen.path([(side * half, -tall), (side * half, tall)], "sew")
    pen.path([(-half - 6, 0), (half + 6, 0)], "middle")
    pen.rect(-s.CLOSER[0] / 2, s.CLOSER_FLAP, *s.CLOSER, "lining", HexColor("#eefbfd"))
    if not words:
        return
    pen.text((0, s.CLOSER_FLAP + 11), "hook tape", 7, PLAIN, CYAN, 0, "centre")
    pen.text((0, -28), "D  FLAP", 20, BOLD, INK, 0, "centre")
    pen.text((0, -22), "Strong cloth: cut 2", 8, PLAIN, GREY, 0, "centre")
    pen.text((0, -2), "fold here", 7, BOLD, GREY, 0, "centre")


def patch(pen, words=True):
    half = s.PATCH / 2
    pen.rect(-half, -half, s.PATCH, s.PATCH, "cut")
    pen.circle((0, 0), s.POD, "mark")
    pen.cross((0, 0), 5)
    if words:
        pen.text((0, -14), "E  PATCH", 14, BOLD, INK, 0, "centre")
        pen.text((0, 12), "Strong cloth: cut 4,\none behind each pod", 7, PLAIN, GREY, 0, "centre")


def opening_patch(pen, words=True):
    pen.strip((0, 0), s.OPENING_PATCH, 0, "cut")
    pen.strip((0, 0), s.OPENING, 0, "sew")
    if words:
        pen.text((0, 1.6), "G", 14, BOLD, INK, 0, "centre")
        pen.text((0, 22), "Strong cloth: cut 2, one\nbehind each cable opening", 7, PLAIN, GREY, 0, "centre")


def bolt(pen, words=True):
    """Drawn round the chest pod's middle, which is where its cross goes."""
    pen.path([(x, y - s.CHEST) for x, y in s.BOLT], "cut", True)
    pen.path([(0, -26), (0, 27)], "middle")
    pen.cross((0, 0), 5)
    if not words:
        return
    pen.text((-54, 4), "F  BOLT", 20, BOLD)
    pen.text((-54, 10), "Yellow cloth that doesn't fray: cut 1", 7.5, PLAIN, GREY)
    pen.text((10, 20), "This line and cross go on the\nmiddle line and cross of A.", 7, PLAIN, GREY)


# ------------------------------------------------------------- the small views


def worn(canvas, left, top, scale, view):
    """The finished vest from the front or the back."""
    pen = Pen(canvas, left, top, scale)
    panel = s.FRONT if view == "front" else s.BACK_PANEL
    depth = s.NECK_FRONT if view == "front" else s.NECK_BACK
    half = [*s.neck_edge(depth)[::-1], *s.arm_edge()]
    straps = []
    for side in (-1, 1):
        for y in s.STRAPS:
            x = s.SIDE - (0 if view == "front" else s.STRAP_IN)
            straps.append([(side * x, y), (side * (s.SIDE + 22), y)])
    if view == "front":
        for a, b in straps:
            pen.path([a, b], "cut", width=s.WEBBING * scale * mm)
    pen.path(s.whole(half), "cut", True, CLOTH, width=2.6)
    for part in (half, [(-x, y) for x, y in half]):
        pen.path(part, "cut", width=1.6, colour=YELLOW)
    if view == "front":
        pen.path(s.BOLT, None, True, YELLOW)
    if view == "back":
        for a, b in straps:
            pen.path([a, b], "cut", width=s.WEBBING * scale * mm)
            pen.circle(a, 4, None, YELLOW)
    middle = (0, s.CHEST if view == "front" else s.BACK)
    pen.circle(middle, s.POD, "mark", GLOW)
    pen.circle(middle, s.POD * 0.45, None, white)
    # On top of the shoulders, so seen from the side.
    for side in (-1, 1):
        dome = []
        for i in range(25):
            turn = radians(180 - i * 7.5)
            x, y = s.POD / 2 * cos(turn), 20 * sin(turn)
            p = s.add(s.add(s.SHOULDER_POD, s.ALONG, x), s.DOWN, -y)
            dome.append((side * p[0], p[1]))
        pen.path(dome, "mark", True, GLOW)
    if view == "front":
        for side in (-1, 1):
            x = s.POCKET_IN if side > 0 else -s.POCKET_IN - s.POCKET_W
            pen.rect(x, s.POCKET_FROM, s.POCKET_W, s.POCKET_H, "mark", HexColor("#4a515b"))
            pen.rect(x - 3, s.FLAP_AT, s.FLAP_W, s.FLAP_H, "mark", HexColor("#59616c"))
    return pen


def tag(pen, p, letter, to=None):
    """A letter in a yellow dot, with a line to its place."""
    if to:
        pen.path([p, to], "mark", width=0.8)
    dot(pen.c, *pen.at(p), letter)


# ------------------------------------------------------------------- the pages


def steps(c, x, y, title, lines, width):
    c.setFillColor(INK)
    c.setFont(BOLD, 12.5)
    c.drawString(x * mm, c._pagesize[1] - y * mm, title)
    y += 6.5
    for i, words in enumerate(lines, 1):
        c.setFillColor(INK)
        c.setFont(BOLD, 9.5)
        c.drawString(x * mm, c._pagesize[1] - y * mm, f"{i}")
        y = paragraph(c, x + 5, y, words, width - 5) + 1.2
    return y + 2.5


def cover(c):
    c.setPageSize(A4)
    c.setFillColor(INK)
    c.rect(0, 297 * mm - 34 * mm, 210 * mm, 34 * mm, stroke=0, fill=1)
    c.setFillColor(YELLOW)
    c.setFont(BOLD, 26)
    c.drawString(15 * mm, (297 - 17) * mm, "BARQ vest")
    c.setFillColor(white)
    c.setFont(PLAIN, 13)
    c.drawString(15 * mm, (297 - 25.5) * mm, "Sewing pattern at full size. One size, for a chest of 80 to 125 cm.")

    scale = 0.17
    front_pen = worn(c, 56, 46, scale, "front")
    back_pen = worn(c, 154, 46, scale, "back")
    c.setFillColor(GREY)
    c.setFont(BOLD, 9)
    c.drawCentredString(56 * mm, (297 - 137) * mm, "Front")
    c.drawCentredString(154 * mm, (297 - 137) * mm, "Back")
    c.setFont(PLAIN, 8)
    c.drawCentredString(154 * mm, (297 - 141) * mm, "E and G are patches on the inside.")
    tag(front_pen, (-262, 215), "A", (-120, 215))
    tag(front_pen, (-262, 330), "C", (-120, 430))
    tag(front_pen, (262, 350), "D", (120, 385))
    tag(front_pen, (262, 215), "F", (106, 176))
    tag(back_pen, (262, 120), "B", (110, 160))

    y = steps(
        c, 15, 147, "Print it",
        [
            'Print all pages on A4 paper at 100 %. In the print window choose "actual size", never "fit to page".',
            "Measure the two rulers on this page. Each must be exactly 100 mm. If not, change the print window and print again.",
            "Each panel is three pages. Cut page 2 along its top line, lay it over the grey strip of page 1 so the diamonds meet, and glue. Do the same with page 3.",
        ],
        118,
    )
    y = steps(
        c, 15, y, "Cut the cloth",
        [
            "Cut the paper out along the thick lines. For A and B it shows one half.",
            "Draw round it on the cloth with chalk, turn it over along the middle line, and draw round it again.",
            "Copy the marks. Tape and cable loops go on the shiny inside; pockets, flaps, bolt and long straps on the matt outside.",
            "The outside edges need no extra cloth: yellow tape wraps them. The seams' extra cloth is already drawn.",
        ],
        118,
    )
    paragraph(
        c, 15, y,
        "Nobody has sewn this vest yet. Make the first one from cheap cloth, try it on a small and a large person, and only then cut the good cloth.",
        118, 9.5, BOLD,
    )

    # Rulers to check the printer with.
    pen = Pen(c, 148, 180)
    pen.path([(0, 0), (0, 100)], "cut")
    for i in range(11):
        pen.path([(0, i * 10), (5 if i % 5 else 9, i * 10)], "cut", width=0.8)
    pen.text((-2.5, 57), "100 mm", 9, BOLD, INK, -90)
    low = Pen(c, 15, 285)
    low.path([(0, 0), (100, 0)], "cut")
    for i in range(11):
        low.path([(i * 10, 0), (i * 10, -5 if i % 5 else -9)], "cut", width=0.8)
    low.text((53, -5.6), "100 mm", 9, BOLD)

    key = [
        ("cut", "cut here"),
        ("sew", "sew here, or a piece's place"),
        ("middle", "fold, or the middle line"),
        ("lining", "the lining and its tape"),
    ]
    pen = Pen(c, 160, 186)
    pen.text((0, 0), "The lines", 11, BOLD)
    for i, (style, words) in enumerate(key):
        y = 9 + i * 12
        pen.path([(0, y), (28, y)], style)
        pen.text((0, y + 4.4), words, 8, PLAIN, GREY)
    c.showPage()


def cut_list(c):
    c.setPageSize(A4)
    height = 297

    def title(y, words):
        c.setFillColor(INK)
        c.setFont(BOLD, 14)
        c.drawString(15 * mm, (height - y) * mm, words)

    def table(y, widths, rows):
        for i, row in enumerate(rows):
            x, tallest = 15, 1
            for words, wide in zip(row, widths):
                font = BOLD if i == 0 or words == row[0] else PLAIN
                lines, line = [], ""
                for word in words.split():
                    longer = f"{line} {word}".strip()
                    if c.stringWidth(longer, font, 8.6) > (wide - 3) * mm and line:
                        lines.append(line)
                        line = word
                    else:
                        line = longer
                lines.append(line)
                c.setFont(font, 8.6)
                c.setFillColor(GREY if i == 0 else INK)
                for k, words_line in enumerate(lines):
                    c.drawString(x * mm, (height - y - 3.9 * k) * mm, words_line)
                tallest = max(tallest, len(lines))
                x += wide
            y += 3.9 * (tallest - 1) + 2.4
            c.setStrokeColor(PALE)
            c.setLineWidth(0.8)
            c.line(15 * mm, (height - y) * mm, 195 * mm, (height - y) * mm)
            y += 4.1
        return y

    x0, y0, x1, y1 = s.box(s.outline(s.FRONT))
    b0, a0, b1, a1 = s.box(s.outline(s.BACK_PANEL))
    left, high, right, low = s.box(s.BOLT)
    bolt_size = f"{right - left:.0f} x {low - high:.0f}"
    title(16, "What to cut for one vest")
    y = table(
        23.5,
        (32, 47, 17, 32, 52),
        [
            ("Piece", "From", "Pieces", "Size, mm", "Good to know"),
            ("A Front", "strong cloth", "1", f"{2 * x1:.0f} x {y1 - y0:.0f}", "Draw half, turn over, draw the other half"),
            ("B Back", "strong cloth", "1", f"{2 * b1:.0f} x {a1 - a0:.0f}", "The same way"),
            ("C Pocket", "strong cloth", "2", "220 x 155", "Two corners cut out"),
            ("D Flap", "strong cloth", "2", "176 x 160", "Folded double"),
            ("E Patch", "strong cloth", "4", f"{s.PATCH} x {s.PATCH}", "Behind each pod, so its screws can't tear out"),
            ("F Bolt", "yellow cloth that doesn't fray", "1", bolt_size, "Thin imitation leather or felt. Lay the paper on its good side"),
            ("G Opening", "strong cloth", "2", "{} x {}".format(*s.OPENING_PATCH), "Behind each pocket, where the cables pass"),
            ("Lining", "soft mesh, 3 to 4 mm thick", "1 + 1", "blue lines on A and B", "Front and back. Make two sets: one on, one in the wash"),
        ],
    )
    title(y + 4.5, "What to cut to length for one vest")
    hooks_total = 2 * (len(s.FRONT_TABS) + len(s.BACK_TABS))
    cables = [s.cable_to_cut(*names) for names in (("chest",), ("left",), ("right",), ("over", "back"))]
    y = table(
        y + 12,
        (45, 40, 27, 68),
        [
            ("What", "Which", "Cut", "Where it goes"),
            ("Long strap", "webbing, 25 mm", f"4 x {s.STRAP}", "On the back panel, two on each side"),
            ("Short loop", "webbing, 25 mm", f"4 x {s.LOOP}", "On the front: buckles on the wearer's left, sliders on the right"),
            ("Strap keeper", "elastic, 25 mm", f"4 x {s.KEEPER}", "A ring round each strap that holds its loose end"),
            ("Cable loop", "elastic, 25 mm", f"{s.LOOPS} x {s.LOOP_ELASTIC[0]}", "On the vest's inside, sewn only at both ends"),
            ("Cable", "thin, with 5 wires", "{}, {}, {}, {}".format(*cables), "Chest, left shoulder, right shoulder, back. The last page shows their way"),
            ("Edge tape, neck", "stretchy bias tape, 40 mm", f"1 x {ceil(s.NECK_ROUND / 50) * 50 + 50}", "Folded over the neck's edge, 10 mm on each side"),
            ("Edge tape, outside", "the same", f"1 x {ceil(s.OUTER_ROUND / 50) * 50 + 50}", "Folded over the whole outside edge, in one round"),
            ("Hook tape (rough)", "20 mm wide", f"{hooks_total} x {s.TAB[0]}, 2 x {s.CLOSER[0]}", "On the vest's inside, and one under each flap"),
            ("Soft tape", "20 mm wide", f"{hooks_total} x {s.TAB[0]}, 4 x {s.CLOSER[0]}", "On each lining, and two rows on each pocket"),
        ],
    )
    title(y + 4.5, "What to buy, with two linings for each vest")
    short, wide = hooks_total * s.TAB[0] / 1000, s.CLOSER[0] / 1000
    webbing = (4 * s.STRAP + 4 * s.LOOP) / 1000
    binding = (ceil(s.NECK_ROUND / 50) * 50 + ceil(s.OUTER_ROUND / 50) * 50 + 100) / 1000

    def metres(name, value):
        """A little more than needed, for 1, 4 and 6 vests."""
        return (name, *(f"{ceil(value * n * 1.05 * 10 - 1e-9) / 10:.1f} m" for n in (1, 4, 6)))

    y = table(
        y + 12,
        (75, 35, 35, 35),
        [
            ("What", "1 vest", "4 vests", "6 vests"),
            # Laid out by hand: see the last page.
            ("Strong cloth, 150 cm wide", "0.6 m", "1.7 m", "2.5 m"),
            ("Soft mesh, 150 cm wide", "1.1 m", "2.7 m", "3.8 m"),
            metres("Webbing, 25 mm", webbing),
            metres("Edge tape, 40 mm, stretchy", binding),
            metres("Hook tape, 20 mm", short + 2 * wide),
            metres("Soft tape, 20 mm", 2 * short + 4 * wide),
            metres("Elastic, 25 mm", (4 * s.KEEPER + s.LOOPS * s.LOOP_ELASTIC[0]) / 1000),
            metres("Thin cable with 5 wires", sum(cables) / 1000),
            ("Buckles and sliders, 25 mm", "2 and 2", "8 and 8", "12 and 12"),
            ("Yellow cloth for the bolt", "25 x 20 cm", "50 x 40 cm", "75 x 40 cm"),
            ("Strong polyester thread, 200 m", "1 spool", "3 spools", "5 spools"),
        ],
    )
    c.showPage()


def tile_pages(c, name, letter, draw, start):
    """A panel over three pages on their side."""
    for i in range(3):
        c.setPageSize(landscape(A4))
        y0 = start + i * STEP
        pen = Pen(c, EDGE + 12, EDGE - y0)
        c.saveState()
        window = c.beginPath()
        window.rect(EDGE * mm, EDGE * mm, WIDE * mm, TALL * mm)
        c.clipPath(window, stroke=0, fill=0)
        if i < 2:
            pen.rect(-12, y0 + STEP, WIDE, OVERLAP, None, PALE)
        draw(pen)
        # The diamonds lie in the strip both pages show.
        for row in (i, i + 1):
            if 0 < row < 3:
                for x in (30, 130):
                    y = start + row * STEP + OVERLAP / 2
                    pen.path([(x, y - 4), (x + 4, y), (x, y + 4), (x - 4, y)], "mark", True, INK)
        c.restoreState()
        frame = Pen(c, EDGE, EDGE)
        if i:
            frame.path([(0, 0), (WIDE, 0)], "cut", width=0.8)
            frame.text((WIDE - 1, -2), "cut along this line, lay it over the grey strip", 7.5, BOLD, INK, 0, "right")
        if i < 2:
            frame.text((WIDE - 1, TALL - 3.5), f"page {letter}{i + 2} goes over this strip", 7.5, BOLD, INK, 0, "right")
        # At the side: which page this is.
        side = Pen(c, EDGE + WIDE - 46, EDGE + 14)
        side.text((0, 0), f"{letter}{i + 1}", 30, BOLD)
        side.text((0, 6), f"{name}, page {i + 1} of 3", 8.5, PLAIN, GREY)
        small = Pen(c, EDGE + WIDE - 44, EDGE + 34 - start * 0.13, 0.13)
        small.rect(-12, y0, WIDE, TALL, None, HexColor("#fff0bf"))
        draw(small, False)
        c.showPage()


def small_pages(c):
    c.setPageSize(landscape(A4))
    pocket(Pen(c, 130, 50))
    side = Pen(c, 248, 40)
    side.text((0, 0), "C", 30, BOLD)
    side.text((0, 6), "Pocket", 8.5, PLAIN, GREY)
    c.showPage()
    c.setPageSize(landscape(A4))
    flap(Pen(c, 105, 100))
    patch(Pen(c, 244, 90))
    opening_patch(Pen(c, 244, 158))
    c.showPage()
    c.setPageSize(landscape(A4))
    # As high as a printer can print, so it sits exactly between the margins.
    bolt(Pen(c, 142, EDGE + s.CHEST - s.box(s.BOLT)[1]))
    c.showPage()


def layout(c):
    """How the pieces lie on the cloth, so little is wasted."""
    c.setPageSize(A4)
    c.setFillColor(INK)
    c.setFont(BOLD, 14)
    c.drawString(15 * mm, 277 * mm, "How to lay the pieces on the cloth")
    paragraph(
        c, 15, 28,
        "Cloth 150 cm wide. Lay it with the shiny coated side up and draw on that side. All panels point the same way, along the cloth's length.",
        178,
    )
    scale = 0.088
    gap = 12

    def whole(panel, left, top, pen, letter):
        shape = s.whole(s.outline(panel))
        x0, y0, x1, y1 = s.box(shape)
        pen.path([(left + x1 + x, top - y0 + y) for x, y in shape], "cut", True, HexColor("#cfd4da"), 0.8)
        pen.text((left + x1, top - y0 + 300), letter, 13, BOLD, INK, 0, "centre")
        return 2 * x1, y1 - y0

    def piece(points, left, top, pen, letter):
        x0, y0, x1, y1 = s.box(points)
        pen.path([(left - x0 + x, top - y0 + y) for x, y in points], "cut", True, HexColor("#fff0bf"), 0.6)
        size = 8 if y1 - y0 > 60 else 6
        pen.text((left + (x1 - x0) / 2, top + (y1 - y0) / 2 + size * 2), letter, size, BOLD, INK, 0, "centre")

    square = [(0, 0), (s.PATCH, 0), (s.PATCH, s.PATCH), (0, s.PATCH)]
    wide, high = s.OPENING_PATCH
    small_patch = [(0, 0), (wide, 0), (wide, high), (0, high)]
    front_wide = 2 * s.box(s.outline(s.FRONT))[2]
    back_wide = 2 * s.box(s.outline(s.BACK_PANEL))[2]

    def draw(top, title, length, rows, small):
        c.setFillColor(INK)
        c.setFont(BOLD, 11)
        c.drawString(15 * mm, (297 - top) * mm, title)
        pen = Pen(c, 15, top + 4, scale)
        pen.rect(0, 0, 1500, length, "mark", white)
        y = gap
        for row in rows:
            x, tall = gap, 0
            for letter in row:
                wide, high = whole(s.FRONT if letter == "A" else s.BACK_PANEL, x, y, pen, letter)
                x += wide + gap
                tall = max(tall, high)
            y += tall + gap
        for points, x, y, letter in small:
            piece(points, x, y, pen, letter)
        pen.text((750, length + 34), f"{length / 1000:.1f} m of cloth", 8.5, BOLD, GREY, 0, "centre")

    x = 4 * gap + front_wide + back_wide
    small = [(s.pocket(), x, gap, "C"), (s.pocket(), x + 235, gap, "C")]
    small += [(s.flap(), x, 185, "D"), (s.flap(), x + 190, 185, "D")]
    small += [(square, x + i * 95, 365, "E") for i in range(4)]
    small += [(small_patch, x + 380, 365 + i * 45, "G") for i in range(2)]
    draw(46, "One vest", 600, [("A", "B")], small)

    rows = [("A", "A", "A"), ("A", "B", "B"), ("B", "B")]
    x = 4 * gap + 3 * front_wide
    small = [(s.flap(), x, gap + i * 172, "D") for i in range(3)]
    x = 4 * gap + front_wide + 2 * back_wide
    small += [(s.pocket(), x, 572 + i * 167, "C") for i in range(3)]
    x, y = 3 * gap + 2 * back_wide, 1130
    small += [(s.pocket(), x + i % 3 * 232, y + i // 3 * 167, "C") for i in range(5)]
    small += [(s.flap(), x + 2 * 232, y + 167, "D")]
    small += [(s.flap(), x + i * 188, y + 2 * 170, "D") for i in range(4)]
    # The neck holes give the patches.
    small += [
        (square, gap + front_wide / 2 + (i % 2) * 88 - 84, top + (i // 2) * 84 + 4, "E")
        for top in (gap,)
        for i in range(2)
    ]
    draw(118, "Four vests", 1700, rows, small)
    paragraph(
        c, 15, 280,
        "The other patches (E) and the small ones (G) come from the neck holes too. The lining lies the same way on the mesh.",
        178, 9, PLAIN, GREY,
    )
    c.showPage()


def big_sheet(path):
    """Everything on one A1 sheet."""
    c = Canvas(str(path), pagesize=(841 * mm, 594 * mm))
    c.setTitle("BARQ vest: sewing pattern on one A1 sheet")
    front(Pen(c, 56, 24 + 44))
    back(Pen(c, 304, 24 + 44))
    pocket(Pen(c, 712, 38))
    flap(Pen(c, 602, 258))
    patch(Pen(c, 776, 240))
    opening_patch(Pen(c, 776, 306))
    bolt(Pen(c, 632, 414))
    pen = Pen(c, 625, 474)
    pen.text((0, 0), "BARQ vest", 40, BOLD)
    pen.text((0, 9), "Sewing pattern at full size, all pieces. Print at 100 % on A1.", 13, PLAIN, GREY)
    pen.text((0, 20), "Check the printer first: this line must be exactly 200 mm long.", 13)
    pen.path([(0, 27), (200, 27)], "cut")
    for i in range(21):
        pen.path([(i * 10, 27), (i * 10, 32 if i % 5 else 36)], "cut", width=0.8)
    pen.text((0, 50), "A and B are one half of a panel: draw round it, turn it over\nalong the middle line, and draw round it again.", 13)
    pen.text((0, 66), "The outside edges need no extra cloth. Seams have theirs drawn.", 13)
    pen.text((0, 78), "Nobody has sewn it yet: make the first one from cheap cloth.", 13, BOLD)
    c.showPage()
    c.save()


def main(folder):
    folder.mkdir(parents=True, exist_ok=True)
    c = Canvas(str(folder / "barq-vest-pattern-a4.pdf"), pagesize=A4)
    c.setTitle("BARQ vest: sewing pattern at full size, on A4")
    cover(c)
    cut_list(c)
    tile_pages(c, "Front", "A", front, -47)
    tile_pages(c, "Back", "B", back, -30)
    small_pages(c)
    layout(c)
    sewing_pages(c)
    cable_page(c)
    c.save()
    big_sheet(folder / "barq-vest-pattern-a1.pdf")
    print("written to", folder)


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent / "out")
