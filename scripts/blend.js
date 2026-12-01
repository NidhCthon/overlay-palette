// Blend modes for overlay tiles.
//
// Core's tile sheet has no blend control, so the mode lives in the tile's own
// flags and is pushed onto the mesh after core draws it. Screen is the one that
// earns its keep: a loop painted white-on-black is a black rectangle on Normal
// and reads correctly on Screen, which is most stock footage that is not sold
// with an alpha channel.
import { MODULE_ID } from "./constants.js";
import { normalizeBlend } from "./placement.js";

/** The PIXI constant for a stored mode name. Foundry premultiplies for us. */
export function pixiBlend(name) {
  switch (normalizeBlend(name)) {
    case "add": return PIXI.BLEND_MODES.ADD;
    case "screen": return PIXI.BLEND_MODES.SCREEN;
    default: return PIXI.BLEND_MODES.NORMAL;
  }
}

/** Push a tile's stored blend mode onto its mesh. Safe to call on any tile. */
export function applyBlend(tile) {
  const mesh = tile?.mesh;
  if (!mesh) return;
  const flag = tile.document?.getFlag?.(MODULE_ID, "blend");
  if (!tile.document?.getFlag?.(MODULE_ID, "overlay")) return;
  const want = pixiBlend(flag);
  if (mesh.blendMode !== want) mesh.blendMode = want;
}

export function applyBlendToScene() {
  for (const tile of canvas?.tiles?.placeables ?? []) applyBlend(tile);
}

export function registerBlendHooks() {
  // drawTile fires when the placeable is built, refreshTile whenever core
  // rebuilds the mesh's state, which is where a Normal mode would creep back.
  Hooks.on("drawTile", applyBlend);
  Hooks.on("refreshTile", applyBlend);
  Hooks.on("canvasReady", applyBlendToScene);
}
