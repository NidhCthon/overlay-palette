// A static server for the browser tests, which need real PIXI and a real
// canvas and so cannot run under node. Dev only: tools/ is not in the deploy's
// SHIPPED list, so none of this reaches the server.
//
//   node tools/serve.mjs
//   then open http://127.0.0.1:8743/tests/browser/index.html
//
// Pass a port as the first argument to use another one.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname, normalize, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const PORT = Number(process.argv[2] ?? 8743);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".png": "image/png"
};

createServer(async (req, res) => {
  // normalize first, so ".." cannot climb out of the repository.
  const rel = normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^[/\\]+/, "");
  const path = join(ROOT, rel || "tests/browser/index.html");
  if (!path.startsWith(ROOT)) return void res.writeHead(403).end("outside the repository");
  try {
    const body = await readFile(path);
    res.writeHead(200, {
      "content-type": TYPES[extname(path).toLowerCase()] ?? "application/octet-stream",
      "cache-control": "no-store"
    });
    res.end(body);
  } catch {
    res.writeHead(404).end(`not found: /${rel}`);
  }
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Serving ${ROOT}`);
  console.log(`Browser tests: http://127.0.0.1:${PORT}/tests/browser/index.html`);
});
