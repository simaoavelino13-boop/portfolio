import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import {
  MIRROR_DIR,
  loadPortfolioData,
  renderDynamicHtml,
  renderDynamicNextData,
} from "./lib/portfolio.mjs";

const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || "127.0.0.1";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".eot": "application/vnd.ms-fontobject",
  ".glb": "model/gltf-binary",
  ".bin": "application/octet-stream",
  ".pdf": "application/pdf",
};

function resolveStaticAsset(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0]).replace(/^\/+/, "");
  if (!clean) return null;
  const p = path.join(MIRROR_DIR, clean);
  if (!p.startsWith(MIRROR_DIR + path.sep)) return null;
  if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  return null;
}

http
  .createServer((req, res) => {
    const url = req.url || "/";
    const pathname = url.split("?")[0];

    if (pathname === "/api/portfolio") {
      res.writeHead(200, { "content-type": TYPES[".json"] });
      res.end(JSON.stringify(loadPortfolioData(), null, 2));
      return;
    }

    const nextDataJson = renderDynamicNextData(url);
    if (nextDataJson !== null) {
      res.writeHead(200, { "content-type": TYPES[".json"] });
      res.end(nextDataJson);
      return;
    }

    const dynamicHtml = renderDynamicHtml(url);
    if (dynamicHtml !== null) {
      res.writeHead(200, { "content-type": TYPES[".html"] });
      res.end(dynamicHtml);
      return;
    }

    const asset = resolveStaticAsset(url);
    if (!asset) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("404 " + url);
      return;
    }
    res.writeHead(200, {
      "content-type": TYPES[path.extname(asset)] || "application/octet-stream",
    });
    fs.createReadStream(asset).pipe(res);
  })
  .listen(PORT, HOST, () =>
    console.log(`Dynamic portfolio server running at http://${HOST}:${PORT}`)
  );
