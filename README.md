# BILRESA Dual Wall Switch — Icon Builder

A browser tool that puts **several icons on each button** of the IKEA BILRESA dual
wall switch conversion — one per gesture — each in its own filament colour, and
writes them straight back into the printable 3MF.

**[→ Open the builder](https://mprokop98.github.io/bilresa-dual-wall-switch-icon-builder/)**

![The builder with a three-gesture layout in three filament colours](docs/screenshot.png)

The model it works on is
[**IKEA BILRESA – Dual Wall Switch Conversion** by MatejB](https://makerworld.com/en/collections/24097213-ikea-bilresa-conversion)
on MakerWorld. That model lets you swap the single icon through Bambu Studio's
SVG emboss tool. Doing that for three icons per button, aligning them, adding
gesture markers and giving each one its own colour is a lot of clicking. This
does it for you.

Nothing is uploaded anywhere: the 3MF is unpacked, edited and repacked in your
own browser.

## What it does

- **Several icons per button**, one row per gesture, up to five rows
- **Gesture markers** along the outer edge: `·` single, `· ·` double, `· · ·` triple, `—` long press
- **Placeholder rows** keep a slot empty so both buttons stay aligned
- **A colour per row.** Each colour becomes its own modifier part on its own
  filament, and the colours are written into the project — Bambu Studio opens
  with them already set
- **7,447 Material Design Icons**, searchable, plus your own SVG files
- **Live preview** at true scale in the actual filament colours, with the real
  button outline read from your file
- **SVG export** per button, if you would rather emboss manually

## Using it

1. Download the original 3MF from MakerWorld (the dual switch version).
2. Drop it onto the builder.
3. Pick an icon and a gesture marker for each row; add rows or placeholders as needed.
4. Set the colours and assign a filament slot per row.
5. **Download 3MF**, open it in Bambu Studio, slice the plate *Buttons with icons*.

The buttons print icon-side down. Keep the orientation and the print settings
from the original file.

## How it works

Each button in the original file carries its icon as a **modifier part** on a
second extruder: a 0.4 mm deep prism recessed into the top face, so the top
layers of the button print in the icon colour. The builder replaces the geometry
of that part.

For every icon it parses the SVG path data, flattens curves adaptively, works
out which sub-paths are holes by nesting depth, triangulates with earcut, splits
pinch vertices where an outline path touches itself, and extrudes the result into
a watertight prism. Icons and markers are laid out in millimetres on the button
face and mapped into the file's own coordinate system.

Everything it needs is derived from the uploaded file rather than hard-coded:

- which objects are buttons (they have a modifier part with an SVG shape)
- the size of the face, its top Z, and its real outline
- which way is *down* on the wall (from where the original icon sits)
- which button is left and which is right (from the rounded corners plus the
  handedness of the placement transform)
- whether the instance is mirrored, so face winding and the stored mesh
  orientation come out the way Bambu Studio expects

Only three files inside the archive are touched: the two sub-models holding the
button meshes and `model_settings.config` — plus `project_settings.config` when
colours change. Plate layout, print sequence and every other setting are left
exactly as the designer made them.

## Running it locally

Grab **`bilresa-icon-builder.html`** from this repository and open it. It is the
whole tool in one self-contained file and works offline, except for the full icon
library, which is fetched from jsDelivr the first time you search.

To build it from source:

```sh
npm install
npm run build     # writes bundle.js and bilresa-icon-builder.html
npx serve .       # or any static server; ES modules need http://, not file://
```

`src/` holds the UI, `lib/` the geometry and 3MF machinery. `build.mjs` bundles
with esbuild and also emits the single-file version.

## Hosting your own copy

The repository is a static site. Enable GitHub Pages on the default branch,
root folder, and it is live — `index.html` and `bundle.js` are committed, so no
build step runs on push.

## Known limits

- Tested with **Bambu Studio** and the v2 file of the dual switch model. Orca
  Slicer reads the same project format but has not been tested.
- Two of the 7,447 MDI icons produce a mesh that is not perfectly closed. The
  tool says so when it happens; Bambu Studio repairs it on load.
- Filament slots are slots, not spools. You still map them to what is actually
  in the AMS.
- Icon details below roughly 0.8 mm do not survive a 0.4 mm nozzle. The tool
  warns when an icon gets that thin.

## Licence

MIT, see [LICENSE](LICENSE). Third-party components and the licence of the 3D
model itself are listed in [THIRD-PARTY.md](THIRD-PARTY.md) — in short: this
repository contains no part of the model, you bring your own copy.

Not affiliated with IKEA, Bambu Lab, MakerWorld or the designer of the model.
