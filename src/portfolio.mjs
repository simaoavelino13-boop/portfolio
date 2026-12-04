import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const WORK_DIR = process.env.SHARLEE_ROOT || path.resolve(__dirname, "..");
export const PUBLIC_DIR = path.join(WORK_DIR, "public");
export const DATA_FILE = path.join(WORK_DIR, "data", "portfolio.json");
export const TEMPLATES_DIR = path.join(WORK_DIR, "data", "templates");
export const PROJECT_TEMPLATE = path.join(TEMPLATES_DIR, "project.html");

export function loadPortfolioData() {
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function buildProjectCard(p, locale) {
  return {
    slug: p.slug,
    locale,
    title: p.title,
    metadata: [{ category: p.categories }, {}, {}],
    coverImage: {
      localizations: [{ locale, url: p.coverUrl }],
      altText: `Capa do projeto ${p.title}`,
    },
    color: { hex: p.color },
    colorDark: { hex: p.colorDark },
    state: p.state || "normal",
  };
}

function buildNextProjects(projects) {
  return projects.map((p, idx) => ({
    slug: p.slug,
    title: p.title,
    orderNumber: idx,
    metadata: [{ category: p.categories }, {}, {}],
  }));
}

function buildFullProject(p, idx, locale) {
  const isEn = locale === "en";
  const desc = isEn ? p.descriptionEN : p.descriptionPT;
  const sections = (isEn ? p.sectionsEN : p.sectionsPT) || [
    {
      heading: isEn ? "About the project" : "Sobre o projeto",
      body: desc,
    },
  ];
  const gallery = p.gallery || [];

  const children = [];
  for (const sec of sections) {
    children.push({
      type: "heading-six",
      children: [{ text: sec.heading }],
    });
    children.push({
      type: "paragraph",
      children: [{ text: sec.body }],
    });
  }

  for (const img of gallery) {
    children.push({
      type: "embed",
      nodeId: img.id,
      children: [{ text: "" }],
      nodeType: "Asset",
    });
  }

  const references = gallery.map((img) => ({
    id: img.id,
    mimeType: "image/jpeg",
    width: 1200,
    height: 800,
    altText: img.alt || p.title,
    localizations: [{ locale, url: img.url }],
  }));

  return {
    title: p.title,
    orderNumber: idx,
    coverImage: {
      localizations: [{ locale, url: p.coverUrl }],
      altText: `Capa do projeto ${p.title}`,
      width: 1500,
      height: 1000,
    },
    color: { hex: p.color },
    colorDark: { hex: p.colorDark },
    metadata: [
      { category: p.categories },
      { year: p.year },
      { client: p.client, clientWebsite: p.website },
    ],
    description: desc,
    website: p.website,
    content: {
      json: { children },
      references,
    },
  };
}

function applyDynamicData(nextData, data, locale, slugOverride) {
  const lang = locale === "en" ? "en" : "pt";
  const loc = data.profile[lang] || data.profile.pt;

  nextData.locale = lang;
  nextData.defaultLocale = "pt";
  nextData.locales = ["pt", "en"];

  if (nextData.props?.pageProps) {
    nextData.props.pageProps.__lang = lang;
  }

  if (nextData.props?.pageProps?.__namespaces?.common) {
    Object.assign(nextData.props.pageProps.__namespaces.common, loc);
  }

  if (nextData.page === "/about") {
    nextData.props.pageProps.error = true;
    nextData.props.pageProps.data = null;
  }

  if (nextData.page === "/links") {
    nextData.props.pageProps.links = data.links;
  }

  if (nextData.page === "/work") {
    nextData.props.pageProps.projects = data.projects.map((p) =>
      buildProjectCard(p, lang)
    );
  }

  if (nextData.page === "/work/[slug]") {
    const slug = slugOverride || nextData.query?.slug;
    const idx = data.projects.findIndex((p) => p.slug === slug);
    if (idx !== -1) {
      nextData.query = { slug };
      nextData.props.pageProps.project = buildFullProject(
        data.projects[idx],
        idx,
        lang
      );
      nextData.props.pageProps.nextProject = buildNextProjects(data.projects);
    }
  }

  return nextData;
}

function resolveHtmlTemplate(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0]).replace(/\/+$/, "");
  const isEn = clean === "/en" || clean.startsWith("/en/");
  const locale = isEn ? "en" : "pt";
  const sub = isEn ? clean.slice(3) || "/" : clean || "/";

  if (sub === "/") {
    return {
      file: path.join(TEMPLATES_DIR, "index.html"),
      locale,
      slug: null,
    };
  }

  const rel = sub.replace(/^\/+/, "");
  const exact = path.join(TEMPLATES_DIR, `${rel}.html`);
  if (exact.startsWith(TEMPLATES_DIR + path.sep) && fs.existsSync(exact)) {
    return { file: exact, locale, slug: null };
  }

  const workMatch = rel.match(/^work\/([^/]+)$/);
  if (workMatch) {
    const data = loadPortfolioData();
    const exists = data.projects.some((p) => p.slug === workMatch[1]);
    if (exists && fs.existsSync(PROJECT_TEMPLATE)) {
      return { file: PROJECT_TEMPLATE, locale, slug: workMatch[1] };
    }
  }

  return null;
}

export function renderDynamicHtml(urlPath) {
  const resolved = resolveHtmlTemplate(urlPath);
  if (!resolved || !fs.existsSync(resolved.file)) return null;

  let html = fs.readFileSync(resolved.file, "utf8");
  html = html.replace(/<html lang="[^"]*">/, `<html lang="${resolved.locale}">`);

  const m = html.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
  );
  if (!m) return html;

  const data = loadPortfolioData();
  const nextData = applyDynamicData(
    JSON.parse(m[1]),
    data,
    resolved.locale,
    resolved.slug
  );

  return html.replace(
    m[0],
    () =>
      `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(nextData)}</script>`
  );
}

export function renderDynamicNextData(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0]);
  const m = clean.match(/^\/_next\/data\/[^/]+\/(pt|en)\/(.+)\.json$/);
  if (!m) return null;

  const [, locale, routePath] = m;
  const pageUrl =
    routePath === "index"
      ? locale === "pt"
        ? "/"
        : `/${locale}`
      : locale === "pt"
        ? `/${routePath}`
        : `/${locale}/${routePath}`;

  const resolved = resolveHtmlTemplate(pageUrl);
  if (!resolved || !fs.existsSync(resolved.file)) return null;

  const html = fs.readFileSync(resolved.file, "utf8");
  const scriptMatch = html.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
  );
  if (!scriptMatch) return null;

  const data = loadPortfolioData();
  const nextData = applyDynamicData(
    JSON.parse(scriptMatch[1]),
    data,
    locale,
    resolved.slug
  );

  const payload = { pageProps: nextData.props?.pageProps || {} };
  if (nextData.props?.__N_SSG) payload.__N_SSG = true;
  if (nextData.props?.__N_SSP) payload.__N_SSP = true;
  return JSON.stringify(payload);
}
