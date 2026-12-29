# BARQ's gear

The real blaster, vest and gateway: their programs and the printed shell. The
team app's **Workshop** (`/workshop`, or the demo) explains the same things
with pictures and step-by-step guides; start there. The choices behind it are
in [ADR-0069](../../docs/adr/0069-lasertag-gear-and-team-areas.md).

**Nothing here has run on a real board yet.** GitHub compiles the programs,
runs the protocol's tests and builds the shell in Blender
(`.github/workflows/lasertag-gear.yml`). The range, the LED's strength per
weapon and the battery life need a first kit on a table.

| Folder                       | What it holds                                                       |
| ---------------------------- | ------------------------------------------------------------------- |
| `firmware/src`               | One program per device: `blaster.cpp`, `vest.cpp`, `gateway.cpp`    |
| `firmware/lib/barq_protocol` | The infrared shot, the radio packets, the USB lines. No Arduino     |
| `firmware/lib/barq_device`   | What all boards share: number, radio, lights                        |
| `blender/barq_shell.py`      | Builds the shell from the file the app saves: STL per part, one GLB |
| `blender/check_shell.py`     | Checks the Blender file it saves: the parts alone, all in view      |
| `blender/barq-shell.json`    | The starting sizes, written by the app's tests                      |
| `blender/prototypes`         | Pictures and shapes of everything a first evening needs             |
| `vest`                       | The vest's sewing pattern at full size, with the steps to sew it    |
| `board`                      | The vest's circuit board in KiCad, with the files for a board maker |

The pins, the infrared timings and the weapons are in
`libs/products/lasertag/domain/gear/barq_shared.h`. The app's tests read that
file, so the app and the boards can't drift apart.

## The firmware

Install [PlatformIO](https://platformio.org/install/cli), then from `firmware/`:

```sh
pio test -e native                # the protocol, on your computer
pio run -e blaster -t upload      # or vest, or gateway
pio device monitor -b 460800      # then type: unit 7
```

A blaster and a vest of the same player have the same number. The gateway has
none.

## The shell

```sh
blender --background --python blender/barq_shell.py -- barq-shell.json out
```

`out/` gets one STL per part, `blaster.glb` (open it in the app's 3D studio)
and `barq-shell.blend`, which opens on the parts. To change it by talking to
Claude, follow the guide "Design the shell with Claude and Blender" in the app.
