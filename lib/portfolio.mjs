import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const WORK_DIR = process.env.SHARLEE_ROOT || path.resolve(__dirname, "..");
export const MIRROR_DIR = path.join(WORK_DIR, "mirror");
export const DATA_FILE = path.join(WORK_DIR, "data", "portfolio.json");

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
      altText: `Cover of the project ${p.title}`,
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
  const isFr = locale === "fr";
  const desc = isFr ? p.descriptionFR : p.descriptionEN;
  return {
    title: p.title,
    orderNumber: idx,
    coverImage: {
      localizations: [{ locale, url: p.coverUrl }],
      altText: `Cover of the project ${p.title}`,
      width: 3000,
      height: 2000,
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
      json: {
        children: [
          {
            type: "heading-six",
            children: [{ text: isFr ? "À propos du projet" : "About the project" }],
          },
          {
            type: "paragraph",
            children: [{ text: desc }],
          },
        ],
      },
      references: [],
    },
  };
}

function applyDynamicData(nextData, data, locale, slugOverride) {
  const lang = locale === "fr" ? "fr" : "en";
  const loc = data.profile[lang] || data.profile.en;

  if (nextData.props?.pageProps?.__namespaces?.common) {
    Object.assign(nextData.props.pageProps.__namespaces.common, {
      homeDescription: loc.homeDescription,
      workDescription: loc.workDescription,
      aboutDescription: loc.aboutDescription,
      contactDescription: loc.contactDescription,
      linksDescription: loc.linksDescription,
      introRoleLine1: loc.roleLine1,
      introRoleLine2: loc.roleLine2,
      aboutText: loc.aboutText,
      resumeName: loc.resumeName,
      credit: loc.credit,
      profilePic: loc.profilePic,
    });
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
  const isFr = clean === "/fr" || clean.startsWith("/fr/");
  const locale = isFr ? "fr" : "en";
  const sub = isFr ? clean.slice(3) || "/" : clean || "/";

  if (sub === "/") {
    return {
      file: path.join(MIRROR_DIR, isFr ? "fr.html" : "index.html"),
      locale,
      slug: null,
    };
  }

  const rel = sub.replace(/^\/+/, "");
  const exact = path.join(MIRROR_DIR, isFr ? path.join("fr", `${rel}.html`) : `${rel}.html`);
  if (exact.startsWith(MIRROR_DIR + path.sep) && fs.existsSync(exact)) {
    const slugMatch = rel.match(/^work\/([^/]+)$/);
    return { file: exact, locale, slug: slugMatch ? slugMatch[1] : null };
  }

  // Dynamic project fallback for any new slug added to data/portfolio.json
  const workMatch = rel.match(/^work\/([^/]+)$/);
  if (workMatch) {
    const data = loadPortfolioData();
    const exists = data.projects.some((p) => p.slug === workMatch[1]);
    if (exists) {
      const tmpl = path.join(
        MIRROR_DIR,
        isFr ? "fr/work/act-responsable.html" : "work/act-responsable.html"
      );
      return { file: tmpl, locale, slug: workMatch[1] };
    }
  }

  return null;
}

export function renderDynamicHtml(urlPath) {
  const resolved = resolveHtmlTemplate(urlPath);
  if (!resolved || !fs.existsSync(resolved.file)) return null;

  const html = fs.readFileSync(resolved.file, "utf8");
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
    () => `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(nextData)}</script>`
  );
}

export function renderDynamicNextData(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0]);
  const m = clean.match(/^\/_next\/data\/[^/]+\/(en|fr)\/(.+)\.json$/);
  if (!m) return null;

  const [, locale, routePath] = m;
  const pageUrl =
    routePath === "index"
      ? locale === "en"
        ? "/"
        : `/${locale}`
      : locale === "en"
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
