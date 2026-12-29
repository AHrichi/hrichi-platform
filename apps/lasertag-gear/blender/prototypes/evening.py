"""A first evening: six players in the Starter arena, after sunset.

Real infrared can't be seen, so no beams here: only the vests' lights.
"""

import bpy
from mathutils import Matrix, Vector

import arena
import blaster
import figure
import kit as k
import vest

HIPS = {"stand": 880, "low": 560}
GRIP = Vector((10, -45, 0))


def pose(name):
    """Hands, feet and the place of the blaster, in the player's own axes."""
    hip = HIPS[name]
    right = Vector((350, 1185, 105))
    feet = ((95, 112), (-120, -112)) if name == "stand" else ((250, 120), (-150, -120))
    return hip, right, Vector((455, 1150, 62)), feet


class Cast:
    """Builds each look once; every further player shares its shapes."""

    def __init__(self, glow=2.5):
        self.glow = glow
        self.kits, self.bodies = {}, {}

    def player(self, x, y, turn, team, name="stand", tone="#b98d6c", trousers="#4a5263", shirt="#d8dce2"):
        hip, right, left, feet = pose(name)
        light, glow = k.RED if team == "red" else k.BLUE, self.glow
        place = k.spot(x, y, 0, turn)
        look = (name, tone, trousers, shirt)
        if look in self.bodies:
            k.twin(self.bodies[look], place)
        else:
            parts = figure.person(k.look(f"Skin {tone}", tone, rough=0.7), k.look(f"Trousers {trousers}", trousers, rough=0.95), hip, k.look(f"Shirt {shirt}", shirt, rough=0.95), right, left, feet)
            self.bodies[look] = k.root(f"Player {name}", parts, place)
        for what, make in (("vest", lambda: vest.worn(light, glow)), ("blaster", lambda: blaster.closed(k.YELLOW, light, glow))):
            lift = Vector((0, hip, 0)) if what == "vest" else right + Vector((0, hip - figure.HIP, 0)) - GRIP
            there = place @ Matrix.Translation(Vector((lift.x, -lift.z, lift.y)) / 1000)
            if (what, team) in self.kits:
                k.twin(self.kits[what, team], there)
            else:
                self.kits[what, team] = k.root(f"{what} {team}", make(), there)


def bulb(x, y, z, color, watts):
    data = bpy.data.lights.new("Bulb", "POINT")
    data.energy, data.shadow_soft_size, data.color = watts, 0.12, k.linear(color)
    k.obj("Bulb", data).location = (x, y, z)
    ball = k.move(k.revolve("bulb", [(0, -0.07), (0.05, -0.05), (0.07, 0), (0.05, 0.05), (0, 0.07)], steps=24), k.at(x, y, z + 0.16))
    k.smooth(k.paint(ball, k.look("Bulb " + color, color, glow=14)), 80)


def build(out, quality):
    # One player, dressed, by daylight.
    k.start()
    k.studio(1.5)
    Cast().player(-0.02, 0.05, -52, "blue")
    k.camera((0.0, -4.6, 1.45), (0.04, 0, 0.91), lens=50)
    k.render(out / "player.png", *quality)
    k.keep(out / "8-player.blend")

    k.start("METERS")
    plan = arena.starter()
    k.root("Starter", arena.standing(plan), Matrix.Translation((-5, 5, 0)), scale=1)
    arena.ground("#6f7280")
    cast = Cast(glow=16)
    # x and y from the arena's middle, metres; red comes from the north-west.
    cast.player(-1.55, 0.15, -52, "red")
    cast.player(-3.4, 1.55, -40, "red", "low", "#8a5f45", "#39414f")
    cast.player(1.25, 2.6, -118, "red", "stand", "#d9b08c", "#39414f")
    cast.player(1.0, -2.2, 128, "blue")
    cast.player(-2.5, -3.5, 96, "blue", "low", "#d9b08c", "#39414f")
    cast.player(3.55, -0.6, 160, "blue", "stand", "#8a5f45", "#39414f")
    for x, y, color in ((-5, 5, "#ff8a5c"), (5, 5, "#ffd9a0"), (5, -5, "#6aa8ff"), (-5, -5, "#ffd9a0"), (0, 5, "#ff8a5c"), (5, 0, "#ffd9a0"), (-5, 0, "#ffd9a0")):
        bulb(x * 0.985, y * 0.985, 2.45, color, 170)
    k.lamp("Moon", (6, 9, 14), (0, 0, 0), 7, 2600, "#a9bdff")
    k.sky("#33457f", 0.9)
    k.camera((-5.6, -9.6, 7.4), (0.0, -0.35, 0.35), lens=36)
    wide, high, samples = quality
    k.render(out / "evening.png", wide, high, samples * 2)
    k.keep(out / "7-evening.blend")
