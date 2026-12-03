import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const WORK = process.env.SHARLEE_ROOT || "/home/avelsima/Secretária/Projetos/sharlee-replica";
const ROOT = path.join(WORK, "mirror");
const BASE = "https://itssharl.ee";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";
const REMOTE_HOSTS = new Set(["eu-central-1.graphassets.com"]);
const ASSET_EXT = /\.(css|js|mjs|json|webmanifest|ico|png|jpe?g|webp|avif|gif|svg|woff2?|ttf|otf|mp4|webm|xml|txt)$/i;

const slugs = ["sharlee", "act-responsable", "cocolyze", "dua-lipa", "game-of-the-goose", "lequipe-explore", "les-indecis", "portraits", "silhouette"];
const routes = ["/", "/about", "/contact", "/links", "/work", ...slugs.map((s) => `/work/${s}`)];
const allRoutes = [...routes, ...routes.map((r) => (r === "/" ? "/fr" : `/fr${r}`))];

const remoteMap = new Map();
const fetched = new Set();
const failures = [];

function pageFile(route) {
  const rel = route.replace(/^\//, "");
  return path.join(ROOT, rel === "" ? "index.html" : `${rel}.html`);
}

function assetFile(url) {
  return path.join(ROOT, decodeURIComponent(new URL(url).pathname));
}

async function get(url) {
  const res = await fetch(url, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return { res, buf: Buffer.from(await res.arrayBuffer()) };
}

async function ensureRemote(url) {
  if (remoteMap.has(url)) return remoteMap.get(url);
  const { res, buf } = await get(url);
  const hash = crypto.createHash("sha1").update(url).digest("hex").slice(0, 10);
  const base = path.basename(new URL(url).pathname) || "asset";
  const ct = (res.headers.get("content-type") || "").split(";")[0].trim();
  const ext = { "image/webp": ".webp", "image/jpeg": ".jpg", "image/png": ".png", "image/svg+xml": ".svg", "image/gif": ".gif", "image/avif": ".avif", "font/woff2": ".woff2", "text/css": ".css" }[ct] || (/\.[a-z0-9]{2,5}$/i.test(base) ? "" : ".bin");
  const rel = path.posix.join("assets", "remote", `${hash}-${base}${ext}`);
  const dest = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  remoteMap.set(url, "/" + rel);
  return "/" + rel;
}

async function ensureLocal(url) {
  if (fetched.has(url)) return;
  fetched.add(url);
  const dest = assetFile(url);
  if (fs.existsSync(dest)) return;
  const { buf } = await get(url);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
}

function assetUrls(html) {
  const urls = new Set();
  const abs = (u) => { try { return new URL(u, BASE).href; } catch { return null; } };
  for (const m of html.matchAll(/<script[^>]+src="([^"]+)"/g)) urls.add(m[1]);
  for (const m of html.matchAll(/<link[^>]+href="([^"]+)"/g)) urls.add(m[1]);
  for (const m of html.matchAll(/<img[^>]+src="([^"]+)"/g)) urls.add(m[1]);
  for (const m of html.matchAll(/<source[^>]+src="([^"]+)"/g)) urls.add(m[1]);
  for (const m of html.matchAll(/srcset="([^"]+)"/g)) {
    for (const part of m[1].split(",")) {
      const u = part.trim().split(/\s+/)[0];
      if (u) urls.add(u);
    }
  }
  const out = [];
  for (const raw of urls) {
    if (!raw || raw.startsWith("data:") || raw.startsWith("mailto:") || raw.startsWith("#")) continue;
    const href = abs(raw);
    if (!href) continue;
    const u = new URL(href);
    if (REMOTE_HOSTS.has(u.host)) { out.push({ href, remote: true }); continue; }
    if (u.origin !== BASE) continue;
    if (u.pathname.startsWith("/_next/") || u.pathname.startsWith("/fonts/") || u.pathname.startsWith("/assets/") || ASSET_EXT.test(u.pathname)) {
      out.push({ href: href.split("#")[0], remote: false });
    }
  }
  return out;
}

const htmls = new Map();
for (const route of allRoutes) {
  try {
    const { buf } = await get(BASE + route);
    const dest = pageFile(route);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
    htmls.set(route, buf.toString("utf8"));
  } catch (e) {
    failures.push(`page ${route}: ${e.message}`);
  }
}

// manifest icons
try {
  const mf = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.webmanifest"), "utf8"));
  for (const icon of mf.icons || []) {
    if (icon.src && icon.src.startsWith("/")) {
      try { await ensureLocal(BASE + icon.src); } catch (e) { failures.push(`icon: ${e.message}`); }
    }
  }
} catch {}

const queue = [];
for (const html of htmls.values()) queue.push(...assetUrls(html));
for (const url of new Set(queue.map((q) => q.remote ? q.href : q.href))) {}

for (const item of queue) {
  try {
    if (item.remote) await ensureRemote(item.href);
    else await ensureLocal(item.href);
  } catch (e) { failures.push(`asset: ${e.message}`); }
}

// rewrite pages
const rewrite = (text) => {
  let out = text;
  for (const [remote, local] of remoteMap) out = out.split(remote).join(local);
  out = out.split("https://www.itssharl.ee").join("").split("https://itssharl.ee").join("");
  return out;
};
for (const [route, html] of htmls) fs.writeFileSync(pageFile(route), rewrite(html));

// rewrite css files
for (const url of fetched) {
  if (!url.endsWith(".css")) continue;
  const p = assetFile(url);
  if (fs.existsSync(p)) fs.writeFileSync(p, rewrite(fs.readFileSync(p, "utf8")));
}

console.log(`pages=${htmls.size} assets=${fetched.size + remoteMap.size} failures=${failures.length}`);
for (const f of failures) console.log(f);
