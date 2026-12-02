// Check the tile data this module builds against Foundry's own TileDocument
// schema, so a field that a Foundry version renames or drops shows up here
// rather than as a tile that silently lands in the wrong place.
//
// Paste the whole file into the browser console on any Foundry page that has
// the client loaded, including the join screen before anyone signs in. It only
// reads the schema and builds documents in memory; it creates nothing and
// touches no world data.
//
// Last run green on Foundry 14.368.
(async () => {
  const P = await import("/modules/overlay-palette/scripts/placement.js?probe=" + Date.now());
  const BaseTile = foundry.documents.BaseTile;
  const rows = [];
  const log = (ok, name, detail) => rows.push({ "": ok ? "PASS" : "FAIL", check: name, detail: detail ?? "" });

  const RECT = { x: 300, y: 200, width: 640, height: 480 };
  const FLAT = { bottom: 0, top: null };
  const base = (over = {}) => P.overlayTileData({
    src: "assets/effects/Horror/Bats.webm", name: "Bats", cardId: "horror/bats", rect: RECT, level: FLAT, ...over
  });
  // Rebuild from a stored entry the way applyPreset does (overlays.js).
  const fromEntry = (e, level = FLAT) => P.overlayTileData({
    src: e.src, name: e.name, cardId: e.card, rect: e.rect, fit: e.fit, level,
    layer: e.layer, hidden: e.hidden, alpha: e.alpha, rotation: e.rotation, tint: e.tint, blend: e.blend
  });

  // 1. Every field the module sets survives clean(), unrenamed and uncoerced.
  const dressed = base({ tint: "#ff8800", blend: "screen", layer: "ground", rotation: 45, alpha: 0.6, hidden: true, sort: 7 });
  const cleaned = BaseTile.schema.clean(foundry.utils.deepClone(dressed));
  const lost = [];
  (function walk(a, b, path = "") {
    for (const k of Object.keys(a)) {
      const at = path ? `${path}.${k}` : k;
      if (!(k in b)) { lost.push(`${at} dropped`); continue; }
      if (a[k] && typeof a[k] === "object" && !Array.isArray(a[k])) walk(a[k], b[k], at);
      else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) lost.push(`${at}: ${JSON.stringify(a[k])} became ${JSON.stringify(b[k])}`);
    }
  })(dressed, cleaned);
  log(lost.length === 0, "nothing the module sets is dropped or coerced", lost.join("; "));

  // 2. Cleaned data passes full validation, which is what create() does.
  const failure = BaseTile.schema.validate(cleaned, { partial: false });
  log(!failure, "cleaned data passes full validation", failure ? String(failure) : "");

  // 3. A strict document constructs, and lands centred on the rectangle asked for.
  let doc = new BaseTile(base({ tint: "#66ccff", blend: "add" }), { strict: true });
  const centred = doc.x === RECT.x + RECT.width / 2 && doc.y === RECT.y + RECT.height / 2;
  log(centred, "x and y are the rectangle's centre, as v14 anchors a tile", `x${doc.x} y${doc.y}`);
  log(doc.texture.fit === "fill" && doc.video.loop === true && doc.video.volume === 0 && doc.texture.tint.toString() === "#66ccff",
    "fit, loop, volume and tint arrive intact",
    `fit ${doc.texture.fit}, loop ${doc.video.loop}, volume ${doc.video.volume}, tint ${doc.texture.tint}`);

  // 4. Elevation: the floor of the band, or OVERLAY_HEIGHT up, clamped under a ceiling.
  const elev = {
    ground: P.overlayElevation(FLAT, "ground"),
    above: P.overlayElevation(FLAT, "above"),
    groundUpper: P.overlayElevation({ bottom: 20, top: null }, "ground"),
    aboveUpper: P.overlayElevation({ bottom: 20, top: null }, "above"),
    clamped: P.overlayElevation({ bottom: 0, top: 10 }, "above"),
    flatBand: P.overlayElevation({ bottom: 0, top: 0 }, "above"),
    noBand: P.overlayElevation(null, "above")
  };
  log(elev.ground === 0 && elev.above === P.OVERLAY_HEIGHT && elev.groundUpper === 20
    && elev.aboveUpper === 20 + P.OVERLAY_HEIGHT && elev.clamped === 9 && elev.flatBand === 0
    && elev.noBand === P.OVERLAY_HEIGHT,
    "elevation sits in the band and never above its ceiling", JSON.stringify(elev));

  doc = new BaseTile(base({ level: { bottom: 20, top: 40 }, layer: "above" }), { strict: true });
  log(doc.elevation === 39, "a tile on an upper level stays under that level's ceiling", `elevation ${doc.elevation}`);

  // 5. A preset read off a real document and put back is stable.
  const first = P.presetEntry(new BaseTile(base({
    tint: "#66ccff", blend: "screen", layer: "ground", rotation: 30, alpha: 0.45, hidden: true
  }), { strict: true }));
  const second = P.presetEntry(new BaseTile(fromEntry(first), { strict: true }));
  const third = P.presetEntry(new BaseTile(fromEntry(second), { strict: true }));
  log(JSON.stringify(first) === JSON.stringify(second) && JSON.stringify(second) === JSON.stringify(third),
    "a preset survives three trips through a real document",
    JSON.stringify(first) === JSON.stringify(second) ? "" : `${JSON.stringify(first)} then ${JSON.stringify(second)}`);

  // 6. A preset built on a big map lands in the same places on a smaller one.
  const scaled = P.scalePreset([first], { x: 0, y: 0, width: 4000, height: 3000 }, { x: 0, y: 0, width: 2000, height: 1500 });
  const r = scaled[0].rect;
  log(r.x === 150 && r.y === 100 && r.width === 320 && r.height === 240,
    "a preset halves onto a scene half the size", JSON.stringify(r));

  console.table(rows);
  const failed = rows.filter((x) => x[""] === "FAIL").length;
  console.log(failed ? `%c${failed} of ${rows.length} failed` : `%call ${rows.length} passed`,
    `color: ${failed ? "#ff8b7f" : "#7fe08a"}; font-weight: bold`);
  return rows;
})();
