import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "public");

function walkHtml(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkHtml(p));
    else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}

let count = 0;
for (const file of walkHtml(ROOT)) {
  const html = fs.readFileSync(file, "utf8");
  const m = html.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
  );
  if (!m) continue;
  const nextData = JSON.parse(m[1]);
  const buildId = nextData.buildId;
  const locale = nextData.locale || "en";
  if (!buildId) continue;

  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  let routeRel = rel.replace(/\.html$/, "");
  if (routeRel === "index") routeRel = "index";
  else if (routeRel === locale) routeRel = "index";
  else if (routeRel.startsWith(`${locale}/`)) {
    routeRel = routeRel.slice(locale.length + 1);
  }

  const outPath = path.join(
    ROOT,
    "_next",
    "data",
    buildId,
    locale,
    `${routeRel}.json`
  );
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const payload = { pageProps: nextData.props?.pageProps || {} };
  if (nextData.props?.__N_SSG) payload.__N_SSG = true;
  if (nextData.props?.__N_SSP) payload.__N_SSP = true;

  fs.writeFileSync(outPath, JSON.stringify(payload));
  count++;
}

console.log(`Generated ${count} static _next/data JSON files.`);
