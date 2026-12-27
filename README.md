# reqlynx.dev

Portfolio of ReqLynx Digitalworks. A static [Astro](https://astro.build) site, with the interactive parts in plain JavaScript.

## Run it

You need [Bun](https://bun.sh) and Node 22.12 or newer.

```sh
bun install
bun dev          # http://localhost:4321
bun run build    # writes dist/
bun run preview  # serves dist/
```

## Where things are

| Path | What it holds |
| :-- | :-- |
| `src/data/site.json` | Texts, menu and links of the home page |
| `src/data/projects.json` | All projects, one page each |
| `src/data/wall.js` | Stickers on the home page: clients and featured projects |
| `src/data/demos.js` | Heading and text of each project demo |
| `src/scripts/demos/` | The demos. A file named after a project id loads on that project's page |
| `src/scripts/stickers.js`, `vinyl.js` | Peeling, moving and drawing stickers |
| `src/pages/projects/notatype.astro` | Notatype has a page of its own |
| `public/clients/` | Client logos, always SVG |
| `public/piano/` | Samples for the Notatype demo: Splendid Grand Piano by Akai, public domain |

## Brand files

`/brand` lists everything in `public/brand`. The page is not indexed and nothing links to it. Those files are generated, so change the sources in `brand/` and run:

```sh
python3 -m venv .venv
.venv/bin/pip install fonttools uharfbuzz
PYTHON=$PWD/.venv/bin/python brand/build.sh
```

It also needs `rsvg-convert`, ImageMagick and Chrome.
