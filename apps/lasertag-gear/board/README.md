# The vest's hub board

One small board (70 × 30 mm, two layers) in the vest's box. It joins the power
bank's cable, the ESP32-S3 board, the four light pods, the motor and the buzzer,
so nothing is wired on a breadboard.

**Rev A has not been built or measured.** Someone who knows electronics should
review it before you order it. Then order the smallest quantity.

| File                                       | What it is                                                                                     |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `barq-vest-hub.kicad_pro`                  | Open this one, in [KiCad](https://www.kicad.org) 10                                            |
| `barq-vest-hub.kicad_sch`                  | The schematic                                                                                  |
| `barq-vest-hub.kicad_pcb`                  | The board, routed                                                                              |
| `export.py`                                | Checks both, then writes everything in `out/`                                                  |
| `out/barq-vest-hub-schematic.pdf`          | The schematic, to read without KiCad                                                           |
| `out/barq-vest-hub-top.pdf`, `-bottom.pdf` | Each copper side, three times real size; the bottom as you see it when you turn the board over |
| `out/barq-vest-hub-placement.pdf`          | Which part goes where, for soldering                                                           |
| `out/barq-vest-hub-fabrication.zip`        | What a board maker asks for: Gerbers and drills                                                |
| `out/barq-vest-hub-parts.csv`              | The parts list                                                                                 |
| `out/barq-vest-hub-positions.csv`          | Where each part sits, for machine assembly                                                     |

After a change in KiCad:

```sh
python export.py "C:/path/to/kicad/bin/kicad-cli"
```

It stops if the electrical check or the board check finds an error, or if the
board and the schematic no longer match.

## What to know before changing it

- The pin numbers are the program's, from
  `libs/products/lasertag/domain/gear/barq_shared.h`. Change them there first.
- The pod sockets are 1: 5 V, 2: ground, 3: 3.3 V, 4: light data, 5: sensor.
- The box in the 3D model holds the board: the outline, the four screw holes
  (33 and 13 mm from the middle), the sockets and the buzzer must stay in place.
- Solder wires straight into J2. A pin header doesn't fit: the box has 10.4 mm
  above the board.
- Both sides are filled with ground. Press `B` in KiCad after moving anything.
- Track widths: 1 mm for 5 V, 0.5 mm for 3.3 V, the motor and the buzzer,
  0.25 mm for signals. 0.2 mm between copper, 0.8 mm vias with a 0.4 mm hole.
- Never connect the ESP32 board to a computer while the power bank is plugged
  in: the board has no diode between the two 5 V supplies.
- With a power bank, the program always reports a full battery: the 5 V stays
  constant until the bank switches itself off.
