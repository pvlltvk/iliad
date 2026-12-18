# Content licence

## Scope

This file covers the text and data written for this project:

- the prose and fields in `data/*.json` and `data/characters/*.json` that are authored here (profiles, moments, relations, places, UI metadata);
- the UI strings in `src/i18n/*.json`.

The source code (`src/`, `scripts/`, `e2e/`, configs) is under 0BSD; see `LICENSE`.

## Licence

To the extent possible under law, Pavel Litvyak has dedicated this content to the public domain under the
[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) dedication (SPDX: `CC0-1.0`).

## Not covered

Third-party material keeps its own licence. Per-item credits are in `data/sources.json` and in the `image` field of each file in `data/characters/`.

- Greek quotes (the `grc` quote fields): Homer, Iliad, ed. Monro and Allen, Perseus Digital Library, `tlg0012.tlg001.perseus-grc2.xml` from [PerseusDL/canonical-greekLit](https://github.com/PerseusDL/canonical-greekLit). [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- Character images and their medallion crops under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/): antilochus, briseis, hypnos, idomeneus, iris, leto, meriones, poseidon, sarpedon (`public/images/characters/`, `public/images/medallions/`).
- Ares and Nestor images (Marie-Lan Nguyen) and their medallions: [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/).
- All other images: public domain or CC0, as stated per image in `data/sources.json` and the `image` field of each character.
- Map tiles in `public/tiles/cawm`: CAWM/AWMC, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Place data from Pleiades: [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Natural Earth land data: public domain.
- Fonts EB Garamond and Gentium Book Plus (via `@fontsource`, bundled from `node_modules`): [SIL OFL 1.1](https://openfontlicense.org/open-font-license-official-text/).
- Libraries bundled into `dist`: Leaflet ([BSD-2-Clause](https://github.com/Leaflet/Leaflet/blob/main/LICENSE)) and Cytoscape.js ([MIT](https://github.com/cytoscape/cytoscape.js/blob/unstable/LICENSE)). The licence texts of these libraries and fonts ship with the site in `public/licenses/`.
- Quoted translations, all public domain: Samuel Butler (1898), Gnedich, Polylas.
