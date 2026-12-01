// Named sets of overlays, saved once and dropped onto any scene.
//
// A preset is a list of placements, not a list of files: each entry remembers
// the rectangle it covered, its tint, blend, layer and opacity. It also
// remembers the scene rectangle it was saved on, so "Storm" built on a big map
// lands in the same places on a small one.
import { MODULE_ID } from "./constants.js";
import { presetEntry, scalePreset } from "./placement.js";

export const PRESETS = "presets";

/** A stable key for a preset's name, so "Storm" and "storm" are the same preset. */
export function presetKey(name) {
  return String(name ?? "").trim().toLowerCase();
}

export function allPresets() {
  const stored = game.settings.get(MODULE_ID, PRESETS) ?? {};
  return Object.values(stored).sort((a, b) => a.name.localeCompare(b.name));
}

export function getPreset(name) {
  return (game.settings.get(MODULE_ID, PRESETS) ?? {})[presetKey(name)] ?? null;
}

/** Save the overlays as they stand on a scene under a name, replacing any preset of that name. */
export async function savePreset(name, tiles, sceneRect) {
  const key = presetKey(name);
  if (!key) return null;
  const preset = {
    name: String(name).trim(),
    savedOn: { x: sceneRect.x, y: sceneRect.y, width: sceneRect.width, height: sceneRect.height },
    entries: tiles.map((t) => presetEntry(t.toObject ? t.toObject() : t))
  };
  const stored = { ...(game.settings.get(MODULE_ID, PRESETS) ?? {}), [key]: preset };
  await game.settings.set(MODULE_ID, PRESETS, stored);
  return preset;
}

export async function deletePreset(name) {
  const stored = { ...(game.settings.get(MODULE_ID, PRESETS) ?? {}) };
  delete stored[presetKey(name)];
  await game.settings.set(MODULE_ID, PRESETS, stored);
}

/** A preset's entries, moved onto the scene rectangle they are going to. */
export function entriesFor(preset, sceneRect) {
  if (!preset) return [];
  return scalePreset(preset.entries ?? [], preset.savedOn, sceneRect);
}
