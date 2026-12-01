import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BLENDS, LAYERS, NO_TINT, OVERLAY_HEIGHT, fadeSteps, isUsableRect, normalizeBlend, normalizeLayer,
  normalizeTint, overlayElevation, overlayTileData, presetEntry, rectFromPoints, scalePreset
} from "../scripts/placement.js";

test("an overlay covers the rect, loops silently and never occludes", () => {
  const d = overlayTileData({ src: "a.webm", name: "Rain", rect: { x: 100.4, y: 200, width: 3000, height: 2000 }, sort: 7, cardId: "ambient/rain" });
  // v14 places a tile by its anchor, which is the centre.
  assert.deepEqual([d.texture.anchorX, d.texture.anchorY], [0.5, 0.5]);
  assert.deepEqual([d.x, d.y, d.width, d.height, d.sort], [1600, 1200, 3000, 2000, 7]);
  assert.equal(d.texture.fit, "fill");
  assert.equal(d.texture.tint, NO_TINT);
  assert.equal(d.rotation, 0);
  assert.deepEqual(d.occlusion.modes, []);
  assert.deepEqual(d.video, { loop: true, autoplay: true, volume: 0 });
  assert.deepEqual(d.flags["overlay-palette"], {
    overlay: true, card: "ambient/rain", alpha: 1, blend: "normal", layer: "above"
  });
});

test("a tint, blend and rotation ride along with the tile", () => {
  const d = overlayTileData({
    src: "a.webm", name: "Fog", rect: { x: 0, y: 0, width: 100, height: 100 },
    tint: "#A0F", blend: "screen", layer: "ground", rotation: 45
  });
  // Shorthand hex is expanded, because the Tile document will not take it.
  assert.equal(d.texture.tint, "#aa00ff");
  assert.equal(d.rotation, 45);
  assert.equal(d.flags["overlay-palette"].blend, "screen");
  assert.equal(d.flags["overlay-palette"].layer, "ground");
  assert.equal(d.elevation, 0);
});

test("a look that makes no sense falls back rather than reaching the document", () => {
  assert.equal(normalizeTint("rebeccapurple"), NO_TINT);
  assert.equal(normalizeTint(null), NO_TINT);
  assert.equal(normalizeTint("#ABCDEF"), "#abcdef");
  assert.equal(normalizeBlend("multiply"), "normal");
  assert.equal(normalizeBlend("SCREEN"), "screen");
  assert.equal(normalizeLayer("underfoot"), "above");
  assert.ok(BLENDS.includes("screen") && LAYERS.includes("ground"));
});

test("elevation sits above the level floor, or on it, and inside its ceiling", () => {
  assert.equal(overlayElevation(undefined), OVERLAY_HEIGHT);
  assert.equal(overlayElevation({ bottom: 0, top: null }), OVERLAY_HEIGHT);
  assert.equal(overlayElevation({ bottom: 20, top: null }), 20 + OVERLAY_HEIGHT);
  assert.equal(overlayElevation({ bottom: 0, top: 10 }), 9);
  assert.equal(overlayElevation({ bottom: 5, top: 5 }), 5);
  // On the ground means the floor itself, whichever way the level is stacked.
  assert.equal(overlayElevation({ bottom: 20, top: null }, "ground"), 20);
  assert.equal(overlayElevation({ bottom: 0, top: 10 }, "ground"), 0);
});

test("a rectangle comes out the same dragged from any corner", () => {
  const a = rectFromPoints({ x: 10, y: 10 }, { x: 110, y: 60 });
  const b = rectFromPoints({ x: 110, y: 60 }, { x: 10, y: 10 });
  assert.deepEqual(a, { x: 10, y: 10, width: 100, height: 50 });
  assert.deepEqual(a, b);
  assert.equal(isUsableRect(a), true);
  assert.equal(isUsableRect({ x: 0, y: 0, width: 4, height: 400 }), false);
  assert.equal(isUsableRect(null), false);
});

test("a fade ends exactly on its target", () => {
  assert.deepEqual(fadeSteps(0, 1, 4), [0.25, 0.5, 0.75, 1]);
  assert.equal(fadeSteps(0.7, 0).at(-1), 0);
  assert.equal(fadeSteps(0, 0.35).at(-1), 0.35);
});

test("a preset remembers an overlay as the rectangle it covers", () => {
  const tile = {
    name: "Rain", x: 600, y: 400, width: 1000, height: 600, rotation: 15, alpha: 0.8, hidden: true,
    texture: { src: "Ambient/Rain.webm", fit: "cover", tint: "#88ccff" },
    flags: { "overlay-palette": { overlay: true, card: "ambient/rain", alpha: 0.8, blend: "screen", layer: "ground" } }
  };
  const e = presetEntry(tile);
  assert.deepEqual(e.rect, { x: 100, y: 100, width: 1000, height: 600 });
  assert.deepEqual(
    [e.src, e.fit, e.tint, e.blend, e.layer, e.rotation, e.alpha, e.hidden],
    ["Ambient/Rain.webm", "cover", "#88ccff", "screen", "ground", 15, 0.8, true]
  );
});

test("a preset lands in the same place on a scene of another size", () => {
  const from = { x: 0, y: 0, width: 2000, height: 1000 };
  const to = { x: 100, y: 50, width: 1000, height: 500 };
  const entries = [{ src: "a.webm", rect: { x: 1000, y: 500, width: 400, height: 200 } }];
  const [moved] = scalePreset(entries, from, to);
  // Dead centre of the old scene is dead centre of the new one.
  assert.deepEqual(moved.rect, { x: 600, y: 300, width: 200, height: 100 });
  // The same scene twice over leaves the entries untouched.
  assert.equal(scalePreset(entries, from, from), entries);
  assert.equal(scalePreset(entries, null, to), entries);
});
