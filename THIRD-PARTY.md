# Third-party components

The MIT licence in `LICENSE` covers the code in `src/` and `lib/geom.js`,
`lib/layout.js` and `lib/threemf.js`. The following parts come from elsewhere
and keep their own licences. Full texts are in `licenses/`.

| Component | Used for | Licence |
|---|---|---|
| [earcut](https://github.com/mapbox/earcut) 2.2.4 (`lib/earcut.js`) | polygon triangulation | ISC, © Mapbox |
| [fflate](https://github.com/101arrowz/fflate) 0.8.2 (`lib/fflate.js`) | reading and writing the 3MF zip container | MIT, © Arjun Barrett |
| [Material Design Icons](https://pictogrammers.com/library/mdi/) 7.4.47 | icon artwork | Apache 2.0, Pictogrammers |

`src/icons-data.js` holds a curated subset of Material Design Icons so the tool
works offline. The full set is fetched from jsDelivr on demand and is never
redistributed by this repository.

`src/palette.js` lists the colour names and hex codes of the Bambu Lab PLA Basic
range, as published by Bambu Lab. Colour names and hex values are factual
descriptors and are used here only to help match filament that is already in the
printer.

## Not included: the 3D model

This tool does **not** contain, mirror or redistribute the switch model itself.
It edits a 3MF file that you download yourself from MakerWorld, in your own
browser. The model
["IKEA BILRESA – Dual Wall Switch Conversion" by MatejB](https://makerworld.com/en/collections/24097213-ikea-bilresa-conversion)
is published there under MakerWorld's Standard Digital File License and stays
under that licence; nothing in this repository changes or extends it.

## Trademarks

IKEA and BILRESA are trademarks of Inter IKEA Systems B.V. Bambu Lab, Bambu
Studio and the PLA Basic colour names are trademarks of Shenzhen Tuozhu
Technology Co., Ltd. This project is an independent hobby tool and is not
affiliated with, endorsed by or connected to either company, with MakerWorld,
or with the designer of the model.
