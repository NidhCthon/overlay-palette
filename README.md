# Overlay Palette

A GM menu for animated overlays in Foundry VTT v14: rain, fog, moonlight through a window, bats, fireflies and the like. It reads a folder of loops you already own and puts them on the map, over the whole scene or over one corner of the art.

Open it from the **Tiles** controls (the cloud-and-rain button), or bind a key under *Configure Controls*.

![A forest clearing: embers dropped into a rectangle around the fire ring, fireflies and fog over the whole scene, the fog retinted cold, then rain and lightning, and the whole storm cleared and restored from one preset](docs/demo.webp)

The map and every loop in that recording were generated for it, since the module ships no artwork of its own.

## Browsing

- **One tab per folder** under the effects folder (default `assets/effects`), plus **In this scene**.
- **One card per effect.** Files that differ only by colour or intensity are grouped: `Fire`, `Fire + blue` and `Fire red` become one *Fire* card with colour chips and a Light/Normal/Heavy switch. Lowercase words after the name are variants (`Forest Dry  night fireflies`), and a lone `+` or `-` is the intensity.
- **Hover** a card to play the loop.

## Placing

Three ways, because a scene that is a map and a scene that is a painting want different things:

- **Click** a card to cover the whole scene with it.
- **The crop button** on a card hands you a crosshair: drag a rectangle over the map and the loop goes in that rectangle. This is the one for painted scenes, where a fire belongs in the hearth and nowhere else. Escape cancels.
- **Drag** the card onto the map to drop it at its own size (Alt drops it hidden).

**Add hidden** places it so you can reveal it later; **Fade** fades it in and out instead of popping. Foundry draws a hidden overlay for you at half opacity, as it does any hidden placeable for a GM, so it does not go invisible on your own screen. It is not drawn for players. Stretch to fit is the default; *Keep shape* preserves a 16:9 loop's proportions, and since Foundry never crops a tile, it spills past the area on a rectangle of another shape.

## Tint, blend and layer

The second bar sets how the next overlay is placed, and every overlay already up can be changed the same way from its own row.

- **Tint** recolours the loop. White leaves its own colours alone. A pack that ships six colours of fog now ships as many as you want.
- **Blend** is Normal, Add or Screen. Core's tile sheet has no blend control, so this one is the module's: it sets the mode on the tile's mesh after Foundry draws it. **Screen throws away black**, which is what every white-on-black loop needs to stop being a black rectangle, so a great deal of stock footage that has no alpha channel becomes usable.
- **Layer** is over the tokens or on the ground. Rain belongs overhead. A pool of mist or a puddle of light belongs under the party's feet.

## In this scene

Every overlay on the viewed scene, in stacking order. The row shows it, hides it (with a fade), sets its opacity and removes it. Open the caret for the rest: tint, blend, layer, rotation, **Re-place** (drag it a new rectangle), **Whole scene**, bring forward, send backward, and a crosshair that selects the tile on the map so core's own drag handles are to hand.

## Presets

**Save these as a preset** remembers every overlay on the scene under a name: the file, the rectangle, the tint, the blend, the layer and the opacity. Apply it on any scene and the whole set goes back on in one go.

A preset stores the rectangle each overlay covered along with the scene it was saved on, so a Storm built on a 4000px map lands in the same places on a 2000px one.

Hidden only means hidden from view. Foundry sends every tile and every file under `Data/` to every client.

## Thumbnails

Cards use a WebP poster from the thumbnails folder (default `assets/effects-thumbs`), which mirrors the effects folder. Make them with ffmpeg:

```
node tools/make-thumbs.mjs <effects dir> <thumbs dir>
```

It skips posters that already exist. Without a poster, a card shows the video's first frame.

## Effects are yours, not the module's

Overlay Palette ships no loops. It reads a folder you point it at. Artwork you are licensed to use at your own table usually cannot be redistributed, so keep it in the world's own `Data/` folder and out of any repository.

## Development

```
node --test tests/*.test.mjs
```

A bare `tests/` argument fails with one misleading failure, so pass the glob. The file naming, the tile data, the rectangle maths and the presets are plain functions over plain data, so they run in node without Foundry.

The rectangle picker and the blend modes need a real canvas, so they have a suite of their own against PIXI 7.4.3, the version Foundry v14 bundles:

```
node tools/serve.mjs
```

Then open <http://127.0.0.1:8743/tests/browser/index.html>, which runs on load and puts the result in the page title. [tests/README.md](tests/README.md) says what each suite covers and what neither one can.

```
node tools/deploy.mjs              # install and restart Foundry (refuses while people are connected)
node tools/deploy.mjs --no-restart # scripts/styles only; players reload
```
