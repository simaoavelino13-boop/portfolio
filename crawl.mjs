import fs from "node:fs";
import path from "node:path";

const BASE = process.argv[2] || "http://127.0.0.1:4173";
const slugs = ["sharlee", "act-responsable", "cocolyze", "dua-lipa", "game-of-the-goose", "lequipe-explore", "les-indecis", "portraits", "silhouette"];
const routes = ["/", "/about", "/contact", "/links", "/work", ...slugs.map((s) => `/work/${s}`)];
const allRoutes = [...routes, ...routes.map((r) => (r === "/" ? "/fr" : `/fr${r}`))];

function refs(html, pageUrl) {
  const urls = new Set();
  const add = (u) => {
    if (!u || u.startsWith("data:") || u.startsWith("mailto:") || u.startsWith("#") || u.startsWith("javascript:")) return;
    try {
      const resolved = new URL(u, pageUrl);
      if (resolved.origin === new URL(BASE).origin) {
        urls.add(resolved.pathname + resolved.search);
      }
    } catch {}
  };
  for (const m of html.matchAll(/<script[^>]+src="([^"]+)"/g)) add(m[1]);
  for (const m of html.matchAll(/<link[^>]+href="([^"]+)"/g)) add(m[1]);
  for (const m of html.matchAll(/<img[^>]+src="([^"]+)"/g)) add(m[1]);
  for (const m of html.matchAll(/<source[^>]+src="([^"]+)"/g)) add(m[1]);
  for (const m of html.matchAll(/srcset="([^"]+)"/g)) {
    for (const part of m[1].split(",")) add(part.trim().split(/\s+/)[0]);
  }
  return [...urls];
}

const failures = [];
const checked = new Set();
let pageCount = 0;
for (const route of allRoutes) {
  const pageUrl = BASE + route;
  const res = await fetch(pageUrl);
  if (!res.ok) {
    failures.push({ kind: "page", route, status: res.status });
    continue;
  }
  pageCount++;
  const html = await res.text();
  for (const ref of refs(html, pageUrl)) {
    if (checked.has(ref)) continue;
    checked.add(ref);
    try {
      const r = await fetch(BASE + ref);
      if (!r.ok) failures.push({ kind: "ref", route, ref, status: r.status });
    } catch (e) {
      failures.push({ kind: "ref-err", route, ref, err: e.message });
    }
  }
}
const reportPath = path.join(process.env.SHARLEE_ROOT || process.cwd(), "crawl-report.json");
fs.writeFileSync(reportPath, JSON.stringify({ pages: pageCount, refs: checked.size, failures }, null, 2));
console.log(JSON.stringify({ pages: pageCount, refs: checked.size, failures: failures.length, reportPath }, null, 2));
for (const f of failures) console.log(JSON.stringify(f));
process.exit(failures.length ? 1 : 0);
