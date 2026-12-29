# The prototypes in Blender

Everything BARQ needs for a first evening, drawn at its real size, to look at
and to print. **Nothing here has been printed, wired or tried yet.** They are
version 2 ideas: the app's 3D studio still uses `../barq_shell.py`.

| File          | Shows                                                               | To print |
| ------------- | ------------------------------------------------------------------- | -------- |
| `table.py`    | The first set as loose parts, wired like `parts.ts`, with a laptop  |          |
| `blaster.py`  | A new blaster, closed and open, with every part and wire inside     | 11 parts |
| `vest.py`     | A bib with five light pods, seven sensors and a box for the battery | 7 kinds  |
| `receiver.py` | The box for the board that stays plugged into the counter's laptop  | 3 parts  |
| `stand.py`    | A stand a blaster charges in                                        | 1 part   |
| `arena.py`    | The arena's pieces, and the app's Starter arena standing            |          |
| `evening.py`  | One dressed player, and six of them in that arena after sunset      |          |

`kit.py` holds the shared shapes, colours and checks, `figure.py` the shop
dummy.

## Build them

```sh
blender --background --factory-startup --python build.py -- ../out/prototypes blaster vest --draft
```

Without names it builds all seven. Without `--draft` the pictures are larger
and cleaner. The folder gets a picture and a `.blend` file for each, and one
STL per printed part under `print/`. Git leaves it out.

## What the scripts check

They stop with an error when:

- a printed part has a hole in its surface, or doesn't fit a 220 × 220 × 250 mm printer;
- a cut or a join changed nothing, which Blender doesn't tell by itself;
- a wire on the table misses its hole, joins the wrong legs or makes a short circuit.

They also print `CLASH` when a part inside touches the shell.

They don't check how strong a part is, how well screws and cables fit, how the
rounded edges print, or how far the blaster reaches.

## Rules that stay

- **A blaster looks like a toy:** bright, chunky, an orange front, a closed
  loop round the hand. A lawyer's answer on toy weapons comes before any is
  built or brought into the country.
- **The drawings follow the app.** Pins and wire colours come from
  `libs/products/lasertag/domain/src/lib/gear/parts.ts`. The app's tests write
  `starter-arena.json`.
- **An arena with real wind, real electricity and real people** needs a
  professional's approval. The weights drawn here are a rough sum.
