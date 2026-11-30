"""Zipline worked-example check for the Gabes Adventure architecture review.

Run:  python docs/gabes-adventure/zipline_check.py

Part 1 recomputes the plan's mid-span, small-sag formulas exactly as written.
Part 2 checks them against a two-segment model: the rider is a point load,
each side of the rider is a parabola under the cable's own weight, and the
cable may stretch (EA). That model is what the app should use instead.

This is a planning aid, not a design. A qualified engineer and a certified
inspector must verify the real line.
"""

from __future__ import annotations

import math

G = 9.81  # m/s^2

# Inputs from the review brief.
L = 80.0  # horizontal span between attachments, m
S = 1.6  # sag below the chord at the rider, rider at mid-span, m
M_RIDER = 120.0  # rider + trolley + harness, kg
W = 5.9  # cable weight, N/m
H_TOWER = 8.0  # tower attachment height, m
STAY_DEG = 45.0  # back-stay angle from horizontal
DH = 6.0  # height drop between the two attachments, m
FACTOR = 3.0  # safety factor applied to MBL in the plan

# Assumption for part 2 only (not in the plan): a 12 mm steel wire rope has a
# metallic area near 65 mm^2 and a rope modulus near 100 GPa, so EA ~ 6.5 MN.
# The real value comes from the rope maker's datasheet.
EA = 6.5e6  # N


def part1() -> dict[str, float]:
    p = M_RIDER * G
    t = (p * L / 4 + W * L**2 / 8) / S
    stay = math.radians(STAY_DEG)
    out = {
        "P (N)": p,
        "P*L/4 (N*m)": p * L / 4,
        "w*L^2/8 (N*m)": W * L**2 / 8,
        "T horizontal (kN)": t / 1e3,
        "MBL needed at factor 3 (kN)": FACTOR * t / 1e3,
        "Tower base moment, no stay (kN*m)": t * H_TOWER / 1e3,
        "Back-stay tension (kN)": t / math.cos(stay) / 1e3,
        "Back-stay vertical push into tower (kN)": t * math.tan(stay) / 1e3,
        "v = sqrt(2 g dh) (m/s)": math.sqrt(2 * G * DH),
        "v (km/h)": math.sqrt(2 * G * DH) * 3.6,
    }
    return out


# ---------------------------------------------------------------- part 2 ---
Y_A = H_TOWER  # high attachment (tower)
Y_B = H_TOWER - DH  # low attachment (palm tree)


def shape(a: float, d: float, h: float, p: float):
    """Return slope functions of the two segments for rider at x=a, depth d
    below the chord, horizontal tension h."""
    b = L - a
    yc = Y_A + (Y_B - Y_A) * a / L
    yr = yc - d

    def slope1(x: float) -> float:  # 0 <= x <= a
        return (yr - Y_A) / a + W / (2 * h) * (2 * x - a)

    def slope2(x: float) -> float:  # 0 <= x <= b, local coordinate
        return (Y_B - yr) / b + W / (2 * h) * (2 * x - b)

    return slope1, slope2, yr


def h_from_depth(a: float, d: float, p: float) -> float:
    """Exact horizontal tension for a point load plus parabolic self-weight.
    Derived from vertical equilibrium at the rider: H*d*L/(a*b) = P*... ;
    reduces to the plan's formula when a = L/2."""
    b = L - a
    return (p * a * b / L + W * a * b / 2) / d


def lengths(a: float, d: float, p: float, ea: float, n: int = 400):
    """Arc length of the loaded shape and the elastic stretch it implies."""
    h = h_from_depth(a, d, p)
    s1, s2, _ = shape(a, d, h, p)
    arc = 0.0
    stretch = 0.0
    for f, span in ((s1, a), (s2, L - a)):
        dx = span / n
        for i in range(n):
            y = f((i + 0.5) * dx)
            arc += math.sqrt(1 + y * y) * dx
            stretch += h * (1 + y * y) / ea * dx  # T ds / EA, T = H sqrt(1+y'^2)
    return arc, stretch, h


def unstretched_length(a: float, d: float, p: float, ea: float) -> float:
    arc, stretch, _ = lengths(a, d, p, ea)
    return arc - stretch


def solve_depth(a: float, l0: float, p: float, ea: float) -> float:
    """Find the rider depth below the chord that fits an unstretched length."""
    lo, hi = 1e-4, 10.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if unstretched_length(a, mid, p, ea) > l0:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


def state(a: float, l0: float, p: float, ea: float) -> dict[str, float]:
    d = solve_depth(a, l0, p, ea)
    h = h_from_depth(a, d, p)
    s1, s2, yr = shape(a, d, h, p)
    t_a = h * math.sqrt(1 + s1(0) ** 2)  # at the tower
    t_b = h * math.sqrt(1 + s2(L - a) ** 2)  # at the palm
    return {"a": a, "d": d, "H": h, "T_tower": t_a, "T_palm": t_b, "y_rider": yr,
            "slope_tower": s1(0)}


def pretension(l0: float, ea: float) -> float:
    """Horizontal tension with no rider (cable weight only), small-sag parabola."""
    chord = math.hypot(L, DH)

    def l0_for(h: float) -> float:
        n = 800
        dx = L / n
        arc = stretch = 0.0
        for i in range(n):
            x = (i + 0.5) * dx
            y = -DH / L + W / (2 * h) * (2 * x - L)
            arc += math.sqrt(1 + y * y) * dx
            stretch += h * (1 + y * y) / ea * dx
        return arc - stretch

    lo, hi = 1.0, 1e7
    for _ in range(200):
        mid = math.sqrt(lo * hi)
        if l0_for(mid) > l0:  # too slack -> need more tension
            lo = mid
        else:
            hi = mid
    _ = chord
    return math.sqrt(lo * hi)


def part2(ea: float, label: str) -> None:
    p = M_RIDER * G
    l0 = unstretched_length(L / 2, S, p, ea)
    print(f"\n--- Two-segment model, {label} ---")
    print(f"unstretched cable length fitted to sag {S} m at mid-span: {l0:.4f} m")
    print(f"pre-tension with no rider (horizontal): {pretension(l0, ea) / 1e3:.2f} kN")
    print(f"{'rider x':>8} {'depth':>7} {'H kN':>7} {'T tower':>8} {'T palm':>7} {'rider y':>8}")
    worst = None
    lowest = None
    for frac in (0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95):
        st = state(frac * L, l0, p, ea)
        print(f"{st['a']:8.1f} {st['d']:7.3f} {st['H'] / 1e3:7.2f} "
              f"{st['T_tower'] / 1e3:8.2f} {st['T_palm'] / 1e3:7.2f} {st['y_rider']:8.3f}")
        if worst is None or st["T_tower"] > worst["T_tower"]:
            worst = st
        if lowest is None or st["y_rider"] < lowest["y_rider"]:
            lowest = st
    mid = state(L / 2, l0, p, ea)
    print(f"max cable tension (at the tower, rider at x={worst['a']:.0f} m): "
          f"{worst['T_tower'] / 1e3:.2f} kN -> MBL at factor 3: {3 * worst['T_tower'] / 1e3:.1f} kN")
    stay = math.radians(STAY_DEG)
    print(f"tower: horizontal pull {mid['H'] / 1e3:.2f} kN, cable pulls down "
          f"{mid['H'] * abs(mid['slope_tower']) / 1e3:.2f} kN; "
          f"stay tension {mid['H'] / math.cos(stay) / 1e3:.2f} kN; "
          f"tower axial load {(mid['H'] * math.tan(stay) + mid['H'] * abs(mid['slope_tower'])) / 1e3:.2f} kN "
          "(plus tower self-weight)")
    drop = Y_A - lowest["y_rider"]
    print(f"lowest sampled rider point y={lowest['y_rider']:.2f} m at x={lowest['a']:.0f} m; "
          f"cable-attachment drop to it = {drop:.2f} m -> frictionless v = "
          f"{math.sqrt(2 * G * drop):.2f} m/s ({math.sqrt(2 * G * drop) * 3.6:.1f} km/h)")


if __name__ == "__main__":
    print("--- Part 1: the plan's formulas, as written ---")
    for k, v in part1().items():
        print(f"{k:42s} {v:12.2f}")
    part2(float("inf"), "inextensible cable")
    part2(EA, f"elastic cable, EA = {EA / 1e6:.1f} MN (assumed)")
