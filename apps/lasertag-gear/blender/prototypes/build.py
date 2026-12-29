"""Builds BARQ's prototypes: a Blender file, pictures and printable parts.

    blender --background --factory-startup --python build.py -- out blaster
    blender --background --factory-startup --python build.py -- out blaster --draft

Without a name it builds them all, one after the other.
"""

import importlib
import sys
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

ALL = ("table", "blaster", "vest", "receiver", "stand", "arena", "evening")

given = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
draft = "--draft" in given
out, *names = [word for word in given if not word.startswith("--")]
folder = Path(out).resolve()
folder.mkdir(parents=True, exist_ok=True)
try:
    for name in names or ALL:
        importlib.import_module(name).build(folder, (960, 600, 32) if draft else (1920, 1200, 56))
        print(f"BUILT {name}")
except BaseException:
    # Blender would end with "all went well" otherwise.
    traceback.print_exc()
    sys.stdout.flush()
    import os

    os._exit(1)
