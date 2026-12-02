# Tests

Two suites, because the module splits in two: maths that is just maths, and
maths that only means anything against a real canvas.

## The node suite

The pure functions: rectangles, tile data, elevation bands, tint and blend
normalisation, preset storage and preset scaling. No Foundry, no browser.

```
node --test tests/*.test.mjs
```

`tests/foundry.mjs` stands in for the handful of globals those functions touch
(`game.settings`, `foundry.utils.getProperty`, `ui.notifications`). Name the
files, not the folder: `node --test tests` reports one misleading failure.

## The browser suite

The rectangle picker's pointer maths and the blend modes pushed onto a tile's
mesh. Both need a real PIXI canvas, so these run in a browser against PIXI
7.4.3, the version Foundry v14 bundles.

```
node tools/serve.mjs
```

Then open <http://127.0.0.1:8743/tests/browser/index.html>. The page runs on
load and turns its title into a pass or fail count.

It imports `scripts/rect-picker.js` and `scripts/blend.js` directly, so there is
no copy to fall out of date, and it builds the renderer Foundry builds:
`resolution` is `devicePixelRatio` when core's `pixelRatioResolutionScaling` is
on, with `autoDensity: true`. Those two cancel, which is why a drag on a HiDPI
screen lands where the pointer is. The suite checks that, and checks the
no-`autoDensity` case separately, so the divide-by-resolution step cannot be
dropped without something going red.

Two things to know when a run looks stuck:

- **Do not wait on `requestAnimationFrame`.** A page that is not the frontmost
  window never fires one, so an `await` on it hangs forever.
  `getBoundingClientRect()` forces the layout these tests need anyway.
- For the same reason PIXI's ticker does not advance and nothing is painted.
  That costs nothing here, since every assertion is about numbers and mesh
  state rather than pixels.

## The schema probe

`tests/browser/schema-probe.js` checks the tile data the module builds against
Foundry's own `TileDocument` schema: that no field is dropped or renamed, that
cleaned data passes full validation, that `x` and `y` really are the
rectangle's centre the way v14 anchors a tile, that elevation stays inside the
viewed level's band, and that a preset read off a real document and put back
comes out identical three times over.

Paste the file into the browser console on any Foundry page with the client
loaded. **The join screen counts**, so this needs no login and no world: it
only reads the schema and builds documents in memory, creating nothing.

Run it after a Foundry version bump. A field this module sets that a new
version renames would otherwise show up as a tile that quietly lands in the
wrong place, which is the hardest kind of bug to notice at the table. Last
green on 14.368.

## What none of them covers

The palette window itself: whether the buttons do what their labels say, and
whether a Screen-blended loop looks right over a painting. That needs a world
open and a person clicking, and no amount of this replaces it.
