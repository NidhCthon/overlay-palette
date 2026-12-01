// Drag a rectangle on the map and get it back in scene coordinates.
//
// The pointer maths is done here rather than read from canvas.mousePosition,
// because this swallows the events before Foundry's own tools see them and so
// cannot rely on core's handlers having run first. It is the same mapping
// PIXI's event system uses: client pixels to backing-store pixels, divided by
// the renderer's resolution, then through the stage's own transform.
import { isUsableRect, rectFromPoints } from "./placement.js";

/** Where a DOM pointer event is, in the scene's own coordinates. */
export function eventToScene(event) {
  const view = canvas.app.view;
  const box = view.getBoundingClientRect();
  const resolution = canvas.app.renderer.resolution ?? 1;
  const global = {
    x: ((event.clientX - box.left) * (view.width / box.width)) / resolution,
    y: ((event.clientY - box.top) * (view.height / box.height)) / resolution
  };
  return canvas.stage.toLocal(global);
}

let active = null;

/** Is a rectangle being drawn right now? */
export function picking() {
  return !!active;
}

/** Stop the drag in progress, if there is one. */
export function cancelPick() {
  active?.finish(null);
}

/**
 * Let the GM drag a rectangle over the map.
 * @param {{label?: string, colour?: number}} [options]
 * @returns {Promise<{x,y,width,height}|null>} null when cancelled or too small to mean anything
 */
export function pickRect({ label = "Drag a rectangle for the overlay. Escape to cancel.", colour = 0x66ccff } = {}) {
  if (!canvas?.ready) return Promise.resolve(null);
  cancelPick();

  return new Promise((resolve) => {
    const view = canvas.app.view;
    const box = new PIXI.Graphics();
    box.eventMode = "none";
    // The interface layer draws over the map; the stage is the fallback if a
    // future version moves it, so a missing layer costs the preview, not the drag.
    const host = canvas.controls ?? canvas.stage;
    host.addChild(box);
    const previousCursor = view.style.cursor;
    view.style.cursor = "crosshair";
    const notice = ui.notifications.info(label, { permanent: true });

    let start = null;

    const draw = (rect) => {
      box.clear();
      if (!rect) return;
      box.lineStyle({ width: 2, color: colour, alpha: 0.9, alignment: 0 });
      box.beginFill(colour, 0.12);
      box.drawRect(rect.x, rect.y, rect.width, rect.height);
      box.endFill();
    };

    const finish = (rect) => {
      if (active?.finish !== finish) return;
      active = null;
      view.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("keydown", onKey, true);
      box.destroy();
      view.style.cursor = previousCursor;
      // v13 returns an id, v14 a Notification; both know how to go away.
      if (notice?.remove) notice.remove();
      else ui.notifications.remove?.(notice);
      resolve(rect);
    };

    const stop = (event) => { event.preventDefault(); event.stopPropagation(); };

    const onDown = (event) => {
      if (event.button !== 0) return finish(null);
      stop(event);
      start = eventToScene(event);
    };
    const onMove = (event) => {
      if (!start) return;
      stop(event);
      draw(rectFromPoints(start, eventToScene(event)));
    };
    const onUp = (event) => {
      if (!start) return;
      stop(event);
      const rect = rectFromPoints(start, eventToScene(event));
      finish(isUsableRect(rect) ? rect : null);
    };
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      stop(event);
      finish(null);
    };

    active = { finish };
    view.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("keydown", onKey, true);
  });
}
