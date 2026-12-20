# BILRESA Dual Wall Switch — Icon Builder

A browser tool that puts **several icons on each button** of the IKEA BILRESA
wall switch conversions — one per gesture — each in its own filament colour, and
writes them straight back into the printable 3MF. It handles the two-button and
the four-button conversion, and can engrave the Matter pairing code into the
base plate so it stays with the switch after the original housing is gone.

**[→ Open the builder](https://mprokop98.github.io/bilresa-dual-wall-switch-icon-builder/)**

![The builder with a three-gesture layout in three filament colours](docs/screenshot.png)

It works on the
[**IKEA BILRESA conversions** by MatejB](https://makerworld.com/en/collections/24097213-ikea-bilresa-conversion)
on MakerWorld — the dual wall switch and the four-button version, with or
without the dividing line. Those models let you swap the icons through Bambu
Studio's SVG emboss tool. Doing that for three icons per button, aligning them,
adding gesture markers and giving each one its own colour is a lot of clicking.
This does it for you.

Nothing is uploaded anywhere: the 3MF is unpacked, edited and repacked in your
own browser.

## What it does

- **Two-button and four-button conversions.** The number of pressable zones is
  read from the file: two panels for the dual switch, four for the four-button
  version, which splits each printed rocker into an upper and a lower half
- **Several icons per zone**, one row per gesture, up to five rows
- **Gesture markers** along the outer edge: `·` single, `· ·` double, `· · ·` triple, `—` long press
- **Placeholder rows** keep a slot empty so both buttons stay aligned
- **A colour per row.** Each colour becomes its own modifier part on its own
  filament, and the colours are written into the project — Bambu Studio opens
  with them already set
- **7,447 Material Design Icons**, searchable, plus your own SVG files
- **Live preview** at true scale in the actual filament colours, with the real
  button outline read from your file
- **Icons scale to the zone** automatically, so a layout carried over from the
  dual switch still fits a half-height zone
- **The Matter pairing codes** as two-colour inlays in the base plate, front or
  back, with a height map of the part to show where there is a flat area for
  them — one code per IKEA module, so the four-button base takes two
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

Each button in the original file carries its icons as **modifier parts** on a
second extruder: a 0.4 mm deep prism recessed into the top face, so the top
layers of the button print in the icon colour. The builder replaces the geometry
of those parts — one per pressable zone, and one more for every extra colour.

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
- how many icon zones a button has, and where each one's band sits on the face
- whether the two printed pieces are mirror images of each other (the dual
  conversion) or the same part turned 180° (the four-button one), which decides
  how the layout is mapped into each piece

Each pairing code is a new modifier part on the base plate.

The source model carries a height range modifier (0–0.4 mm at 0.2 mm layers,
one wall) on some of its objects. A single object with such a range makes
the slicer compare the layer series of every object on the plate, and it
refuses the prime tower a multi-colour plate needs as soon as two of them
differ — which they do whenever the print profile's layer height is not the
0.2 mm the range asks for. The builder therefore takes the ranges out, so
the whole set prints on one plate. At 0.2 mm they changed nothing but the
wall count of the first 0.4 mm; a height range can always be added back per
object in the slicer. The part is
rasterised into a height grid so the builder knows how high the surface is under
the label, whether it is all one level, and where the largest flat area is.

Only the sub-models holding the button and base meshes are touched, along with
`model_settings.config` — plus `project_settings.config` when colours change. Plate layout, print sequence and every other setting are left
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

- Tested with **Bambu Studio**, the v2 dual switch file and both four-button
  files. Orca Slicer reads the same project format but has not been tested.
- The four-button base plate has very little flat area on the front (about
  22 × 5.5 mm), so a pairing code usually has to go on the back of it, or stay
  small. The dual base has room on the front.
- Below roughly 2.4 mm text height the strokes get thinner than one extrusion
  of a 0.4 mm nozzle. The tool warns; it cannot print finer than the nozzle.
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

### A note on the triple press

The marker for a triple press is there because the icon layout may need it,
but the BILRESA dual button reports only a single press, a double press and
a long press over Zigbee and over Matter, so a third press never reaches
Home Assistant. The builder says so as soon as the marker is used. The
scroll wheel model is a different device and does report more.
