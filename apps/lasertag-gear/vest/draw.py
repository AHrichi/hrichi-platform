"""What the pattern and its instructions are drawn with."""

from contextlib import contextmanager
from math import cos, radians, sin

from reportlab.lib.colors import HexColor
from reportlab.lib.units import mm

import shapes as s

INK, GREY, PALE = HexColor("#22262b"), HexColor("#6b7480"), HexColor("#e4e7eb")
YELLOW, CYAN, GLOW = HexColor("#ffc400"), HexColor("#0091ab"), HexColor("#7fe9ff")
CLOTH, RED = HexColor("#3a4048"), HexColor("#d8342a")
PLAIN, BOLD = "Helvetica", "Helvetica-Bold"

# name: (colour, points wide, dashes)
LINES = {
    "cut": (INK, 1.5, None),
    "sew": (INK, 0.7, (4, 3)),
    "middle": (GREY, 1.0, (10, 3, 2, 3)),
    "lining": (CYAN, 1.2, (7, 3)),
    "mark": (GREY, 0.6, None),
    # In the instructions: what this step is about.
    "now": (RED, 1.3, (3.2, 2)),
}


class Pen:
    """Draws in the pattern's millimetres, at any scale, anywhere on a page."""

    def __init__(self, canvas, left, top, scale=1.0):
        self.c, self.left, self.top, self.scale = canvas, left, top, scale
        self.height = canvas._pagesize[1]

    def at(self, p):
        return (
            (self.left + p[0] * self.scale) * mm,
            self.height - (self.top + p[1] * self.scale) * mm,
        )

    @contextmanager
    def line(self, style, fill, width, colour):
        """The canvas set up for a line and a filling; neither is needed."""
        c = self.c
        ink, points_wide, dashes = LINES[style] if style else (INK, 0, None)
        c.saveState()
        c.setStrokeColor(colour or ink)
        c.setLineWidth(width or points_wide)
        c.setLineJoin(1)
        c.setLineCap(0 if dashes else 1)
        if dashes:
            c.setDash(list(dashes))
        if fill:
            c.setFillColor(fill)
        yield c, {"stroke": 1 if style else 0, "fill": 1 if fill else 0}
        c.restoreState()

    def path(self, points, style="cut", close=False, fill=None, width=None, colour=None):
        with self.line(style, fill, width, colour) as (c, how):
            shape = c.beginPath()
            shape.moveTo(*self.at(points[0]))
            for p in points[1:]:
                shape.lineTo(*self.at(p))
            if close:
                shape.close()
            c.drawPath(shape, **how)

    def rect(self, x, y, w, h, style="mark", fill=None, width=None, colour=None):
        corners = [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
        self.path(corners, style, True, fill, width, colour)

    def strip(self, middle, size, angle, style="mark", fill=None):
        """A rectangle turned by an angle, for the hook-and-loop strips."""
        w, h = size[0] / 2, size[1] / 2
        corners = [turned(p, middle, angle) for p in ((-w, -h), (w, -h), (w, h), (-w, h))]
        self.path(corners, style, True, fill)

    def circle(self, middle, across, style="mark", fill=None, width=None, colour=None):
        with self.line(style, fill, width, colour) as (c, how):
            c.circle(*self.at(middle), across / 2 * self.scale * mm, **how)

    def cross(self, p, size=6):
        self.path([(p[0] - size, p[1]), (p[0] + size, p[1])], "mark")
        self.path([(p[0], p[1] - size), (p[0], p[1] + size)], "mark")

    def text(self, p, words, size=8, font=PLAIN, colour=INK, angle=0, where="left"):
        c = self.c
        c.saveState()
        c.translate(*self.at(p))
        c.rotate(-angle)
        c.setFont(font, size)
        c.setFillColor(colour)
        for i, line in enumerate(words.split("\n")):
            y = -i * size * 1.28
            if where == "centre":
                c.drawCentredString(0, y, line)
            elif where == "right":
                c.drawRightString(0, y, line)
            else:
                c.drawString(0, y, line)
        c.restoreState()

    def arrow(self, a, b, both=True, colour=None, width=1, size=5):
        """With a tip at both ends: the way the cloth's threads run."""
        way = s.unit((b[0] - a[0], b[1] - a[1]))
        side = (-way[1], way[0])
        self.path([a, b], "mark", width=width, colour=colour)
        for tip, back in ((a, 1), (b, -1))[0 if both else 1 :]:
            root = s.add(tip, way, size * back)
            head = [s.add(root, side, size * 0.4), tip, s.add(root, side, -size * 0.4)]
            self.path(head, "mark", width=width, colour=colour)

    @contextmanager
    def window(self, x, y, w, h):
        """Shows only what lies inside a rectangle."""
        c = self.c
        c.saveState()
        left, top = self.at((x, y))
        right, low = self.at((x + w, y + h))
        shape = c.beginPath()
        shape.rect(left, low, right - left, top - low)
        c.clipPath(shape, stroke=0, fill=0)
        yield
        c.restoreState()


def turned(p, middle=(0, 0), angle=0):
    """A place given from a middle that is turned by an angle."""
    a = radians(angle)
    return (
        middle[0] + p[0] * cos(a) - p[1] * sin(a),
        middle[1] + p[0] * sin(a) + p[1] * cos(a),
    )


def paragraph(c, x, y, words, width, size=9.5, font=PLAIN, colour=INK, gap=1.34):
    """Words wrapped to a width, from the page's upper left; returns the next y."""
    c.setFont(font, size)
    c.setFillColor(colour)
    line, height = "", c._pagesize[1]
    for word in words.split():
        longer = f"{line} {word}".strip()
        if c.stringWidth(longer, font, size) > width * mm and line:
            c.drawString(x * mm, height - y * mm, line)
            y += size * gap / mm
            line = word
        else:
            line = longer
    c.drawString(x * mm, height - y * mm, line)
    return y + size * gap / mm


def dot(c, x, y, words, size=9, across=15):
    """A letter or a number in a yellow dot; x and y in points."""
    c.saveState()
    c.setFillColor(YELLOW)
    c.circle(x, y, across / 2, stroke=0, fill=1)
    c.setFillColor(INK)
    c.setFont(BOLD, size)
    c.drawCentredString(x, y - size * 0.355, words)
    c.restoreState()
