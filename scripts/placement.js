// What a palette overlay looks like as a Tile. Pure, so it is testable in node.
import { MODULE_ID } from "./constants.js";

// How far above the viewed level's floor an overlay sits when it is set to sit
// above the party. Tokens stand on the floor (or a little above it when
// flying), and tiles sort by elevation, so this keeps rain and fog over them.
export const OVERLAY_HEIGHT = 50;

// Where an overlay sits relative to the tokens. "ground" puts it on the floor
// itself, which is where a pool of mist or a puddle of light belongs; "above"
// puts it over everyone's heads, which is where rain and drifting fog belong.
export const LAYERS = Object.freeze(["ground", "above"]);

// Core's tile sheet offers no blend mode, but a tile's mesh takes one, so the
// module sets it after the tile is drawn. Screen throws away black, which is
// what a white-on-black stock loop needs to stop being a black rectangle.
export const BLENDS = Object.freeze(["normal", "add", "screen"]);

export const NO_TINT = "#ffffff";

/** A hex colour the Tile document will accept, or white when the input is not one. */
export function normalizeTint(tint) {
  const s = String(tint ?? "").trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  return NO_TINT;
}

/** One of BLENDS, or "normal" for anything else. */
export function normalizeBlend(blend) {
  const s = String(blend ?? "").trim().toLowerCase();
  return BLENDS.includes(s) ? s : "normal";
}

/** One of LAYERS, or "above" for anything else. */
export function normalizeLayer(layer) {
  const s = String(layer ?? "").trim().toLowerCase();
  return LAYERS.includes(s) ? s : "above";
}

/** A rectangle from two corners dragged in any direction, with its edges rounded. */
export function rectFromPoints(a, b) {
  const x = Math.round(Math.min(a.x, b.x));
  const y = Math.round(Math.min(a.y, b.y));
  return { x, y, width: Math.round(Math.abs(b.x - a.x)), height: Math.round(Math.abs(b.y - a.y)) };
}

/** Is a dragged rectangle big enough to have been meant? */
export function isUsableRect(rect, min = 24) {
  return !!rect && rect.width >= min && rect.height >= min;
}

/**
 * Creation data for an overlay tile.
 * @param {object} o
 * @param {string} o.src            the effect file
 * @param {string} o.name           shown in the tile list and the palette's scene tab
 * @param {{x:number,y:number,width:number,height:number}} o.rect  the area to cover
 * @param {"cover"|"fill"} o.fit    fill stretches the loop to the rect; cover keeps its shape,
 *                                  and since core never crops a tile, it spills past the rect
 * @param {{bottom:number|null, top:number|null}} [o.level]  the elevation band of the viewed level
 * @param {"ground"|"above"} [o.layer]  on the floor under the tokens, or over their heads
 * @param {boolean} [o.hidden]      start hidden, to reveal later
 * @param {number} [o.alpha]
 * @param {number} [o.rotation]     degrees
 * @param {string} [o.tint]         "#rrggbb"; white leaves the loop's own colour alone
 * @param {"normal"|"add"|"screen"} [o.blend]
 * @param {number} [o.sort]
 * @param {string} [o.cardId]       the palette card it came from
 */
export function overlayTileData({
  src, name, rect, fit = "fill", level, layer = "above", hidden = false,
  alpha = 1, rotation = 0, tint = NO_TINT, blend = "normal", sort = 0, cardId = null
}) {
  const colour = normalizeTint(tint);
  const mode = normalizeBlend(blend);
  const where = normalizeLayer(layer);
  return {
    name,
    texture: { src, fit, anchorX: 0.5, anchorY: 0.5, tint: colour },
    // In v14 a tile's x and y are where its anchor sits, so the centre here.
    x: Math.round(rect.x + rect.width / 2),
    y: Math.round(rect.y + rect.height / 2),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
    rotation,
    elevation: overlayElevation(level, where),
    sort,
    alpha,
    hidden,
    // No occlusion modes: the overlay never fades when a token walks under it.
    occlusion: { modes: [], alpha: 0 },
    video: { loop: true, autoplay: true, volume: 0 },
    flags: { [MODULE_ID]: { overlay: true, card: cardId, alpha, blend: mode, layer: where } }
  };
}

/**
 * Where an overlay sits in the viewed level's elevation band.
 * "above" clears the tokens' heads; "ground" lies on the floor they stand on.
 * A level with a ceiling keeps the overlay inside it.
 */
export function overlayElevation(level, layer = "above") {
  const bottom = level?.bottom ?? 0;
  const top = level?.top ?? null;
  const want = normalizeLayer(layer) === "ground" ? bottom : bottom + OVERLAY_HEIGHT;
  if (top === null || top === undefined) return want;
  return Math.min(want, Math.max(bottom, top - 1));
}

/**
 * The alpha values a fade passes through, ending exactly on `to`.
 * Each step is one document update, so a fade is a handful of updates, not a frame-rate animation.
 */
export function fadeSteps(from, to, steps = 6) {
  const out = [];
  for (let i = 1; i <= steps; i++) out.push(Math.round((from + (to - from) * (i / steps)) * 1000) / 1000);
  return out;
}

/**
 * What a preset remembers about one overlay, and what it takes to put it back.
 * Only the fields the palette itself sets, so a preset stays small and readable.
 */
export function presetEntry(tile) {
  const flags = tile.flags?.[MODULE_ID] ?? {};
  return {
    src: tile.texture?.src,
    name: tile.name,
    card: flags.card ?? null,
    fit: tile.texture?.fit ?? "fill",
    tint: normalizeTint(tile.texture?.tint),
    blend: normalizeBlend(flags.blend),
    layer: normalizeLayer(flags.layer),
    rotation: tile.rotation ?? 0,
    alpha: flags.alpha ?? tile.alpha ?? 1,
    hidden: !!tile.hidden,
    // Stored as the rectangle it covers, so applying it reads like placing it.
    rect: {
      x: Math.round((tile.x ?? 0) - (tile.width ?? 0) / 2),
      y: Math.round((tile.y ?? 0) - (tile.height ?? 0) / 2),
      width: Math.round(tile.width ?? 0),
      height: Math.round(tile.height ?? 0)
    }
  };
}

/**
 * A preset's entries moved from the scene it was saved on to the one it is going onto.
 * Scene rectangles differ in size and in where the padding puts their origin, so a
 * preset saved on a 4000px map lands in the right place on a 2000px one.
 */
export function scalePreset(entries, from, to) {
  if (!from?.width || !from?.height || !to?.width || !to?.height) return entries;
  const sx = to.width / from.width;
  const sy = to.height / from.height;
  if (sx === 1 && sy === 1 && from.x === to.x && from.y === to.y) return entries;
  return entries.map((e) => ({
    ...e,
    rect: {
      x: Math.round(to.x + (e.rect.x - from.x) * sx),
      y: Math.round(to.y + (e.rect.y - from.y) * sy),
      width: Math.round(e.rect.width * sx),
      height: Math.round(e.rect.height * sy)
    }
  }));
}
