// Placing, changing, fading and removing overlay tiles on the viewed scene.
import { MODULE_ID } from "./constants.js";
import { applyBlend } from "./blend.js";
import {
  NO_TINT, fadeSteps, normalizeBlend, normalizeLayer, normalizeTint, overlayElevation, overlayTileData
} from "./placement.js";
import { entriesFor } from "./presets.js";

const STEP_MS = 110;
const running = new Map();

/** Overlay tiles on a scene, in stacking order. */
export function sceneOverlays(scene = canvas?.scene) {
  if (!scene) return [];
  return scene.tiles.filter((t) => t.getFlag(MODULE_ID, "overlay")).sort((a, b) => a.sort - b.sort);
}

/** The elevation band of the level being viewed, as plain numbers. */
export function viewedLevelBand() {
  const e = canvas?.level?.elevation ?? {};
  return { bottom: e.bottom ?? e.base ?? 0, top: e.top ?? null };
}

/** The whole visible scene, which is what an overlay covers unless it is given a rectangle. */
export function sceneRect() {
  return canvas?.dimensions?.sceneRect ?? { x: 0, y: 0, width: 0, height: 0 };
}

function nextSort() {
  return Math.max((canvas?.tiles?.getMaxSort?.() ?? 0) + 1, 0);
}

/**
 * Put an effect on the viewed scene.
 * @param {{src: string, name: string, cardId: string}} effect
 * @param {object} options  fit, hidden, fade, and any of rect, tint, blend, layer, rotation, alpha
 */
export async function addOverlay(effect, { fit, hidden, fade, rect, tint, blend, layer, rotation, alpha } = {}) {
  const scene = canvas?.scene;
  if (!scene) return null;
  const data = overlayTileData({
    ...effect,
    rect: rect ?? sceneRect(),
    fit,
    level: viewedLevelBand(),
    layer,
    hidden,
    tint,
    blend,
    rotation,
    alpha: alpha ?? 1,
    sort: nextSort()
  });
  const fadeIn = fade && !hidden;
  const target = data.alpha;
  if (fadeIn) data.alpha = 0;
  const [tile] = await scene.createEmbeddedDocuments("Tile", [data]);
  if (fadeIn) await fadeTo(tile, target);
  return tile;
}

/** Drag data for core's Tile drop: the effect at its own size where it lands, with overlay settings. */
export function overlayDragData(effect, options = {}) {
  const data = overlayTileData({
    ...effect, rect: { x: 0, y: 0, width: 0, height: 0 }, level: viewedLevelBand(), ...options
  });
  delete data.x; delete data.y; delete data.width; delete data.height;
  data.texture = { src: effect.src, tint: normalizeTint(options.tint) };
  return { type: "Tile", tileSize: canvas?.dimensions?.size, ...data };
}

/* -------------------------------------------- */
/*  Changing one that is already up              */
/* -------------------------------------------- */

/** Show or hide an overlay, fading if asked. A hidden tile keeps its opacity for next time. */
export async function setShown(tile, show, { fade = true } = {}) {
  const target = tile.getFlag(MODULE_ID, "alpha") ?? 1;
  if (show) {
    if (!fade) return tile.update({ hidden: false, alpha: target });
    await tile.update({ hidden: false, alpha: 0 });
    return fadeTo(tile, target);
  }
  if (fade && !tile.hidden) await fadeTo(tile, 0);
  if (!tile.parent?.tiles.has(tile.id)) return;
  return tile.update({ hidden: true, alpha: target });
}

/** Set an overlay's opacity and remember it for when it is shown again. */
export function setOpacity(tile, alpha) {
  return tile.update({ alpha, [`flags.${MODULE_ID}.alpha`]: alpha });
}

/** Recolour the loop. White puts its own colours back. */
export function setTint(tile, tint) {
  return tile.update({ "texture.tint": normalizeTint(tint) });
}

/** Normal, Add or Screen. The mesh is updated at once so the map changes under the cursor. */
export async function setBlend(tile, blend) {
  const mode = normalizeBlend(blend);
  await tile.update({ [`flags.${MODULE_ID}.blend`]: mode });
  applyBlend(tile.object);
  return tile;
}

/** Move an overlay between the floor and over the tokens' heads. */
export function setLayer(tile, layer) {
  const where = normalizeLayer(layer);
  return tile.update({
    elevation: overlayElevation(viewedLevelBand(), where),
    [`flags.${MODULE_ID}.layer`]: where
  });
}

/** Turn an overlay on the spot, in degrees. */
export function setRotation(tile, degrees) {
  const d = Number(degrees);
  return tile.update({ rotation: Number.isFinite(d) ? ((d % 360) + 360) % 360 : 0 });
}

/** Put an overlay in a different rectangle, keeping everything else about it. */
export function setRect(tile, rect) {
  return tile.update({
    x: Math.round(rect.x + rect.width / 2),
    y: Math.round(rect.y + rect.height / 2),
    width: Math.round(rect.width),
    height: Math.round(rect.height)
  });
}

/** Stretch an overlay back over the whole scene. */
export function fitToScene(tile) {
  return setRect(tile, sceneRect());
}

/** Raise or lower an overlay in the stack of overlays. */
export async function restack(tile, direction) {
  const others = sceneOverlays().filter((t) => t.id !== tile.id);
  const sorts = others.map((t) => t.sort);
  const sort = direction === "up" ? Math.max(tile.sort, ...sorts, 0) + 1 : Math.min(tile.sort, ...sorts, 0) - 1;
  return tile.update({ sort });
}

/** Select the tile on the map so core's own handles are to hand. */
export function selectOnCanvas(tile) {
  const object = tile.object;
  if (!object) return;
  canvas.tiles.activate();
  object.control({ releaseOthers: true });
  canvas.animatePan({ x: tile.x, y: tile.y, duration: 250 });
}

export async function removeOverlay(tile, { fade = true } = {}) {
  if (fade && !tile.hidden) await fadeTo(tile, 0);
  if (tile.parent?.tiles.has(tile.id)) await tile.delete();
}

/** Step a tile's alpha to a value. A newer fade on the same tile cancels this one. */
export async function fadeTo(tile, to) {
  const token = {};
  running.set(tile.id, token);
  for (const alpha of fadeSteps(tile.alpha, to)) {
    if (running.get(tile.id) !== token || !tile.parent?.tiles.has(tile.id)) return;
    await tile.update({ alpha }, { animate: false });
    await new Promise((r) => setTimeout(r, STEP_MS));
  }
  if (running.get(tile.id) === token) running.delete(tile.id);
}

/* -------------------------------------------- */
/*  Presets                                      */
/* -------------------------------------------- */

/**
 * Put every overlay in a preset onto the viewed scene, in one document call.
 * @returns {number} how many went on
 */
export async function applyPreset(preset, { hidden = null, fade = false } = {}) {
  const scene = canvas?.scene;
  const entries = entriesFor(preset, sceneRect());
  if (!scene || !entries.length) return 0;
  let sort = nextSort();
  const data = entries.map((e) => overlayTileData({
    src: e.src,
    name: e.name,
    cardId: e.card,
    rect: e.rect,
    fit: e.fit,
    level: viewedLevelBand(),
    layer: e.layer,
    hidden: hidden ?? e.hidden,
    alpha: fade ? 0 : e.alpha,
    rotation: e.rotation,
    tint: e.tint,
    blend: e.blend,
    sort: sort++
  }));
  // Keep each tile's intended opacity on the flag even while it fades up from nothing.
  data.forEach((d, i) => { d.flags[MODULE_ID].alpha = entries[i].alpha; });
  const tiles = await scene.createEmbeddedDocuments("Tile", data);
  if (fade) await Promise.all(tiles.filter((t) => !t.hidden).map((t, i) => fadeTo(t, entries[i].alpha)));
  return tiles.length;
}

