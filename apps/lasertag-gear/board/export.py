"""Checks the hub board and writes everything a board maker needs in out/.

python export.py [path to kicad-cli]
"""

import collections
import json
import pathlib
import subprocess
import sys
import tempfile
import zipfile

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "out"
NAME = "barq-vest-hub"
SCH, PCB = HERE / f"{NAME}.kicad_sch", HERE / f"{NAME}.kicad_pcb"
CLI = sys.argv[1] if len(sys.argv) > 1 else "kicad-cli"
FAB_LAYERS = "F.Cu,B.Cu,F.Mask,B.Mask,F.Paste,F.SilkS,B.SilkS,Edge.Cuts"


def kicad(*args):
    done = subprocess.run([CLI, *map(str, args)], capture_output=True, text=True, timeout=120)
    if done.returncode:
        sys.exit(f"kicad-cli {args[0]} {args[1]} failed:\n{done.stdout}{done.stderr}")


def check(work):
    kicad("sch", "erc", "--severity-all", "--format", "json", "-o", work / "erc.json", SCH)
    kicad("pcb", "drc", "--severity-all", "--schematic-parity", "--format", "json",
          "-o", work / "drc.json", PCB)
    erc = json.loads((work / "erc.json").read_text("utf-8"))
    drc = json.loads((work / "drc.json").read_text("utf-8"))
    found = {
        "schematic": [v for s in erc["sheets"] for v in s["violations"]],
        "board": drc["violations"],
        "open connections": drc["unconnected_items"],
        "board against schematic": drc["schematic_parity"],
    }
    bad = False
    for what, items in found.items():
        kinds = collections.Counter((v["severity"], v["type"]) for v in items)
        print(f"{what}: {len(items)}", dict(kinds) if items else "")
        bad |= any(v["severity"] == "error" for v in items)
    if bad or found["open connections"] or found["board against schematic"]:
        sys.exit("Nothing exported: fix the errors in KiCad first.")


def main():
    OUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        work = pathlib.Path(folder)
        check(work)
        fab = work / "fab"
        fab.mkdir()
        kicad("pcb", "export", "gerbers", "-l", FAB_LAYERS, "--subtract-soldermask", "-o", f"{fab}/", PCB)
        kicad("pcb", "export", "drill", "--format", "excellon", "--excellon-separate-th", "-o", f"{fab}/", PCB)
        with zipfile.ZipFile(OUT / f"{NAME}-fabrication.zip", "w", zipfile.ZIP_DEFLATED) as pack:
            for file in sorted(fab.iterdir()):
                pack.write(file, file.name)
        print("in the zip:", ", ".join(sorted(f.name for f in fab.iterdir())))
    kicad("sch", "export", "bom", "--fields", "Reference,Value,Footprint,MPN,Description,${QUANTITY}",
          "--labels", "Reference,Value,Footprint,Maker's number,Description,Count",
          "--group-by", "Value,Footprint,MPN", "--ref-range-delimiter", "", "--exclude-dnp",
          "-o", OUT / f"{NAME}-parts.csv", SCH)
    kicad("pcb", "export", "pos", "--format", "csv", "--units", "mm", "--side", "front",
          "-o", OUT / f"{NAME}-positions.csv", PCB)
    kicad("sch", "export", "pdf", "-o", OUT / f"{NAME}-schematic.pdf", SCH)
    for name, layers in (("top", "F.Cu,F.Mask,F.SilkS,Edge.Cuts"), ("bottom", "B.Cu,B.Mask,B.SilkS,Edge.Cuts"),
                         ("placement", "F.Fab,Edge.Cuts")):
        kicad("pcb", "export", "pdf", "--mode-single", "-l", layers, "--scale", "3",
              *(["--mirror"] if name == "bottom" else []),
              *(["--sketch-pads-on-fab-layers", "--black-and-white"] if name == "placement" else []), "-o", OUT / f"{NAME}-{name}.pdf", PCB)
    print("written to", OUT)


if __name__ == "__main__":
    main()
