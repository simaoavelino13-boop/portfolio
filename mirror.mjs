import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = "/tmp/opencode/sharlee/mirror";
const ORIGINS = ["https://itssharl.ee", "https://www.itssharl.ee"];
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";

const seen = new Map();
const remoteMap = new Map();

function localPathFor(url) {
  const u = new URL(url);
  let p = decodeURIComponent(u.pathname);
  if (p.endsWith("/")) p += "index.html";
  return path.join(ROOT, p);
}

function extFor(contentType, url) {
  const ct = (contentType || "").split(";")[0].trim();
  const map = {
    "image/webp": ".webp", "image/jpeg": ".jpg", "image/png": ".png",
    "image/svg+xml": ".svg", "image/gif": ".gif", "image/avif": ".avif",
    "font/woff2": ".woff2", "font/woff": ".woff", "text/css": ".css",
    "application/javascript": ".js", "text/javascript": ".js",
    "video/mp4": ".mp4", "application/json": ".json",
  };
  if (map[ct]) return map[ct];
  const m = new URL(url).pathname.match(/\.[a-z0-9]{2,5}$/i);
  return m ? "" : ".bin";
}

async function fetchTo(url, dest) {
  const res = await fetch(url, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  return { buf, contentType: res.headers.get("content-type"), status: res.status };
}

function collectUrls(text) {
  const urls = new Set();
  for (const m of text.matchAll(/(?:src|href)="([^"]+)"/g)) urls.add(m[1]);
  for (const m of text.matchAll(/srcset="([^"]+)"/g)) {
    for (const part of m[1].split(",")) {
      const u = part.trim().split(/\s+/)[0];
      if (u) urls.add(u);
    }
  }
  for (const m of text.matchAll(/url\((['"]?)([^'")]+)\1\)/g)) urls.add(m[2]);
  return [...urls];
}

async function main() {
  const pageFiles = fs.readdirSync(path.join(ROOT, "pages")).filter((f) => f.endsWith(".html"));
  const queue = [];
  const htmls = new Map();

  for (const f of pageFiles) {
    const html = fs.readFileSync(path.join(ROOT, "pages", f), "utf8");
    htmls.set(f, html);
    for (const raw of collectUrls(html)) {
      if (raw.startsWith("data:") || raw.startsWith("mailto:") || raw.startsWith("#")) continue;
      let abs;
      try { abs = new URL(raw, "https://itssharl.ee/work/sharlee").href; } catch { continue; }
      const host = new URL(abs).host;
      if (host === "eu-central-1.graphassets.com") queue.push(abs);
      else if (ORIGINS.includes(new URL(abs).origin)) queue.push(abs.split("#")[0]);
    }
  }

  // also pull chunks listed in the manifests so the bundle is complete
  for (const f of ["_buildManifest.js", "_ssgManifest.js"]) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    const txt = fs.readFileSync(p, "utf8");
    for (const m of txt.matchAll(/"(\/_next\/static\/[^"]+)"/g)) queue.push("https://itssharl.ee" + m[1]);
  }

  const uniq = [...new Set(queue)];
  let ok = 0;
  const failures = [];
  for (const url of uniq) {
    if (seen.has(url)) continue;
    seen.set(url, true);
    try {
      const isRemote = new URL(url).host === "eu-central-1.graphassets.com";
      if (isRemote) {
        if (remoteMap.has(url)) continue;
        const probe = await fetch(url, { headers: { "user-agent": UA } });
        if (!probe.ok) throw new Error(`${probe.status} ${url}`);
        const buf = Buffer.from(await probe.arrayBuffer());
        const hash = crypto.createHash("sha1").update(url).digest("hex").slice(0, 10);
        const base = path.basename(new URL(url).pathname) || "asset";
        const ext = extFor(probe.headers.get("content-type"), url);
        const rel = path.posix.join("assets", "remote", `${hash}-${base}${ext}`);
        const dest = path.join(ROOT, rel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, buf);
        remoteMap.set(url, "/" + rel);
        ok++;
      } else {
        const dest = localPathFor(url);
        await fetchTo(url, dest);
        ok++;
      }
    } catch (e) {
      failures.push(String(e.message || e));
    }
  }

  // rewrite HTML and local CSS/JS references
  const replaceAllIn = (text) => {
    let out = text;
    for (const [remote, local] of remoteMap) out = out.split(remote).join(local);
    for (const o of ORIGINS) out = out.split(o).join("");
    return out;
  };

  for (const [f, html] of htmls) {
    fs.writeFileSync(path.join(ROOT, "pages", f), replaceAllIn(html));
  }

  // CSS url() references to local paths
  const cssDirs = [...new Set([...seen.keys()].filter((u) => u.endsWith(".css")).map((u) => path.dirname(localPathFor(u))))];
  for (const dir of cssDirs) {
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".css"))) {
      const p = path.join(dir, f);
      const txt = fs.readFileSync(p, "utf8");
      fs.writeFileSync(p, replaceAllIn(txt));
    }
  }

  fs.writeFileSync(
    path.join(ROOT, "mirror-report.json"),
    JSON.stringify({ downloaded: ok, failed: failures, remote: Object.fromEntries(remoteMap) }, null, 2)
  );
  console.log(`downloaded=${ok} failed=${failures.length} remote=${remoteMap.size}`);
  if (failures.length) console.log(failures.slice(0, 20).join("\n"));
}

main();
