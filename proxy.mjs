import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const WORK = process.env.SHARLEE_ROOT || "/home/avelsima/Secretária/Projetos/sharlee-replica";
const ROOT = path.join(WORK, "mirror");
const PORT = 4174;
const LOG = path.join(WORK, "proxy-misses.log");
const types = { ".js": "application/javascript", ".css": "text/css", ".html": "text/html", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".glb": "model/gltf-binary", ".json": "application/json", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".ttf": "font/ttf", ".otf": "font/otf" };

fs.writeFileSync(LOG, "");
const log = (s) => fs.appendFileSync(LOG, s + "\n");

http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let rel = urlPath.replace(/^\/+/, "");
  if (!rel || rel.endsWith("/")) rel += "index.html";
  if (!rel.includes(".")) rel += ".html";
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT)) { res.writeHead(400).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isFile()) {
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
    return;
  }
  if (rel.startsWith("assets/remote/")) { log(`MISS-LOCAL ${urlPath}`); res.writeHead(404).end(); return; }
  try {
    const r = await fetch("https://itssharl.ee" + urlPath, { headers: { "user-agent": "Mozilla/5.0", accept: "*/*" } });
    if (!r.ok) { log(`MISS ${r.status} ${urlPath}`); res.writeHead(r.status).end(); return; }
    const buf = Buffer.from(await r.arrayBuffer());
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, buf);
    log(`FETCHED ${buf.length} ${urlPath}`);
    res.writeHead(200, { "content-type": r.headers.get("content-type") || types[path.extname(file)] || "application/octet-stream" });
    res.end(buf);
  } catch (e) {
    log(`ERR ${urlPath} ${e.message}`);
    res.writeHead(502).end();
  }
}).listen(PORT, "127.0.0.1", () => console.log("proxy", PORT));
