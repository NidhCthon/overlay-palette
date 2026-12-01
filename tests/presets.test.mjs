import { test } from "node:test";
import assert from "node:assert/strict";
import "./foundry.mjs";
import { allPresets, deletePreset, entriesFor, getPreset, presetKey, savePreset } from "../scripts/presets.js";

// presets.js reads a world setting, so register it the way the module does.
game.settings.register("overlay-palette", "presets", { default: {} });

/** A stand-in for a Tile document with only the fields a preset reads. */
function tile(src, rect, extra = {}) {
  return {
    toObject: () => ({
      name: src,
      x: rect.x + rect.width / 2,
      y: rect.y + rect.height / 2,
      width: rect.width,
      height: rect.height,
      rotation: 0,
      alpha: 1,
      hidden: false,
      texture: { src, fit: "fill", tint: "#ffffff" },
      flags: { "overlay-palette": { overlay: true, card: null, alpha: 1, blend: "normal", layer: "above" } },
      ...extra
    })
  };
}

const SCENE = { x: 0, y: 0, width: 2000, height: 1000 };

test("a preset is found under any casing of its name", async () => {
  await savePreset("Storm", [tile("Rain.webm", { x: 0, y: 0, width: 2000, height: 1000 })], SCENE);
  assert.equal(presetKey(" STORM "), "storm");
  assert.equal(getPreset("storm").name, "Storm");
  assert.equal(getPreset("StOrM").entries.length, 1);
  assert.equal(getPreset("nothing"), null);
});

test("saving the same name again replaces it rather than adding a second", async () => {
  await savePreset("Storm", [
    tile("Rain.webm", { x: 0, y: 0, width: 2000, height: 1000 }),
    tile("Lightning.webm", { x: 500, y: 0, width: 500, height: 400 })
  ], SCENE);
  assert.equal(allPresets().filter((p) => p.name === "Storm").length, 1);
  assert.equal(getPreset("Storm").entries.length, 2);
});

test("presets come back in name order and can be forgotten", async () => {
  await savePreset("Ash", [tile("Ash.webm", { x: 0, y: 0, width: 100, height: 100 })], SCENE);
  assert.deepEqual(allPresets().map((p) => p.name), ["Ash", "Storm"]);
  await deletePreset("ash");
  assert.deepEqual(allPresets().map((p) => p.name), ["Storm"]);
});

test("applying a preset moves its rectangles onto the scene it is going to", () => {
  const preset = getPreset("Storm");
  const half = { x: 0, y: 0, width: 1000, height: 500 };
  const [rain, lightning] = entriesFor(preset, half);
  assert.deepEqual(rain.rect, { x: 0, y: 0, width: 1000, height: 500 });
  assert.deepEqual(lightning.rect, { x: 250, y: 0, width: 250, height: 200 });
  assert.deepEqual(entriesFor(null, half), []);
});
