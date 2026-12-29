# The vest you can sew

The vest's paper pattern at full size, with the sewing steps as small pictures.
One size, for a chest of 80 to 125 cm: two panels, straps at the sides, four
light pods, two pockets low on the front and a lining that comes out to wash.

```powershell
python apps/lasertag-gear/vest/pattern.py
```

Needs Python 3.11 or later and `reportlab`. It writes to `out/`, which git
ignores:

| File                       | For                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `barq-vest-pattern-a4.pdf` | Printing at home at 100 % and gluing the pages, with the cut list, the shopping amounts and the sewing steps |
| `barq-vest-pattern-a1.pdf` | A copy shop: every piece on one sheet                                                                        |

## The files

- `shapes.py`: every size, in millimetres, and the shapes made from them. Change
  a size here and both PDFs follow. Run it alone to see the main measures.
- `pattern.py`: the pages with the pieces.
- `sewing.py`: the pages that show how the pieces go together.
- `draw.py`: the pen, the wrapped text and the colours they share.

## Good to know

- The 3D model of the vest was made from the same numbers. If you move a pod, a
  strap or a pocket in `shapes.py`, the model needs the same change.
- `CABLE_HOLE` and `SCREWS` belong to the printed ring of the light pod. The
  real ring is the stencil for the holes; the marks on the paper only show where
  it lies.
- The strong cloth and the mesh for one, four and six vests are laid out by
  hand in `layout()`. Check them again if a panel changes.
- The tests are your eyes: look at every page after a change, and measure the
  two rulers on page 1 after printing.
- Nobody has sewn this vest yet. Someone who knows sewing and electronics should
  look at it before a player wears it.
