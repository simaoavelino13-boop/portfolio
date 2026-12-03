import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORK = process.env.SHARLEE_ROOT || __dirname;
const ROOT = path.join(WORK, "mirror");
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

function resolve(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0]);
  let rel = clean.replace(/^\/+/, "").replace(/\/$/, "");
  if (rel === "") return path.join(ROOT, "index.html");
  const candidates = [rel, `${rel}.html`, path.join(rel, "index.html")];
  for (const c of candidates) {
    const p = path.join(ROOT, c);
    if (!p.startsWith(ROOT + path.sep) && p !== ROOT) continue;
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  }
  return null;
}

function resolveNextData(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0]);
  const m = clean.match(/^\/_next\/data\/[^/]+\/(en|fr)\/(.+)\.json$/);
  if (!m) return null;
  const [, locale, routePath] = m;
  const pageRel =
    routePath === "index"
      ? locale === "en"
        ? "index.html"
        : `${locale}.html`
      : locale === "en"
        ? `${routePath}.html`
        : `${locale}/${routePath}.html`;
  const htmlPath = path.join(ROOT, pageRel);
  if (!htmlPath.startsWith(ROOT + path.sep) || !fs.existsSync(htmlPath)) {
    return null;
  }
  const html = fs.readFileSync(htmlPath, "utf8");
  const dataMatch = html.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
  );
  if (!dataMatch) return null;
  const nextData = JSON.parse(dataMatch[1]);
  const payload = { pageProps: nextData.props?.pageProps || {} };
  if (nextData.props?.__N_SSG) payload.__N_SSG = true;
  if (nextData.props?.__N_SSP) payload.__N_SSP = true;
  return JSON.stringify(payload);
}

http
  .createServer((req, res) => {
    const url = req.url || "/";
    const nextDataJson = resolveNextData(url);
    if (nextDataJson !== null) {
      res.writeHead(200, { "content-type": TYPES[".json"] });
      res.end(nextDataJson);
      return;
    }

    const file = resolve(url);
    if (!file) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("404 " + url);
      return;
    }
    res.writeHead(200, {
      "content-type": TYPES[path.extname(file)] || "application/octet-stream",
    });
    fs.createReadStream(file).pipe(res);
  })
  .listen(PORT, HOST, () =>
    console.log(`Portfolio server running at http://${HOST}:${PORT}`)
  );
